const DOWNLOAD = 'https://wangqiwei366.github.io/download/#shuyuan67';
const MANIFEST = 'https://wangqiwei366.github.io/downloads/shuyuan67/releases.json';
const versionPattern = /^\d{1,5}\.\d{1,5}(?:\.\d{1,5})?$/;
export function newer(candidate, installed) {
  if (typeof candidate !== 'string' || !versionPattern.test(candidate) || !versionPattern.test(installed))
    return false;
  const a = candidate.split('.').map(Number),
    b = installed.split('.').map(Number);
  for (let i = 0; i < 3; i++) if ((a[i] || 0) !== (b[i] || 0)) return (a[i] || 0) > (b[i] || 0);
  return false;
}
export function detectClient(ua, standalone) {
  const tag = /\bShuyuan(Android|Windows|Apple)\/(\d+\.\d+(?:\.\d+)?)\b/.exec(ua);
  return tag
    ? { platform: tag[1], version: tag[2] }
    : standalone
      ? { platform: 'WebApp', version: '1.2.0' }
      : null;
}
export function releaseFor(manifest, client) {
  const candidate = manifest?.updates?.[client.platform];
  if (!candidate || typeof candidate.version !== 'string' || !versionPattern.test(candidate.version))
    return null;
  return {
    version: candidate.version,
    notes: typeof candidate.notes === 'string' ? candidate.notes.slice(0, 250) : '',
  };
}

// Read public metadata only. No token, cookie, referer or configurable launch URL.
// The native clients only allow the fixed blog download page on an explicit click.
export function updates({ client, show, esc, notify, modal }) {
  if (!client) return { check() {}, control: '' };
  let loading = false,
    checked = false;
  function prompt(release) {
    const web = client.platform === 'WebApp';
    const legacy = !web && newer('1.1.0', client.version);
    const action = web ? '刷新更新' : legacy ? '复制更新地址' : '前往更新';
    const intro = legacy
      ? '当前版本需要把下方地址复制到浏览器打开。'
      : web
        ? '刷新前请先保存正在编辑的内容。'
        : '将用系统浏览器打开博客下载页，由你选择并安装新版。';
    show(
      '发现新版本 ' + release.version,
      `<div class="release-box"><p class="muted">67书院 · 当前版本 ${client.version}</p><p>${esc(release.notes)}</p><small>${intro}</small>
      ${legacy ? `<input readonly aria-label="更新地址" value="${DOWNLOAD}">` : ''}
      <div class="end"><button type="button" class="soft" data-do="close">稍后再说</button>
      ${web || legacy ? `<button type="button" class="primary" id="accept-update">${action}</button>` : `<a id="accept-update" rel="noreferrer" class="primary" href="${DOWNLOAD}">${action}</a>`}</div></div>`,
    );
    const accept = modal.querySelector('#accept-update');
    accept.addEventListener('click', async () => {
      if (web) {
        location.reload();
        return;
      }
      if (!legacy) {
        setTimeout(() => modal.close(), 0);
        return;
      }
      try {
        await navigator.clipboard.writeText(DOWNLOAD);
        modal.close();
        notify('已复制，请在浏览器打开');
      } catch {
        const input = modal.querySelector('input');
        input.focus();
        input.select();
        notify('请长按或手动复制更新地址');
      }
    });
  }
  async function check(manual = false) {
    if (loading || (!manual && checked)) return;
    loading = true;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 7500);
    try {
      const response = await fetch(MANIFEST + '?v=' + Math.floor(Date.now() / 60000), {
        credentials: 'omit',
        referrerPolicy: 'no-referrer',
        redirect: 'error',
        cache: 'no-store',
        signal: controller.signal,
      });
      if (!response.ok) throw Error();
      const release = releaseFor(await response.json(), client);
      if (!release) throw Error();
      checked = true;
      if (!newer(release.version, client.version)) {
        if (manual) notify('当前已是最新版本 ' + client.version);
        return;
      }
      // A slow network must not close a login dialog or interrupt a manuscript.
      if (
        !manual &&
        (modal.open ||
          document.querySelector('#editor, #avatar-dialog[open], [data-busy]') ||
          document.activeElement?.matches('input,textarea,select'))
      ) {
        notify('有新版本，可在页面底部点「检查更新」');
        return;
      }
      prompt(release);
    } catch {
      if (manual) notify('暂时无法检查更新，请稍后再试');
    } finally {
      clearTimeout(timeout);
      loading = false;
    }
  }
  window.addEventListener('online', () => check());
  return { check, control: `<button type="button" data-do="updates">检查更新 · ${client.version}</button>` };
}
