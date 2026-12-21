// Static templates for the administrator's offline edition. No session or live app
// markup is copied. Every path is generated from local counters, never user input.
import { categories, covers, community } from './shared.js?v=67-10';
import { mediaTypes, withMedia, isFileId, isMarker } from './media-format.js?v=67-10';

const escapeHTML = (value) =>
  String(value ?? '').replace(
    /[&<>"']/g,
    (c) =>
      ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;',
      })[c],
  );
const e = escapeHTML;
const number = (n) => Number(n).toLocaleString('zh-CN');
const pad = (n) => String(n).padStart(2, '0');
export function archiveStamp(time) {
  const d = new Date(time + 8 * 3600000);
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())} ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())}`;
}
const day = (t) => archiveStamp(t).slice(0, 10).replaceAll('-', '.');
const orderByDate = (a, b) =>
  b.pinned - a.pinned || b.published - a.published || a.key.localeCompare(b.key);
const asText = (body) =>
  body
    .split(/\r?\n+/)
    .filter((line) => line.trim())
    .map((line) => `<p>${e(line)}</p>`)
    .join('');
const chapterTitle = (x) => (x.seriesId ? `第 ${x.chapter} 章 · ${x.title}` : x.title);
const style = `
:root{color-scheme:light;--bg:#f9fbf9;--paper:#fff;--ink:#18333a;--sea:#12686b;--muted:#547077;--line:#dce6e3;--pale:#e7f3f0;--serif:'Songti SC','STSong','SimSun',serif}
*{box-sizing:border-box}html{scroll-padding-top:1rem}body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.75 system-ui,'PingFang SC','Microsoft YaHei',sans-serif;overflow-wrap:anywhere}a{text-decoration:none;color:var(--sea)}a:hover{text-decoration:underline}a:focus-visible{outline:2px solid var(--sea);outline-offset:4px}h1,h2,h3,p,ol,ul{margin:0;padding:0}h1,h2,h3{line-height:1.45}h1{font:700 clamp(1.65rem,4vw,2.45rem)/1.4 var(--serif);margin:.55rem 0}h2{font-size:1.36rem}h3{font-size:1.16rem;color:var(--ink)}.wrap{max-width:1100px;width:90%;margin:auto}header{background:var(--paper);border-bottom:1px solid var(--line)}header .wrap,.links,.row,.author,nav,.tabs,.pager{display:flex;align-items:center;flex-wrap:wrap;gap:.6rem 1.35rem}header .wrap{min-height:72px;padding-block:14px;justify-content:space-between}.brand{font:700 1.52rem var(--serif);color:var(--ink);letter-spacing:.06em}.brand span{color:var(--sea)}.links{font-size:.91rem}.links a,nav a{font-weight:550}.row,.pager{justify-content:space-between}main{padding-block:2rem}.hero{border-radius:1.4rem;padding:clamp(2rem,6vw,4.6rem) 5%;background:linear-gradient(90deg,#f8f3e3f7,#fbf4e1a8 45%,transparent 80%),var(--cover-tide,none) center 50%/cover,#e6f0eb;color:#143f44}.hero h1{font-size:clamp(1.65rem,4.5vw,3.6rem);letter-spacing:.03em}.hero p{letter-spacing:.1em}.overline{color:#206464;font-size:.84rem;letter-spacing:.16em;font-weight:600}.muted,small,.info{color:var(--muted)}small,.info{font-size:.85rem}.section-title{margin:1.65rem 0 .95rem}.tabs{gap:.4rem .8rem;margin-bottom:1.25rem}.tabs a{padding:.28rem .8rem;font-size:.9rem;border-radius:2rem}.tabs a.active,.pill{background:var(--pale);color:var(--sea)}.pill{display:inline-block;font-size:.8rem;font-weight:600;border-radius:1rem;padding:.2rem .72rem}.cards{display:grid;gap:1.2rem;grid-template-columns:repeat(3,minmax(0,1fr))}.card,.paper{background:var(--paper);border:1px solid var(--line);border-radius:1rem;box-shadow:0 3px 12px #19373605}.card{overflow:hidden;min-width:0;display:flex;flex-direction:column;color:var(--ink)}.card:hover{border-color:var(--sea);text-decoration:none}.card.serial{box-shadow:inset 0 4px var(--sea),0 5px 0 -2px var(--paper),0 7px 0 -2px #b4d4ce}.photo{width:100%;aspect-ratio:2.3;background-color:var(--pale);background-size:cover;background-position:center}.card-body{padding:1.1rem;display:flex;flex:1;flex-direction:column;align-items:flex-start;gap:.63rem}.blurb{color:var(--muted);font-size:.92rem}.card-body .author{margin-top:auto;padding-top:.3rem}.author{font-size:.9rem;gap:.4rem .72rem}.avatar{flex:none;display:inline-grid;place-items:center;background:var(--pale) center/cover;width:1.9rem;height:1.9rem;border-radius:50%;color:var(--sea);font-weight:600}.paper{max-width:820px;margin:1.6rem auto;padding:clamp(1rem,4vw,3.3rem)}.paper .photo{border-radius:.9rem;margin:1.5rem 0;aspect-ratio:3.4}.prose{font:1.2rem/2 var(--serif);letter-spacing:.035em}.prose img,.prose video{display:block;margin:1rem auto;max-width:100%;max-height:75vh;border-radius:.7rem}.prose video{width:100%;background:#152a2a}.prose p,.intro{white-space:pre-wrap;margin:1em 0}.story-nav,.pager{border-block:1px solid var(--line);margin-top:2rem;padding-block:1rem;justify-content:space-between}.comment{padding:1.2rem 0;border-top:1px solid var(--line)}.comment p{white-space:pre-wrap;margin:.35rem 0 0}.toc{list-style:none}.toc a{display:grid;gap:.9rem;grid-template-columns:5.4rem minmax(0,1fr) auto;align-items:center;padding:1rem 0;border-top:1px solid var(--line)}.toc strong{color:var(--ink)}.toc small{white-space:nowrap}.title-list{list-style:none;margin-top:1.2rem}.title-list li{padding:.65rem 0;border-top:1px solid var(--line)}.title-list small{margin-left:.6rem}.button{display:inline-block;margin:.5rem 0 .8rem;border-radius:2rem;background:var(--sea);color:white;padding:.48rem 1.2rem}.all-title{border-top:1px solid var(--line);padding-top:2rem;margin:3rem auto 1.5rem;max-width:820px}footer{margin:2rem auto 0;padding:1.5rem 0 2rem;border-top:1px solid var(--line);font-size:.85rem;color:var(--muted)}.nothing{grid-column:1/-1;padding:3rem 0;text-align:center;color:var(--muted)}
@media(max-width:920px){.cards{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media(max-width:620px){.wrap{width:92%}main{padding-top:.9rem}header .wrap{gap:.6rem}.links{gap:.6rem 1rem}.hero{padding:2rem 1rem}.hero p{font-size:.88rem;letter-spacing:0}.cards{grid-template-columns:1fr}.paper{margin:1rem auto}.paper .photo{aspect-ratio:2.5}.toc a{grid-template-columns:4.5rem minmax(0,1fr);font-size:.92rem}.toc small{display:none}.story-nav{font-size:.9rem}.tabs{gap:.3rem}.tabs a{padding-inline:.5rem}.prose{font-size:1.12rem}.author{font-size:.84rem}.title-list small{display:block;margin:0}}
@media(prefers-color-scheme:dark){:root{--bg:#101b20;--paper:#17272c;--ink:#e4eeee;--sea:#7cd8cd;--muted:#a8bec1;--line:#314448;--pale:#1e4143}.button{color:#102b2f}}
@media print{header,footer,nav,.pager,.button,.links{display:none}.paper{box-shadow:none;border:none;padding:0;break-before:page}.wrap{width:100%}.card,.comment,.toc li{break-inside:avoid}.prose{font-size:12pt}body{background:white;color:black}}
`;

export function buildCatalogue(snapshot) {
  const assets = new Map(),
    posts = new Map(),
    books = new Map(),
    totals = snapshot.totals;
  function cover(n) {
    const name = n === 'tide' ? 'tide' : covers.includes(n) ? n : covers[0];
    const key = 'cover-' + name;
    assets.set(key, { key, path: `assets/${key}.webp`, source: `images/${name}.webp`, mime: 'image/webp' });
    return key;
  }
  function portrait(revision) {
    if (!/^[0-9a-f]{32}$/.test(revision || '')) return null;
    const key = 'avatar-' + revision;
    if (!assets.has(key))
      assets.set(key, {
        key,
        path: `assets/face-${assets.size}.jpg`,
        source: `avatar/${revision}`,
        mime: 'image/jpeg',
      });
    return key;
  }
  cover('tide');
  for (const row of snapshot.articles) {
    if (posts.has(row.id)) throw Error('文章列表已变动，请重新下载。');
    const item = {
      ...row,
      key: 'story-' + String(posts.size + 1).padStart(4, '0'),
      image: cover(row.cover),
      face: portrait(row.avatar),
      feedback: [],
    };
    for(const m of item.media||[]){
      if (!isFileId(m.id)||!isMarker(m.label)||!Object.hasOwn(mediaTypes,m.mime))continue;
      const key='media-'+m.id;
      if(!assets.has(key))assets.set(key, {key, path:'assets/story-file-'+assets.size+'.'+mediaTypes[m.mime],source:'media/'+m.id,mime:m.mime,articleFile:true});
      m.asset=assets.get(key);
    }
    posts.set(row.id, item);
    if (!row.seriesId) continue;
    if (!books.has(row.seriesId)) {
      const book = {
        key: 'book-' + String(books.size + 1).padStart(4, '0'),
        title: row.seriesTitle,
        summary: row.seriesIntro,
        category: row.seriesCategory,
        complete: row.complete,
        face: item.face,
        nickname: row.nickname,
        image: cover(row.seriesCover),
        chapters: [],
        length: 0,
        likes: 0,
        published: 0,
        first: row.published,
        pinned: 0,
      };
      books.set(row.seriesId, book);
    }
    const book = books.get(row.seriesId);
    item.book = book;
    book.chapters.push(item);
    book.likes += row.likes;
    book.length += row.length;
    book.published = Math.max(book.published, row.published);
    book.first = Math.min(book.first, row.published);
    book.pinned = Math.max(book.pinned, row.pinned);
  }
  const seen = new Set();
  for (const comment of snapshot.comments) {
    const item = posts.get(comment.story);
    if (!item || seen.has(comment.id)) throw Error('评论列表已变动，请重新下载。');
    seen.add(comment.id);
    item.feedback.push({ ...comment, face: portrait(comment.avatar) });
  }
  const items = [...posts.values()];
  for (const item of items) {
    item.feedback.sort((a, b) => b.created - a.created);
    item.replies = item.feedback.length;
    item.first = item.published;
  }
  for (const book of books.values()) {
    book.chapters.sort((a, b) => a.chapter - b.chapter);
    book.chapters.forEach((chapter, i) => {
      chapter.prev = book.chapters[i - 1];
      chapter.next = book.chapters[i + 1];
    });
    book.replies = book.chapters.reduce((sum, item) => sum + item.replies, 0);
  }
  if (
    items.length !== totals.articles ||
    seen.size !== totals.comments ||
    books.size !== totals.books ||
    items.reduce((s, x) => s + x.likes, 0) !== totals.likes
  )
    throw Error('导出期间书院内容发生了变化，请重试。');
  const works = [...books.values(), ...items.filter((x) => !x.book)].sort(orderByDate);
  return { assets, works, items, books: [...books.values()], created: snapshot.created, totals };
}

function imageStyle(assets, inline) {
  const rules = [];
  for (const a of assets.values()) {
    if (!a.bytes || a.articleFile) continue;
    const src = inline ? `data:${a.mime};base64,${asBase64(a.bytes)}` : a.path.slice('assets/'.length);
    if (a.mime === 'image/jpeg')
      rules.push(`.avatar.${a.key}{background-image:url("${src}");color:transparent}`);
    else if (a.key === 'cover-tide') rules.push(`.hero{--cover-tide:url("${src}")}`);
    else rules.push(`.photo.${a.key}{background-image:url("${src}")}`);
  }
  return rules.join('\n');
}
function asBase64(bytes) {
  let str = '';
  for (let i = 0; i < bytes.length; i += 16384) str += String.fromCharCode(...bytes.subarray(i, i + 16384));
  return btoa(str);
}
const photo = (x) => `<div class="photo ${x.image}" role="img" aria-label="封面"></div>`;
const by = (x) =>
  `<div class="author"><span class="avatar ${x.face || ''}" aria-hidden="true">${e(Array.from(x.nickname || '读')[0])}</span><strong>${e(x.nickname)}</strong><small>${day(x.published ?? x.created)}</small></div>`;
const facts = (x) => `${number(x.length)} 字　·　${number(x.likes)} 赞　·　${x.replies} 条评论`;
const type = (x) =>
  x.chapters ? `${x.complete ? '已完结' : '连载中'} · ${x.chapters.length} 章` : '独立作品';
const label = (x) => (x.chapters ? x.title : chapterTitle(x));
const heat = (x) => x.likes * 2 + x.replies * 3;
const nav = (target, text) => `<a href="${target}">${e(text)}</a>`;
const link = (target, inline) => (inline ? '#' + target : target + '.html');
const about = `<article id="about" class="paper"><span class="pill">67书院</span><h1>关于书院与社区约定</h1><div class="prose">${community.map((x) => `<p>${e(x)}</p>`).join('')}</div><p class="muted">这是一份只读离线快照。登录、投稿、评论及管理功能请在原网站使用。</p></article>`;

function frame(data, title, body, inline = false) {
  const to = (key) => link(key, inline);
  const label = inline ? '全站合订本' : '离线书院';
  const css = inline
    ? `<style>${style}\n${imageStyle(data.assets, true)}</style>`
    : '<link rel="stylesheet" href="assets/reading.css">';
  return `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'self' 'unsafe-inline' file:; img-src 'self' file: data:; media-src 'self' file: data:; base-uri 'none'; form-action 'none'"><title>${e(title)} · 67书院</title>${css}</head>
 <body id="top"><header><div class="wrap"><a class="brand" href="${to('index')}"><span>67</span>书院</a><div class="links">${nav(to('index'), '首页')}${nav(to('catalogue'), '总目录')}${inline ? '' : nav('all.html', '合订本')}${nav(to('about'), '社区约定')}</div></div></header>
 <main class="wrap">${body}</main><footer class="wrap row"><span>${label}　·　${archiveStamp(data.created)}（北京时间）</span>${nav('#top', '回到顶部 ↑')}</footer></body></html>`;
}
function hero(data) {
  return `<section class="hero" id="index"><div class="overline">双人小说集　/　离线版</div><h1>汪嘉昱 &amp; 任奕行</h1><p>有些故事，从两个人的名字开始。</p></section>
 <div class="section-title row"><h2>发现作品</h2><span class="info">${data.works.length} 部作品　·　${data.items.length} 篇正文　·　${data.totals.comments} 条评论</span></div>`;
}
function cards(works, inline) {
  return `<section class="cards">${works.map((w) => `<a class="card${w.chapters ? ' serial' : ''}" href="${link(w.key, inline)}">${photo(w)}<div class="card-body"><span class="pill">${w.pinned ? '置顶 · ' : ''}${e(w.category)} · ${type(w)}</span><h3>${e(w.title)}</h3><div class="blurb">${e(w.summary || '')}</div>${w.chapters ? `<small>更新至 ${e(chapterTitle(w.chapters[w.chapters.length - 1]))}</small>` : ''}<div class="info">${facts(w)}</div>${by(w)}</div></a>`).join('') || '<p class="nothing">还没有公开作品</p>'}</section>`;
}
function directory(b, inline) {
  return `<section class="paper" id="${b.key}"><span class="pill">${type(b)} · ${e(b.category)}</span><h1>${e(b.title)}</h1>${by(b)}<div class="info">${facts(b)}</div>${photo(b)}<p class="intro">${e(b.summary)}</p>
 <a class="button" href="${link(b.chapters[0].key, inline)}">从头阅读 →</a><h2 class="section-title">章节目录</h2><ol class="toc">${b.chapters.map((c) => `<li><a href="${link(c.key, inline)}"><span>第 ${c.chapter} 章</span><strong>${e(c.title)}</strong><small>${number(c.length)} 字</small></a></li>`).join('')}</ol></section>`;
}
function archiveBody(x,inline){
  return withMedia(x.body,x.media,asText,m=>{
    const asset=m.asset;
    if(!asset?.bytes)return '<p class="muted">此处有未下载的附件</p>';
    const video=asset.mime.startsWith('video/');
    if(inline && video)return '<p class="muted">视频请在完整 ZIP 中打开对应章节播放。</p>';
    const src=inline?'data:'+asset.mime+';base64,'+asBase64(asset.bytes):asset.path;
    return video?`<video controls playsinline preload="none" src="${src}"></video>`:`<img loading="lazy" src="${src}" alt="文章配图">`;
  });
}
function article(x, inline) {
  const book = x.book;
  const line = book
    ? `${nav(link(book.key, inline), book.title)}　·　第 ${x.chapter} 章`
    : `<span class="pill">${e(x.category)} · 独立作品</span>`;
  const next = book
    ? `<nav class="story-nav">${x.prev ? nav(link(x.prev.key, inline), '← 上一章') : '<span>已是首章</span>'}${nav(link(book.key, inline), '章节目录')}${x.next ? nav(link(x.next.key, inline), '下一章 →') : `<span>${book.complete ? '全书完' : '已是最新'}</span>`}</nav>`
    : '';
  const feedback = x.feedback
    .map(
      (c) =>
        `<div class="comment">${by(c)}<p>${c.replying ? `<strong>回复 ${e(c.replying)}：</strong>` : ''}${e(c.body)}</p></div>`,
    )
    .join('');
  return `<article class="paper" id="${x.key}"><div>${line}</div><h1>${e(x.title)}</h1>${by(x)}<div class="info">${facts(x)}</div>${photo(x)}<div class="prose">${archiveBody(x,inline)}</div>${next}
 <section><h2 class="section-title">评论 · ${x.replies}</h2>${feedback || '<p class="muted">还没有公开评论。</p>'}</section><nav class="pager">${nav(link('catalogue', inline), '返回总目录')}${nav('#' + x.key, '回到篇首 ↑')}</nav></article>`;
}
function catalogue(data, inline) {
  const ordered = data.works.flatMap((w) => [w, ...(w.chapters || [])]);
  return `<section class="paper" id="catalogue"><span class="pill">${data.works.length} 部作品 · ${data.books.length} 部连载</span><h1>全站总目录</h1><p class="muted">按作品更新顺序排列。按 Ctrl + F 或使用浏览器的“在页面中查找”搜索书名、作者和章节。</p>${ordered.length ? '' : '<p class="nothing">还没有公开作品</p>'}<ol class="title-list">${ordered.map((w) => `<li>${w.book ? '　↳ ' : ''}${nav(link(w.key, inline), label(w))}<small>${e(w.nickname)}　${w.chapters ? type(w) : number(w.length) + ' 字'}</small></li>`).join('')}</ol></section>`;
}
function* indexes(data) {
  const lists = [
    ['index', '最新发布', data.works],
    [
      'hot',
      '热度优先',
      data.works.slice().sort((a, b) => b.pinned - a.pinned || heat(b) - heat(a) || orderByDate(a, b)),
    ],
    [
      'likes',
      '最多点赞',
      data.works.slice().sort((a, b) => b.pinned - a.pinned || b.likes - a.likes || orderByDate(a, b)),
    ],
    [
      'oldest',
      '最早发布',
      data.works.slice().sort((a, b) => b.pinned - a.pinned || a.first - b.first || orderByDate(a, b)),
    ],
    ...categories.map((c, i) => ['category-' + (i + 1), c, data.works.filter((w) => w.category === c)]),
  ];
  for (const [key, title, works] of lists) {
    const navs = `<div class="tabs">${lists.map(([target, label]) => `<a href="${target}.html"${key === target ? ' class="active" aria-current="page"' : ''}>${e(label)}</a>`).join('')}</div>`;
    const total = Math.max(1, Math.ceil(works.length / 9));
    const name = (n) => key + (n > 1 ? '-' + n : '') + '.html';
    for (let i = 1; i <= total; i++) {
      const turns =
        total > 1
          ? `<nav class="pager">${i > 1 ? nav(name(i - 1), '← 上一页') : '<span></span>'}<span>${i} / ${total}</span>${i < total ? nav(name(i + 1), '下一页 →') : '<span></span>'}</nav>`
          : '';
      yield [
        name(i),
        frame(data, title, hero(data) + navs + cards(works.slice((i - 1) * 9, i * 9), false) + turns),
      ];
    }
  }
}
export function* archivePages(data) {
  yield ['assets/reading.css', style + '\n' + imageStyle(data.assets, false)];
  yield* indexes(data);
  yield ['catalogue.html', frame(data, '全站总目录', catalogue(data, false))];
  yield ['about.html', frame(data, '关于书院与社区约定', about)];
  for (const book of data.books)
    yield [book.key + '.html', frame(data, book.title, directory(book, false))];
  for (const item of data.items)
    yield [item.key + '.html', frame(data, chapterTitle(item), article(item, false))];
  const all = data.works
    .map((w) =>
      w.chapters ? directory(w, true) + w.chapters.map((c) => article(c, true)).join('') : article(w, true),
    )
    .join('');
  yield ['all.html', frame(data, '全站合订本', hero(data) + catalogue(data, true) + all + about, true)];
}
