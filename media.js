import {endpoint,readyRoute} from './config.js?v=67-7';
import {fileLimit,isFileId,isMarker,maxFiles,mediaTypes,withMedia} from './media-format.js?v=67-10';

const videoIcon='<svg class="ico" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="5" width="14" height="14" rx="3"/><path d="m16 10 6-4v12l-6-4"/></svg>';
const fileUrl=id=>`${endpoint}/api/media/${id}`;
const isVideo=m=>m.mime?.startsWith('video/');
const formLabel=label=>label.slice(1,-1);
const legacyAndroid=()=>/ShuyuanAndroid\/1\.[01](?:\.|\s|$)/.test(navigator.userAgent);
const byExtension={jpg:'image/jpeg',jpeg:'image/jpeg',png:'image/png',webp:'image/webp',gif:'image/gif',avif:'image/avif',mp4:'video/mp4',m4v:'video/mp4',webm:'video/webm',mov:'video/quicktime'};
export function mediaTools(icon){
  return `<section class="insert-media" aria-label="正文配图和视频">
    <div class="media-actions"><button class="soft" type="button" data-pick="image">${icon('ImagePlus',18)}图片</button>
    <button class="soft" type="button" data-pick="video">${videoIcon}视频</button><small>选好即上传，插入光标处</small></div>
    <input type="file" accept="image/*" multiple hidden id="story-images" aria-label="选择图片">
    <input type="file" accept="video/*" multiple hidden id="story-videos" aria-label="选择视频">
    <div class="media-files"></div><small class="media-hint"><span class="media-desktop">可拖入或粘贴 · </span>图片 ≤ 20 MB · 视频 ≤ 50 MB · 最多 ${maxFiles} 个</small>
    <small class="media-summary" role="status" aria-live="polite"></small></section>`;
}

// The article is plain text. Neither filenames nor HTML from an upload become markup.
export function renderBody(item,paragraphs,privateUrls=null){
  return withMedia(item.body||'',item.media,paragraphs,m=>{
    if(!isFileId(m.id)||!isMarker(m.label))return '';
    const src=privateUrls?privateUrls.get(m.id):fileUrl(m.id);
    const title=formLabel(m.label);
    if(!src)return `<p class="file-placeholder">${title} · 正在读取</p>`;
    return `<figure class="story-figure" data-asset="${m.id}">${isVideo(m)?
      `<video controls playsinline preload="metadata" aria-label="${title}" src="${src}"></video><a class="media-alt" href="${src}" download="67书院-${title}.${mediaTypes[m.mime]}" hidden>当前设备无法播放，下载原视频</a>`:
      `<img loading="lazy" decoding="async" src="${src}" alt="${title}">`}</figure>`;
  });
}

document.addEventListener('error',e=>{
  const el=e.target;
  if(el.matches?.('.story-figure video'))el.nextElementSibling.hidden=false;
  if(el.matches?.('.story-figure img'))el.alt='图片暂时无法加载';
},true);

async function privateFile(item,token,signal){
  if(!isFileId(item.id))throw Error('文件编号无效');
  const response=await fetch(fileUrl(item.id),{headers:{Authorization:'Bearer '+token},credentials:'omit',cache:'no-store',redirect:'error',signal});
  if(!response.ok)throw Error('文件不可用，可能已过期');
  return URL.createObjectURL(await response.blob());
}
export function inspectMedia(item,modal,token,paragraphs){
  if(!item.media?.length)return;
  const target=modal.querySelector('.prose'),urls=new Map(),controller=new AbortController();
  modal.addEventListener('close',()=>{controller.abort();for(const url of urls.values())URL.revokeObjectURL(url)},{once:true});
  (async()=>{
    for(const m of item.media){
      if(!target.isConnected||controller.signal.aborted)return;
      try{
        const url=await privateFile(m,token,controller.signal);
        if(controller.signal.aborted||!target.isConnected){URL.revokeObjectURL(url);return}
        urls.set(m.id,url);
      }catch{if(controller.signal.aborted)return;}
    }
    if(target.isConnected)target.innerHTML=renderBody(item,paragraphs,urls).replaceAll('正在读取','文件暂不可用');
  })();
}

