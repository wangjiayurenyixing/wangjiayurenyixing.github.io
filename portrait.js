import { endpoint } from './config.js?v=67-7';

const SIZE = 320;
const MAX_BYTES = 10 * 1024 * 1024;
const MAX_THUMB = 96 * 1024;
const presets = [
  [2, '海浪'],
  [15, '麦田'],
  [12, '山岚'],
  [17, '绿叶'],
  [9, '星空'],
];
const clamp = (v, min, max) => Math.max(min, Math.min(max, v));

// The server supplies only an opaque revision. An image failure reveals the initial underneath.
export function avatar(person) {
  const name = person.nickname || '读者';
  const initial = Array.from(name)[0]
    .toUpperCase()
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');
  const id = String(person.uid || person.id || '');
  const revision = person.avatar;
  const photo = /^[a-f0-9]{32}$/.test(revision || '')
    ? `<img alt="" loading="lazy" decoding="async" src="${endpoint}/api/avatar/${revision}" referrerpolicy="no-referrer">`
    : '';
  return `<span aria-hidden="true" class="avatar c${name.codePointAt(0) % 5}" data-author="${/^\d{6}$/.test(id) ? id : ''}">${initial}${photo}</span>`;
}

document.addEventListener(
  'error',
  (event) => {
    if (event.target?.matches?.('.avatar > img')) event.target.remove();
  },
  true,
);

export function refreshPortraits(person) {
  for (const node of document.querySelectorAll('.avatar[data-author]')) {
    if (node.dataset.author === person.id) node.outerHTML = avatar(person);
  }
}

async function readPhoto(src) {
  const img = new Image();
  img.decoding = 'async';
  img.src = src;
  try {
    await img.decode();
  } catch {
    throw Error('图片打不开，请换一张 JPG、PNG 或 WebP 图片。');
  }
  const pixels = img.naturalWidth * img.naturalHeight;
  if (!pixels || pixels > 50_000_000) throw Error('图片分辨率过高，请先缩小到 5000 万像素以内。');
  return img;
}

function toJPEG(canvas) {
  // Only pixels from the crop are exported; file names, location and EXIF do not leave the device.
  for (const quality of [0.9, 0.8, 0.7, 0.55]) {
    const url = canvas.toDataURL('image/jpeg', quality);
    if (url.startsWith('data:image/jpeg;base64,') && url.length - 23 <= (MAX_THUMB * 4) / 3)
      return url.slice(23);
  }
  throw Error('图片压缩失败，请换一张图片试试。');
}

