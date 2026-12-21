import { Zip, ZipDeflate, ZipPassThrough } from './archive-zip.js';
import { buildCatalogue, archivePages, archiveStamp } from './archive-pages.js?v=67-10';
import { readyRoute } from './config.js?v=67-7';

const pause = () => new Promise((done) => setTimeout(done, 0));
const changed = () => new Error('书院内容刚刚发生变化，请再下载一次。');
function check(signal) {
  if (signal.aborted) throw new DOMException('已取消', 'AbortError');
}

async function fetchParts(kind, total, api, signal, progress) {
  const items = [];
  let after = '';
  if (!total) return items;
  do {
    check(signal);
    const data = await api('admin/export?' + new URLSearchParams({ part: kind, after }), null, signal);
    if (!Array.isArray(data.items) || (data.next && data.next <= after)) throw changed();
    items.push(...data.items);
    if (items.length > total) throw changed();
    progress(items.length);
    after = data.next;
  } while (after);
  if (items.length !== total) throw changed();
  return items;
}

async function loadImage(asset, signal) {
  const url = asset.articleFile || asset.mime === 'image/jpeg' ? (await readyRoute()) + '/api/' + asset.source : asset.source;
  const controller = new AbortController();
  const stop = () => controller.abort();
  signal.addEventListener('abort', stop, { once: true });
  const timeout = setTimeout(stop, asset.articleFile ? 150000 : 14000);
  try {
    const r = await fetch(url, {
      signal: controller.signal,
      credentials: 'omit',
      redirect: 'error',
      referrerPolicy: 'no-referrer',
    });
    if (!r.ok) throw Error('图片读取失败');
    const bytes = new Uint8Array(await r.arrayBuffer());
    const jpeg = bytes[0] === 255 && bytes[1] === 216;
    const webp =
      String.fromCharCode(...bytes.slice(0, 4)) === 'RIFF' &&
      String.fromCharCode(...bytes.slice(8, 12)) === 'WEBP';
    if (asset.articleFile) {
      if (r.headers.get('content-type')?.split(';')[0]!==asset.mime) throw Error('附件类型有误');
    } else if (asset.mime === 'image/jpeg' ? !jpeg : !webp) throw Error('图片格式不正确');
    asset.bytes = bytes;
  } finally {
    clearTimeout(timeout);
    signal.removeEventListener('abort', stop);
  }
}

async function fetchImages(data, signal, onProgress) {
  const entries = [...data.assets.values()];
  let cursor = 0,
    done = 0,
    skipped = 0;
  async function work() {
    while (cursor < entries.length) {
      check(signal);
      const a = entries[cursor++];
      try {
        await loadImage(a, signal);
      } catch {
        check(signal);
        try {
          await loadImage(a, signal);
        } catch {
          check(signal);
          skipped++;
        }
      }
      onProgress(++done, entries.length);
    }
  }
  await Promise.all(Array.from({ length: Math.min(4, entries.length) }, work));
  return skipped;
}

export async function createArchive({ api, signal, report }) {
  report('正在核对公开作品…', 2);
  const manifest = await api('admin/export', null, signal);
  const { totals } = manifest;
  if (!totals || !Number.isInteger(totals.articles) || !Number.isInteger(totals.comments))
    throw Error('暂时无法获取作品目录，请刷新后再试。');
  const articles = await fetchParts('articles', totals.articles, api, signal, (n) =>
    report(`正在读取正文 ${n} / ${totals.articles}`, 5 + (24 * n) / totals.articles),
  );
  const comments = await fetchParts('comments', totals.comments, api, signal, (n) =>
    report(`正在读取评论 ${n} / ${totals.comments}`, 29 + (11 * n) / totals.comments),
  );
  const data = buildCatalogue({ ...manifest, articles, comments });
  const skipped = await fetchImages(data, signal, (i, n) =>
    report(`正在保存媒体 ${i} / ${n}`, 40 + (25 * i) / n),
  );
  check(signal);
  const chunks = [];
  let done = false,
    entries = 0,
    pages = 0,
    book = null;
  const zip = new Zip((error, part, final) => {
    if (error) throw error;
    chunks.push(part);
    if (final) done = true;
  });
  function add(path, bytes, image = false) {
    if (++entries >= 65535) throw Error('文件数量超过单个压缩包的上限，请联系站点维护人员。');
    const stream = image ? new ZipPassThrough(path) : new ZipDeflate(path, { level: 5 });
    zip.add(stream);
    stream.push(bytes, true);
  }
  for (const asset of data.assets.values()) if (asset.bytes) add(asset.path, asset.bytes, true);
  const encode = new TextEncoder();
  const files = archivePages(data);
  for (const [path, html] of files) {
    check(signal);
    const bytes = encode.encode(html);
    if (path.endsWith('.html')) pages++;
    if (path === 'all.html') book = new Blob([bytes], { type: 'text/html;charset=utf-8' });
    add(path, bytes);
    report(
      `正在生成离线页面 · ${pages} 页`,
      65 + 30 * Math.min(0.99, pages / (data.items.length + data.books.length + 12)),
    );
    if (pages % 5 === 0) await pause();
  }
  zip.end();
  if (!done || !book) throw Error('压缩包生成失败，请重试。');
  check(signal);
  report('正在检查导出结果…', 98);
  const verify = await api('admin/export', null, signal);
  if (!verify.totals || Object.keys(totals).some((k) => verify.totals[k] !== totals[k])) throw changed();
  check(signal);
  const stamp = archiveStamp(manifest.created).replaceAll(':', '').replace(' ', '_');
  return { zip: new Blob(chunks, { type: 'application/zip' }), book, stamp, pages, totals, skipped };
}