function uploadPart(url,part,token,signal,progress){
  return new Promise((resolve,reject)=>{
    if(signal.aborted)return reject(Error('已取消'));
    const xhr=new XMLHttpRequest(),cancel=()=>xhr.abort();
    signal.addEventListener('abort',cancel,{once:true});
    xhr.open('POST',url);xhr.timeout=90000;
    xhr.setRequestHeader('Authorization','Bearer '+token);
    xhr.setRequestHeader('Content-Type','application/octet-stream');
    xhr.upload.onprogress=e=>progress(e.loaded);
    xhr.onloadend=()=>signal.removeEventListener('abort',cancel);
    xhr.onabort=()=>reject(Error('已取消'));
    xhr.onerror=xhr.ontimeout=()=>reject(Error('网络中断，请重试'));
    xhr.onload=()=>{
      let data;try{data=JSON.parse(xhr.responseText)}catch{reject(Error('上传服务暂不可用'));return}
      if(xhr.status!==200||typeof data.ready!=='boolean')reject(Error(data.error||'上传未完成'));
      else resolve(data.ready);
    };
    xhr.send(part);
  });
}

// Normalize phone photos when the browser can decode them. Re-encoding also
// removes camera metadata. Animated images, transparency and videos keep their formats.
async function preparePhoto(file,mime){
  const heic=/heic|heif/i.test(mime+' '+file.name.split('.').pop());
  if(mime!=='image/jpeg'&&!heic)return {file,mime};
  const img=new Image(),url=URL.createObjectURL(file);
  try{
    img.src=url;await img.decode();
    const scale=Math.min(1,2560/Math.max(img.naturalWidth,img.naturalHeight));
    const canvas=document.createElement('canvas');
    canvas.width=Math.max(1,Math.round(img.naturalWidth*scale));canvas.height=Math.max(1,Math.round(img.naturalHeight*scale));
    canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height);
    const converted=await new Promise(ok=>canvas.toBlob(ok,'image/jpeg',0.9));
    if(!converted)throw Error();
    return {file:converted,mime:'image/jpeg'};
  }catch{throw Error(heic?'此设备无法读取 HEIC，请选择 JPG 或 PNG':'图片无法读取，请重新选择')}
  finally{URL.revokeObjectURL(url)}
}