export function chooseAvatar({ person, icon, save, saved }) {
  if (document.querySelector('#avatar-dialog')) return;
  const previous = person.avatar ?? null;
  const dialog = document.createElement('dialog');
  dialog.id = 'avatar-dialog';
  dialog.setAttribute('aria-labelledby', 'portrait-title');
  dialog.innerHTML = `
    <div class="row dialogtitle"><h2 id="portrait-title">更换头像</h2>
      <button class="square" type="button" aria-label="关闭" data-part="dismiss">${icon('X')}</button>
    </div>
    <div class="portrait-layout">
      <div class="portrait-view">
        <div class="portrait-circle">
          <div class="portrait-placeholder">${avatar(person)}</div>
          <canvas hidden width="${SIZE}" height="${SIZE}" tabindex="0" role="img"
            aria-label="头像预览。拖动或用方向键调整位置，使用加减键缩放。"></canvas>
        </div>
        <div data-part="adjust" class="portrait-adjust" hidden>
          <div class="portrait-zoom">
            <button aria-label="缩小" type="button" data-part="minus">${icon('Minus', 17)}</button>
            <input aria-label="头像缩放" type="range" min="1" max="4" step="0.05" value="1">
            <button aria-label="放大" type="button" data-part="plus">${icon('Plus', 17)}</button>
            <button aria-label="旋转 90 度" title="旋转 90 度" type="button" data-part="turn">${icon('RotateCw', 17)}</button>
          </div>
          <small>拖动图片调整位置</small>
        </div>
      </div>
      <div class="portrait-options">
        <input type="file" hidden accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp" aria-label="头像图片">
        <button type="button" data-part="pick" class="soft full">${icon('ImagePlus', 18)}从设备选择图片</button>
        <small>JPG、PNG 或 WebP，最大 10 MB</small>
        <div class="portrait-presets" role="group" aria-label="选择风景头像">
          ${presets.map(([n, label]) => `<button type="button" data-preset="${n}" aria-label="使用${label}头像" aria-pressed="false"><img alt="" src="images/${n}.webp"></button>`).join('')}
        </div>
        <p class="portrait-notice" role="status">保存后，头像将公开显示在作品和评论旁。</p>
        <p class="portrait-error" role="alert"></p>
        <div class="portrait-buttons">
          ${person.avatar ? '<button type="button" data-part="reset" class="text">恢复默认</button>' : ''}
          <button type="button" data-part="cancel" class="soft">取消</button>
          <button type="button" data-part="save" class="primary" disabled>保存头像</button>
        </div>
      </div>
    </div>`;
  document.body.append(dialog);
  const $ = (selector) => dialog.querySelector(selector);
  const part = (name) => $(`[data-part="${name}"]`);
  const canvas = $('canvas'),
    ctx = canvas.getContext('2d', { alpha: false });
  const file = $('input[type=file]'),
    slider = $('input[type=range]');
  const info = $('.portrait-notice'),
    error = $('.portrait-error'),
    placeholder = $('.portrait-placeholder');
  const notice = info.textContent;
  let source = null,
    rotation = 0,
    zoom = 1,
    panX = 0,
    panY = 0,
    drag = null,
    selected = null;
  let job = 0,
    loading = false,
    sending = false,
    reset = false;

  function controls() {
    for (const el of dialog.querySelectorAll('button,input')) el.disabled = sending;
    part('save').disabled = sending || loading || !(source || reset);
    part('save').textContent = sending ? '保存中…' : '保存头像';
    part('minus').disabled = sending || zoom <= 1;
    part('plus').disabled = sending || zoom >= 4;
    if (part('reset')) part('reset').disabled = sending || reset;
    for (const el of dialog.querySelectorAll('[data-preset]'))
      el.setAttribute('aria-pressed', String(el === selected));
    info.textContent = loading ? '正在读取图片…' : reset ? '保存后，将使用昵称首字作为头像。' : notice;
  }
  function draw() {
    if (!source) return;
    const w = source.naturalWidth,
      h = source.naturalHeight;
    const scale = Math.max(SIZE / w, SIZE / h) * zoom;
    const dx = Math.max(0, ((rotation % 2 ? h : w) * scale - SIZE) / 2);
    const dy = Math.max(0, ((rotation % 2 ? w : h) * scale - SIZE) / 2);
    panX = clamp(panX, -dx, dx);
    panY = clamp(panY, -dy, dy);
    ctx.fillStyle = '#f3f6f6';
    ctx.fillRect(0, 0, SIZE, SIZE);
    ctx.save();
    ctx.translate(SIZE / 2 + panX, SIZE / 2 + panY);
    ctx.rotate((rotation * Math.PI) / 2);
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(source, (-w * scale) / 2, (-h * scale) / 2, w * scale, h * scale);
    ctx.restore();
  }
  function setZoom(value) {
    if (!source || sending) return;
    const next = clamp(Math.round(value * 20) / 20, 1, 4);
    panX *= next / zoom;
    panY *= next / zoom;
    zoom = next;
    slider.value = String(zoom);
    draw();
    controls();
  }
  function display(next, preset = null) {
    source = next;
    selected = preset;
    reset = !next;
    rotation = 0;
    drag = null;
    panX = 0;
    panY = 0;
    zoom = 1;
    slider.value = '1';
    placeholder.hidden = !!next;
    canvas.hidden = !next;
    part('adjust').hidden = !next;
    if (reset) placeholder.innerHTML = avatar({ ...person, avatar: null });
    draw();
    controls();
  }
  async function choose(src, preset = null) {
    const seq = ++job;
    loading = true;
    error.textContent = '';
    controls();
    try {
      const image = await readPhoto(src);
      if (seq === job && dialog.open) display(image, preset);
    } catch (e) {
      if (seq === job) error.textContent = e.message;
    } finally {
      if (src.startsWith('blob:')) URL.revokeObjectURL(src);
      if (seq === job) {
        loading = false;
        controls();
      }
    }
  }
  part('pick').onclick = () => file.click();
  file.onchange = async () => {
    const img = file.files?.[0];
    file.value = '';
    if (!img) return;
    if (!/^image\/(jpeg|png|webp)$/i.test(img.type) || !img.size || img.size > MAX_BYTES) {
      job++;
      loading = false;
      controls();
      error.textContent =
        img.size > MAX_BYTES ? '图片不能超过 10 MB。' : '请选择有效的 JPG、PNG 或 WebP 图片。';
      return;
    }
    await choose(URL.createObjectURL(img));
  };
  for (const el of dialog.querySelectorAll('[data-preset]'))
    el.onclick = () => choose(el.querySelector('img').src, el);
  slider.oninput = () => setZoom(+slider.value);
  part('minus').onclick = () => setZoom(zoom - 0.25);
  part('plus').onclick = () => setZoom(zoom + 0.25);
  part('turn').onclick = () => {
    rotation = (rotation + 1) % 4;
    [panX, panY] = [-panY, panX];
    draw();
  };
  canvas.onpointerdown = (e) => {
    if (sending || !source || !e.isPrimary || e.button !== 0) return;
    canvas.setPointerCapture(e.pointerId);
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY };
  };
  canvas.onpointermove = (e) => {
    if (!drag || e.pointerId !== drag.id || sending) return;
    const scale = SIZE / canvas.getBoundingClientRect().width;
    panX += (e.clientX - drag.x) * scale;
    panY += (e.clientY - drag.y) * scale;
    drag.x = e.clientX;
    drag.y = e.clientY;
    draw();
  };
  canvas.onlostpointercapture =
    canvas.onpointerup =
    canvas.onpointercancel =
      () => {
        drag = null;
      };
  canvas.onkeydown = (e) => {
    if (sending) return;
    const step = e.shiftKey ? 15 : 4;
    switch (e.key) {
      case 'ArrowLeft':
        panX -= step;
        break;
      case 'ArrowRight':
        panX += step;
        break;
      case 'ArrowUp':
        panY -= step;
        break;
      case 'ArrowDown':
        panY += step;
        break;
      case '+':
      case '=':
        setZoom(zoom + 0.1);
        break;
      case '-':
        setZoom(zoom - 0.1);
        break;
      default:
        return;
    }
    e.preventDefault();
    e.stopPropagation();
    draw();
  };
  if (part('reset'))
    part('reset').onclick = () => {
      job++;
      loading = false;
      error.textContent = '';
      display(null);
    };
  part('save').onclick = async () => {
    if (sending || loading || (!source && !reset)) return;
    sending = true;
    error.textContent = '';
    controls();
    try {
      const result = await save({
        image: reset ? null : toJPEG(canvas),
        previous,
      });
      dialog.close();
      saved(result.user);
    } catch (e) {
      error.textContent = e.message || '未能保存头像，请重试。';
      error.scrollIntoView({ block: 'nearest' });
    } finally {
      sending = false;
      controls();
    }
  };
  part('cancel').onclick = part('dismiss').onclick = () => dialog.close();
  dialog.oncancel = (e) => {
    if (sending) e.preventDefault();
  };
  const leave = () => dialog.close();
  window.addEventListener('hashchange', leave);
  dialog.onclose = () => {
    job++;
    source = null;
    window.removeEventListener('hashchange', leave);
    dialog.remove();
  };
  controls();
  dialog.showModal();
  part('pick').focus({ preventScroll: true });
}
