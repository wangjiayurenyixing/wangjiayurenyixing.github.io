// Android WebView cannot download a blob: URL with its normal download manager.
// The native app provides a private port tied to this document. The website only
// sends content it has just generated, in response to a click on a download link.
export function installExports(getArchive, notify) {
  if (!navigator.userAgent.includes('ShuyuanAndroid/')) return;
  let port, transfer;
  window.addEventListener('message', event => {
    if (event.data !== '67-export' || !event.ports[0] || event.source || port) return;
    port = event.ports[0];
    port.onmessage = async ({data}) => {
      if (data === 'done') { transfer = null; return; }
      if (data !== 'next' || !transfer) return;
      try {
        const {blob, offset} = transfer;
        if (offset === blob.size) { port.postMessage('end'); return; }
        const part = new Uint8Array(await blob.slice(offset,offset+32768).arrayBuffer());
        transfer.offset += part.length;
        port.postMessage(btoa(String.fromCharCode(...part)));
      } catch { port.postMessage('abort'); }
    };
  });
  document.addEventListener('click', async event => {
    const el = event.target.closest('#export-note a[download]');
    if (!el) return;
    event.preventDefault();
    const archive = getArchive();
    if (!port || !archive) return notify('请重新打开应用后下载');
    if (transfer) return notify('正在保存上一份文件');
    const type = el.href===archive.zip ? 'zip' : el.href===archive.book ? 'html' : '';
    if (!type) return;
    transfer = {blob:type==='zip'?archive.zipBlob:archive.bookBlob,offset:0};
    port.postMessage(type);
  });
}