export function attachEditor({form,initial,api,token,cache,notify,icon,esc,show}){
  const field=form.elements.body,box=form.querySelector('.insert-media'),list=box.querySelector('.media-files');
  const rows=[],urls=new Map(),login=token();
  let disposed=false,working=false;
  const present=()=>!disposed&&form.isConnected;
  const active=row=>present()&&rows.includes(row)&&!row.controller.signal.aborted;
  const marker=row=>field.value.includes(row.label);
  const pending=()=>rows.some(r=>r.status!=='ready');
  const items=()=>rows.filter(r=>r.status==='ready'&&marker(r)).map(({id,label,mime,bytes})=>({id,label,mime,bytes}));
  const previewUrls=()=>urls;
  const summary=()=>{
    const msg=box.querySelector('.media-summary');
    msg.textContent=!rows.length?'':rows.some(r=>r.status==='error')?'请重试或移除未完成的文件。':pending()?'正在处理文件，可以继续写作。':'可剪切正文标记来移动位置。文件随草稿保存，发布后公开。';
  };
  function redraw(row){
    if(!active(row))return;
    const {status,label,preview,percent}=row;
    const thumb=preview?(isVideo(row)?`<video src="${preview}" muted playsinline preload="metadata"></video>`:`<img alt="" src="${preview}">`):(isVideo(row)?videoIcon:icon('ImagePlus'));
    const message=status==='ready'?(marker(row)?'已插入':'标记已删除'):status==='error'?row.error:status==='upload'?`上传中 ${percent}%`:'准备中…';
    row.el.innerHTML=`<div class="file-thumb">${thumb}</div><div class="file-copy"><strong>${formLabel(label)}</strong><small class="${status==='error'?'danger':''}">${esc(message)}</small>
    ${status==='upload'?`<progress max="100" value="${percent}"></progress>`:''}</div>
    ${status==='error'&&(row.file||row.id)?'<button type="button" data-file="retry" class="link">重试</button>':''}
    ${status==='ready'?`<button type="button" data-file="locate" class="link">${marker(row)?'定位':'插入'}</button>`:''}
    <button type="button" data-file="remove" class="text" aria-label="移除${formLabel(label)}">${icon('X',16)}移除</button>`;
    row.el.dataset.status=status;row.linked=marker(row);summary();
  }
  function insert(row){
    const pos=field.selectionStart??field.value.length;
    const before=field.value.slice(0,pos),after=field.value.slice(pos);
    const added=(before&&!before.endsWith('\n')?'\n':'')+row.label+(after.startsWith('\n')?'':'\n');
    if(field.value.length+added.length>field.maxLength)throw Error('正文长度不足以插入标记，请先缩短正文');
    field.setRangeText(added,pos,pos,'end');
    redraw(row);
  }
  function remove(row){
    row.controller.abort();
    if(row.preview)URL.revokeObjectURL(row.preview);
    urls.delete(row.id);rows.splice(rows.indexOf(row),1);row.el.remove();
    field.value=field.value.replaceAll(row.label,'');summary();cache();
  }
  function addRow(info){
    const row={...info,controller:new AbortController(),el:document.createElement('div'),status:'queued',percent:0};
    row.el.className='media-entry';rows.push(row);list.append(row.el);
    row.el.addEventListener('click',e=>{
      if(form.dataset.sending)return;
      const action=e.target.closest('button')?.dataset.file;
      if(action==='remove')remove(row);
      if(action==='retry'){row.status='queued';redraw(row);void process()}
      if(action==='locate'){
        if(!marker(row)){try{insert(row);cache()}catch(e){notify(e.message)}return}
        const pos=field.value.indexOf(row.label);field.focus();field.setSelectionRange(pos,pos+row.label.length);
      }
    });
    redraw(row);return row;
  }
  function enqueue(files){
    if(form.dataset.sending||!present())return;
    for(const file of Array.from(files)){
      if(rows.length>=maxFiles){notify(`每篇最多 ${maxFiles} 个文件`);break}
      let mime=file.type.toLowerCase();
      if(!mime||mime==='application/octet-stream'||mime==='video/x-m4v')mime=byExtension[file.name.split('.').pop().toLowerCase()]||'';
      if(!Object.hasOwn(mediaTypes,mime)&&!/^image\/hei[cf]$/.test(mime)){notify('请选择 JPG、PNG、GIF、WebP、AVIF 或 MP4、WebM、MOV 文件');continue}
      if(file.size<16||file.size>fileLimit(mime)){notify('文件为空或过大，图片最大 20 MB，视频最大 50 MB');continue}
      const kind=mime.startsWith('video/')?'视频':'图片';let n=1;
      while(field.value.includes(`【${kind}${n}】`)||rows.some(r=>r.label===`【${kind}${n}】`))n++;
      if(n>999){notify('请清理重复的正文标记');break}
      const row=addRow({file,mime,label:`【${kind}${n}】`});
      try{insert(row)}catch(e){remove(row);notify(e.message);break}
    }
    cache();void process();
  }
  async function process(){
    if(working||!present())return;
    working=true;
    try{
      let row;
      while(present()&&(row=rows.find(r=>r.status==='queued'))){
        row.status='upload';redraw(row);
        try{
          if(token()!==login)throw Error('请重新登录后上传');
          const signal=row.controller.signal;
          if(!row.file){
            const url=await privateFile(row,login,signal);
            if(!active(row)){URL.revokeObjectURL(url);continue}
            row.preview=url;
          }else{
            if(!row.preview){
              const processed=await preparePhoto(row.file,row.mime);if(!active(row))continue;
              row.file=processed.file;row.mime=processed.mime;row.bytes=row.file.size;
              row.preview=URL.createObjectURL(row.file);redraw(row);
            }
            if(!row.upload)row.upload=await api('media-start',{mime:row.mime,bytes:row.bytes},signal);
            if(!active(row))continue;
            const base=await readyRoute();
            const {id,chunk}=row.upload;
            if(!isFileId(id)||!Number.isInteger(chunk)||chunk<1)throw Error('上传服务不可用');
            let done=false;
            for(let n=row.part||0;n*chunk<row.bytes;n++){
              if(!active(row)||token()!==login)throw Error('上传中断');
              row.part=n;
              const update=bytes=>{
                if(!active(row))return;
                row.percent=Math.min(99,Math.round(100*(n*chunk+bytes)/row.bytes));
                const progress=row.el.querySelector('progress');if(progress)progress.value=row.percent;
                const text=row.el.querySelector('small');if(text)text.textContent=`上传中 ${row.percent}%`;
              };
              done=await uploadPart(`${base}/api/media-part?id=${id}&part=${n}`,row.file.slice(n*chunk,(n+1)*chunk),login,signal,update);
            }
            if(!done)throw Error('上传尚未完成，请重试');
            row.id=id;
          }
          if(!active(row))continue;
          urls.set(row.id,row.preview);row.status='ready';redraw(row);cache();
        }catch(e){if(active(row)){row.status='error';row.error=e.message||'上传失败';redraw(row)}}
      }
    }finally{working=false}
  }
  for(const kind of ['image','video']){
    const picker=box.querySelector('#story-'+kind+'s');
    box.querySelector(`[data-pick="${kind}"]`).addEventListener('click',()=>{
      if(kind==='video'&&legacyAndroid()){
        show('更新安卓客户端',`<p>旧版只能选择图片。请更新到 1.2.0，或在手机浏览器打开书院上传视频。</p><p><a class="link" href="https://wangqiwei366.github.io/download/#shuyuan67">前往博客下载新版</a></p><input readonly value="https://wangqiwei366.github.io/download/#shuyuan67" aria-label="更新地址">`);
        return;
      }
      picker.click();
    });
    picker.addEventListener('change',()=>{enqueue(picker.files);picker.value=''});
  }
  form.addEventListener('dragover',e=>{if(e.dataTransfer.types.includes('Files')){e.preventDefault();box.classList.add('dragging')}});
  form.addEventListener('dragleave',e=>{if(!form.contains(e.relatedTarget))box.classList.remove('dragging')});
  form.addEventListener('drop',e=>{box.classList.remove('dragging');if(e.dataTransfer.files.length){e.preventDefault();enqueue(e.dataTransfer.files)}});
  field.addEventListener('paste',e=>{if(e.clipboardData?.files.length){e.preventDefault();enqueue(e.clipboardData.files)}});
  field.addEventListener('input',()=>{for(const row of rows)if(row.linked!==marker(row))redraw(row)});
  for(const info of initial||[])if(isMarker(info.label)){
    const row=addRow(info);
    if(!isFileId(row.id)){row.status='error';row.error='上次未传完，请移除并重新选取';redraw(row)}
  }
  void process();
  return {
    items,previewUrls,pending,
    cached:()=>rows.filter(marker).map(({id,label,mime,bytes})=>({id,label,mime,bytes})),
    validate(){
      if(pending())throw Error('请等文件上传完成，或重试、移除失败的文件');
      if(rows.some(row=>field.value.split(row.label).length>2))throw Error('同一附件的正文标记只能保留一个');
    },
    destroy(){disposed=true;for(const row of rows){row.controller.abort();if(row.preview)URL.revokeObjectURL(row.preview)}urls.clear()}
  };
}
