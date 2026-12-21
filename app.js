import {attachEditor,mediaTools,renderBody,inspectMedia} from './media.js?v=67-10';
import {plainText} from './media-format.js?v=67-10';
import {createCounter,createTrafficView} from './traffic.js?v=67-9';
import {detectClient,updates} from './updates.js?v=67-10';
import {installExports} from './exports-native.js?v=67-7';
import {observeLibrary} from './live.js?v=67-7';
import {createSerialUI} from './series.js?v=67-7';
import {icons} from './icons.js?v=67-6';
import {avatar,chooseAvatar,refreshPortraits} from './portrait.js?v=67-7';
import {categories,covers,community} from './shared.js?v=67-10';
import {requestJson,readyRoute,directEntry,liveAddresses} from './config.js?v=67-7';
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)],main=$('#main'),head=$('#head'),modal=$('#modal');
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const icon=(name,size=18)=>`<svg class="ico" style="--size:${size/16}rem" viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${(icons[name]||icons.BookOpen).map(([tag,p])=>`<${tag} ${Object.entries(p).map(([k,v])=>`${k}="${v}"`).join(' ')}/>`).join('')}</svg>`;
const button=(act,label,i='',cls='',more='')=>`<button type="button" class="${cls}" data-do="${act}" ${more}>${i?icon(i):''}${label}</button>`;
const small=(act,label,i,cls='',more='')=>button(act,'',i,cls+' square',`aria-label="${label}" title="${label}" `+more);
const field=(label,name,type='text',hint='',extra='')=>`<label class="field">${label}<input type="${type}" name="${name}" placeholder="${hint}" required ${extra}></label>`;
const date=t=>new Date(t).toLocaleDateString('zh-CN',{year:'numeric',month:'2-digit',day:'2-digit'}).replaceAll('/','.');

const textBody=t=>t.split(/\n+/).filter(x=>x.trim()).map(x=>`<p>${esc(x)}</p>`).join('');
const store={get(k){try{return localStorage.getItem('cx-'+k)||''}catch{return ''}},set(k,v){try{if(v===null)localStorage.removeItem('cx-'+k);else localStorage.setItem('cx-'+k,v);return true}catch{return false}}};
let mediaEditor=null;
let refreshService, writing=0, painting=0, revision=0, searching=0;
let user=null,token=store.get('session'),route='',param='',version=0,activity=0,toastTimer,afterLogin=null,scope='all',sort=store.get('sort')||'new',category='',keyword='',page=0,current=null,reply=null,edited=null,adminTab='reports',adminSearch='',step=0,night=store.get('dark')==='1',font=Math.min(28,Math.max(15,+store.get('font')||19));
function applyTheme(){
 const root=document.documentElement;
 root.classList.toggle('night',night);
 const theme=document.querySelector('meta[name="theme-color"]');
 if(theme)theme.content=getComputedStyle(root).getPropertyValue('--bg').trim();
}
applyTheme();
function notify(text){let box=$('#toast');box.textContent=text;box.classList.add('on');clearTimeout(toastTimer);toastTimer=setTimeout(()=>box.classList.remove('on'),3200)}
function show(title,body,wide=''){modal.className=wide;modal.innerHTML=`<div class="row dialogtitle"><h2 id="modal-title">${esc(title)}</h2>${small('close','关闭','X')}</div>${body}<p id="problem" role="alert"></p>`;if(!modal.open)modal.showModal();modal.scrollTop=0;
 const first=modal.querySelector('input:not([type=hidden]),textarea');
 if(first&&innerHeight>485)first.focus({preventScroll:true});}
function connectionLink(){
 return '<a class="link connection-link" href="'+directEntry+'" target="_blank" rel="noopener noreferrer">打开另一入口</a>';
}
function error(e){
 const msg=e?.message||'操作失败，请重试';
 const problem=modal.open&&$('#problem');
 if(!problem)return notify(msg);
 problem.textContent=msg;
 if(e?.connection)problem.insertAdjacentHTML('beforeend',connectionLink());
 problem.scrollIntoView({block:'nearest'});
}
async function api(path,body,signal){
 const ticket=token;
 if(body){writing++;revision++}
 let response;
 try { response=await requestJson(path,body,ticket,signal) }
 finally { if(body){writing--;revision++} }
 if(ticket!==token)throw Error('登录状态已改变，请刷新');
 const {res:r,json:d}=response;
 if(!r.ok){if(r.status===401){if(route==='write')cacheDraft();signOut();header();if(route==='admin'||route==='me'||route==='shelf')void paint()}throw Object.assign(Error(d.error||'请求失败，请稍后重试'),{status:r.status})}
 return d;
}
function signOut(){trafficPanel.stop();counter.reset();releaseArchive();user=null;token='';store.set('session',null)}function accept(v){user=v.user;token=v.token;store.set('session',token);header()}
function header(){head.innerHTML=`<div class="wrap bar"><a href="#/" data-do="home" class="logo"><span>${icon('BookOpen',30)}${icon('Waves',29)}</span>67书院</a><nav aria-label="主导航">${[['','首页','Compass'],['shelf','书架','BookMarked'],['me','我的','UserRound']].map(([r,t,i])=>`<a class="${route===r?'active':''}" ${route===r?'aria-current="page"':''} href="#/${r}" data-do="${r||'home'}">${r==='me'&&user?.avatar?avatar(user):icon(i,17)}${t}</a>`).join('')}${user?.admin?`<a href="#/admin" class="${route==='admin'?'active':''}">${icon('ShieldCheck',17)}管理</a>`:''}</nav><div class="actions"><form id="search" role="search"><button aria-label="搜索作品">${icon('Search',17)}</button><input type="search" name="q" aria-label="搜索作品或作者" maxlength="70" placeholder="搜索作品或作者" value="${esc(keyword)}"></form>${small('searchpop','搜索','Search','mob')}${small('dark',night?'切换浅色':'切换深色',night?'Sun':'Moon','mode')}${button('write','<span>写小说</span>','PenLine','primary write','aria-label="写小说"')}</div></div>`}
function go(where){let hash='#/'+where;if(location.hash===hash)paint();else location.hash=hash}
function gate(fn){if(user)return fn();afterLogin=fn;auth('login')}
function auth(kind='login'){readyRoute().catch(()=>{});let fresh=kind==='register';show(fresh?'注册 67书院 账号':'登录 67书院',`<p class="muted">${fresh?'昵称支持中文、英文或混合输入，注册后自动分配六位数字 ID。':'使用 67书院 账号继续写作、评论和收藏。'}</p><small>登录后，站长可查看近 30 天的到访时间和平台，访客仅计次数。</small><form id="${kind}">${field(fresh?'昵称':'昵称或六位 ID','name','text',fresh?'希望大家怎么称呼你？':'输入昵称或 ID','maxlength="24" autocomplete="username" autocapitalize="none" spellcheck="false"')}${field('密码','password','password','至少 8 个字符',`minlength="8" maxlength="128" autocomplete="${fresh?'new':'current'}-password"`)}${fresh?field('确认密码','confirm','password','再输入一次密码','autocomplete="new-password" maxlength="128" minlength="8"')+'<small>注册即同意遵守社区约定，禁止侵犯他人权益。</small>':''}<button class="primary full">${fresh?'注册并登录':'登录'}</button></form><p class="swap">${fresh?'有账号了？':'第一次来？'}${button(fresh?'login':'register',fresh?'去登录':'注册账号','','link')}</p>`)}
function ask(title,desc,action,label='确定',reason=false){pending=action;show(title,`<p class="muted">${esc(desc)}</p><form id="ask">${reason?'<label class="field">原因<textarea name="reason" required maxlength="180" rows="3" placeholder="请简要说明原因"></textarea></label>':''}<div class="end">${button('close','取消','','soft')}<button class="primary">${label}</button></div></form>`)}
let pending=null;
const serial=createSerialUI({api,user:()=>user,pageVersion:()=>version,esc,date,avatar,icon,button,show,ask,notify,store,go,refresh:paint,covers,categories});
function hero(){
 return `<section class="hero"><div class="intro"><div class="kicker"><i></i>双人小说集<i></i></div><h1>汪嘉昱 <em>&amp;</em> 任奕行</h1><p>有些故事，从两个人的名字开始。</p><div id="heroActions" class="inline"></div></div></section>`;
}
function setCatalogueState(isEmpty){
 main.classList.toggle('no-stories',isEmpty);
 const actions=$('#heroActions');
 if(!actions)return;
 actions.innerHTML=isEmpty
   ? button('write','写第一篇','PenLine','primary')+button('about','社区约定','BookOpen','glass')
   : button('start','开始阅读','BookOpen','primary')+button('random','随机一篇','Shuffle','glass');
}
function firstPage(){
 return `<div class="empty home-empty"><div class="book-mark" aria-hidden="true"><i></i><span>${icon('Feather',32)}</span><i></i></div><h3>还没有公开作品</h3><p>第一篇故事发布后，会出现在这里。</p></div>`;
}
function mark(s,k,full=false){let save=k==='save',on=save?s.saved:s.liked;let label=save?(on?'取消收藏':'收藏'):(on?'取消点赞':'点赞');return button('mark',save?(full?(on?'已收藏':'收藏'):''):(full?(on?'已赞 ':'点赞 '):'')+s.likes,save?'Bookmark':'Heart',`mark ${save?'bookmark':'heart'} ${on?'chosen':''} ${full?'soft':''}`,`aria-label="${label}" title="${label}" aria-pressed="${!!on}" data-id="${s.id}" data-kind="${k}"`)}
function card(s){if((scope==='all'||scope==='following')&&s.seriesId)return serial.bookCard(s);const own=scope==='mine'||scope==='draft',draft=s.visibility==='draft',available=!draft&&!s.hidden,href=available?'#/story/'+s.id:'#/write/'+s.id;return `<article class="card" data-key="${s.id}"><div class="pic"><a href="${href}" tabindex="-1" aria-hidden="true"><img src="images/${s.cover}.webp" alt=""></a><span class="tag">${s.hidden?'已下架':draft?'草稿':s.pinned?'置顶 · ':''}${!s.hidden&&!draft?esc(s.category):''}</span>${available?mark(s,'save'):''}</div><div class="cardbody">${serial.chapterTag(s,available)}<h3><a href="${href}" title="${esc(s.title)}">${esc(s.title)}</a></h3><p>${esc(s.hidden?'下架原因：'+s.reason:s.summary||'还没有正文')}</p><div class="byline">${avatar(s)}<span class="author">${esc(s.nickname)}</span><time>${date(s.published||s.updated)}</time>${available?`<div class="stats">${mark(s,'like')}<a href="#/story/${s.id}/comments" aria-label="评论 ${s.comments}">${icon('MessageCircle',16)}${s.comments}</a></div>`:''}</div>${own?`<div class="editbar"><a href="#/write/${s.id}">${icon('Pencil',15)}编辑</a>${button('remove','删除','Trash2','danger',`data-id="${s.id}"`)}</div>`:''}</div></article>`}
const empty=(msg,detail='',extra='')=>`<div class="empty">${icon('BookOpen',32)}<h3>${esc(msg)}</h3><p>${esc(detail)}</p>${extra}</div>`;
function tabs(options,value,act){return `<div class="tabs">${options.map(([id,name])=>button(act,esc(name),'',value===id?'sel':'',`data-value="${id}" aria-pressed="${id===value}"`)).join('')}</div>`}
function sortMenu(){return `<label class="sort">${icon(sort==='hot'?'Flame':'Clock3',16)}<select aria-label="作品排序" id="sort">${[['new','最新发布'],['hot','热度优先'],['like','最多点赞'],['old','最早发布']].map(([v,n])=>`<option value="${v}" ${sort===v?'selected':''}>${n}</option>`).join('')}</select>${icon('ChevronDown',15)}</label>`}
function listing(){return `<section id="discover"><div class="row tools"><h2>${scope==='all'?(keyword?'搜索结果':'发现作品'):({mine:'我的作品',draft:'草稿箱',save:'我的收藏',like:'我的点赞',following:'正在追读'}[scope])}<span class="total" id="count"></span></h2>${scope==='all'?button('reload','刷新','RefreshCw','refresh text'): ''}${scope==='all'?tabs([['','全部'],...categories.map(s=>[s,s])],category,'category'):''}${sortMenu()}</div>${keyword?`<div class="query">${button('clear','<span>“'+esc(keyword)+'”</span>','X','soft','aria-label="清除搜索"')}</div>`:''}<div id="grid" class="grid" aria-live="polite"></div><div id="more"></div></section>`}
async function load(fresh=true){
 searching++;
 try {return await loadList(fresh)} finally {searching--}
}
async function loadList(fresh){
 const seq=++activity, box=$('#grid');
 if(!box)return;
 const n=fresh?0:page+1;
 if(fresh)box.innerHTML='<div class="wait">正在翻开作品…</div>';
 $('#more').innerHTML='';
 try{
  const r=await api('stories?'+new URLSearchParams({scope,sort,category,q:keyword,page:n}));
  if(seq!==activity||!box.isConnected)return;
  page=n;
  renderList(box,r,fresh);
 }catch(e){
  if(seq!==activity||!box.isConnected)return;
  if(fresh)box.innerHTML=empty('暂时无法读取作品',e.message,button('reload','重试','RefreshCw','soft')+(e.connection?connectionLink():''));
  else{$('#more').innerHTML=button('more','重试','','soft');error(e)}
 }
}
function renderList(box,r,fresh){
  const noStories=scope==='all'&&!keyword&&!category&&r.total===0;
  if(scope==='all')setCatalogueState(noStories);
  $('#count').textContent=r.total+(['all','following'].includes(scope)?' 部':' 篇');
  if(fresh)box.innerHTML='';
  box.insertAdjacentHTML('beforeend',r.items.map(card).join(''));
  if(noStories)box.innerHTML=firstPage();
  else if(!r.total){
   const shelf=scope==='save'||scope==='like'||scope==='following';
   box.innerHTML=scope==='all'
     ? empty('没找到匹配的作品','试试其他标题、作者或分类。',button('clear','查看全部','','soft'))
     : empty(scope==='following'?'还没有追读的连载':'这里还没有作品',scope==='following'?'在连载封面或目录页点击「追书」，就能在这里找到它。':'',shelf?button('home','去发现作品','','primary'):button('write','写一篇','PenLine','primary'));
  }
  $('#more').innerHTML=r.more?button('more','加载更多','ChevronDown','soft'):'';
}
async function home(){scope='all';main.innerHTML=(keyword?'':hero())+listing();await load()}
async function account(){if(!user){main.innerHTML=`<section class="welcome"><div>${icon('BookOpen',38)}<h1>${route==='shelf'?'我的书架':'我的'}</h1><p>登录后，收藏喜欢的故事，留下评论，或写下自己的篇章。</p><div class="inline">${button('login','登录','','primary')}${button('register','注册账号','','soft')}</div></div></section>`;return}
const shelf=route==='shelf';scope=(shelf?['save','like','following']:['mine','draft','series']).includes(param)?param:(shelf?'save':'mine');main.innerHTML=(shelf?`<section class="panel row"><h1>我的书架</h1>${tabs([['save','收藏'],['like','点赞'],['following','追书']],scope,'scope')}</section>`:`<section class="panel user"><div class="inline"><button class="change-portrait" type="button" aria-label="编辑头像" title="更换头像" data-do="portrait">${avatar(user)}<span class="camera">${icon('Camera',15)}</span></button><div><h2>${esc(user.nickname)} ${user.admin?'<b class="badge">站长</b>':''}</h2><small>ID ${user.id}　·　${date(user.joined)} 加入</small>${button('portrait','更换头像','','portrait-link')}</div></div><div class="inline">${user.admin?button('admin','管理后台','ShieldCheck','primary'):''}${button('settings','账号设置','Settings','soft')}${button('logout','退出','LogOut','soft')}</div></section>${tabs([['mine','已发布'],['draft','草稿箱'],['series','我的连载']],scope,'scope')}`)+(scope==='series'?'<section id="my-books"><div class="wait">正在读取连载…</div></section>':listing());if(scope==='series')await serial.manager(version);else await load()}
function settings(){show('账号设置',`<div class="settings-portrait">${avatar(user)}<div>${button('portrait','更换头像','Camera','link')}<p class="muted">登录 ID：${user.id}</p></div></div><form id="profile">${field('昵称','nickname','text','昵称',`maxlength="24" value="${esc(user.nickname)}"`)}<button class="soft full">保存昵称</button></form><form id="password">${field('原密码','old','password','当前密码','autocomplete="current-password"')}${field('新密码','next','password','至少 8 个字符','autocomplete="new-password" minlength="8" maxlength="128"')}${field('确认新密码','confirm','password','请再次输入','autocomplete="new-password" minlength="8" maxlength="128"')}<button class="primary full">修改密码并退出其他设备</button></form>`)}
let commentPage=0;
async function comments(fresh=true){
 const id=current.id, target=$('#replies'), n=fresh?0:commentPage+1;
 const d=await api('comments?id='+id+'&page='+n);
 if(!target?.isConnected)return;
 commentPage=n;
 renderComments(target,d,fresh);
}
function renderComments(target,d,fresh){
 if(fresh)target.innerHTML='';
 target.insertAdjacentHTML('beforeend',d.items.map(c=>`<article class="comment">${avatar(c)}<div><strong>${esc(c.nickname)}</strong> <small>${date(c.created)}</small><p>${c.replying?`<b>回复 ${esc(c.replying)}：</b>`:''}${esc(c.body)}</p><div class="inline">${button('reply','回复','','text',`data-id="${c.id}" data-name="${esc(c.nickname)}"`)}${user?.id===c.uid?button('deletecomment','删除','','text',`data-id="${c.id}"`):button('report','举报','','text',`data-id="${c.id}" data-kind="comment"`)}${user?.admin?button('change','隐藏','','text',`data-id="${c.id}" data-action="silence"`):''}</div></div></article>`).join(''));
 if(fresh&&!d.items.length)target.innerHTML='<p class="wait">还没有评论，来聊聊这个故事吧。</p>';
 $('#nextcomments').innerHTML=d.more?button('morecomments','更多评论','','soft'):''
}
function renderArticle(s){return `<article class="sheet">${s.seriesId?serial.chapterTag(s):`<span class="pill">${esc(s.category)}</span>`}<h1>${esc(s.title)}</h1><div class="inline meta">${avatar(s)}${esc(s.nickname)}<small>${date(s.published)} · ${s.length} 字</small></div><img class="chapter" src="images/${s.cover}.webp" alt=""><div class="prose" style="font-size:${font/16}rem">${renderBody(s,textBody)}</div>${serial.chapterNav(s)}<div class="interact" data-key="${s.id}">${mark(s,'like',true)}${mark(s,'save',true)}${user?.id===s.uid?button('edit','编辑','Pencil','text'):button('report','举报','Flag','text',`data-id="${s.id}" data-kind="story"`)}${user?.admin?button('change','下架','','danger',`data-id="${s.id}" data-action="hide"`):''}</div></article>`}
async function read(seq){const s=(await api('story?id='+encodeURIComponent(param))).item;if(seq!==version)return;current=s;reply=null;document.title=s.title+' · 67书院';main.innerHTML=`<div class="reader"><div class="row readtools">${button('back','返回','ArrowLeft','text')}<div class="inline">${small('smaller','缩小字号','Minus')}<span id="size">${font}</span>${small('larger','放大字号','Plus')}${small('copy','复制链接','Share2')}${small('dark','切换明暗',night?'Sun':'Moon')}</div></div>${renderArticle(s)}<section class="sheet" id="comments"><h2>评论 <span class="total" id="ncomments">${s.comments}</span></h2>${user?`<form id="comment"><div id="replyto"></div><textarea name="body" aria-label="评论内容" placeholder="说说你的感受…" required maxlength="800" rows="3"></textarea><div class="end"><button class="primary">${icon('Send',16)}发布评论</button></div></form>`:`<p class="muted">${button('login','登录','','link')} 后可以评论和回复。</p>`}<div id="replies"></div><div id="nextcomments"></div></section></div>`;
 if(s.seriesId && user)api('progress',{id:s.id,seriesId:s.seriesId}).catch(()=>{});
 await comments();if(location.hash.endsWith('/comments'))$('#comments')?.scrollIntoView()}
const requestedBook=()=>param==='new'?(location.hash.split('/')[3]||''):'';
const draftKey=()=>`draft-${user?.id}-${requestedBook()?'series-'+requestedBook():param||'new'}`;
function draftPayload(){let form=$('#editor');const v=Object.fromEntries(new FormData(form));return {...v,media:mediaEditor?.items()||[],seriesId:v.seriesId||null,chapter:v.seriesId&&v.chapter?Number(v.chapter):null,cover:Number(v.cover),id:edited?.id||null,version:edited?.updated||0}}
function cacheDraft(){if(!$('#editor')||!user)return;if($('#editor').dataset.sending)return;let v=draftPayload();v.media=mediaEditor?.cached()||v.media;let ok=store.set(draftKey(),JSON.stringify(v));$('#autosave').textContent=ok?'已暂存至本机':'请手动保存';$('#words').textContent=Array.from(plainText(v.body,v.media).replace(/\s/g,'')).length+' 字'}
async function write(seq){
 if(!user){main.innerHTML=empty('登录后开始创作','',button('login','登录','','primary'));return}
 const requested=requestedBook();
 const [bookResult,editResult]=await Promise.allSettled([serial.listMine(),param&&param!=='new'?api('edit?id='+encodeURIComponent(param)):null]);
 if(seq!==version)return;
 if(editResult.status==='rejected')throw editResult.reason;
 if(bookResult.status==='rejected')throw bookResult.reason;
 const books=bookResult.value;edited=editResult.value?.item||null;
 const b=books.find(x=>x.id===requested);
 if(requested&&(!b||b.complete))throw Error('找不到可续写的连载，请回到「我的连载」查看');
 let cache;try{cache=JSON.parse(store.get(draftKey()))}catch{}
 const v=cache?.version===(edited?.updated||0)?{...edited,...cache}:(edited||{cover:b?.cover??8,category:b?.category??'日常',seriesId:b?.id,chapter:b?.nextNumber});
const live=edited?.visibility==='public';main.innerHTML=`<div class="writer"><div class="row"><h1>${live?'编辑作品':'写小说'}</h1>${button('me','我的作品','ArrowLeft','text')}</div><form id="editor" class="sheet">${serial.controls(books,v,edited)}<input type="text" name="title" aria-label="作品标题" placeholder="为故事起个名字" value="${esc(v.title)}" maxlength="65" class="big"><div class="fields"><label class="field">分类<select name="category">${categories.map(k=>`<option ${k===v.category?'selected':''}>${k}</option>`).join('')}</select></label><label class="field">摘要（可选）<input name="summary" placeholder="留空则自动截取正文" value="${esc(v.summary)}" maxlength="150"></label></div><details><summary><img id="mini" alt="" src="images/${v.cover}.webp"> 选择封面 ${icon('ChevronDown')}</summary><div class="covers">${covers.map((i,n)=>`<label><input type="radio" aria-label="封面 ${n+1}" name="cover" value="${i}" ${v.cover===i?'checked':''}><img src="images/${i}.webp" alt=""></label>`).join('')}</div></details>${mediaTools(icon)}<textarea name="body" class="body" maxlength="50000" aria-label="小说正文" placeholder="在这里，写下他们的故事…">${esc(v.body)}</textarea><div class="row publish"><small><span id="words">${Array.from(plainText(v.body||'',v.media).replace(/\s/g,'')).length} 字</span> · <span id="autosave">${cache?.version===(edited?.updated||0)?'已恢复本机暂存':'本机自动暂存'}</span></small><div class="inline">${button('preview','预览','Eye','text')}${live?'':button('draft','存草稿','FileText','soft')}<button class="primary" ${edited?.hidden?'disabled':''}>${live?'保存修改':'发布作品'}</button></div></div><small>${edited?.hidden?'已下架，原因：'+esc(edited.reason)+'。可复制原文，或联系管理员复核。':'请发布原创虚构内容，尊重他人隐私。发布后所有人可读。'}</small></form></div>`;serial.selection(edited,false);
 mediaEditor=attachEditor({form:$('#editor'),initial:v.media,api,token:()=>token,cache:cacheDraft,notify,icon,esc,show});
}
async function publish(draft){mediaEditor?.validate();if(!$('#editor').reportValidity())return;const v=draftPayload();if(!v.title.trim()&&!v.body.trim())throw Error('先写点内容吧');if(!draft&&(!v.title.trim()||!v.body.trim()))throw Error('请填写标题和正文');const key=draftKey();const form=$('#editor');if(form.dataset.sending)return;
 form.dataset.sending='yes';
 const editable=[...form.elements].filter(el=>!el.disabled);
 editable.forEach(el=>el.disabled=true);
 let res;
 try{res=await api('write',{...v,draft})}finally{delete form.dataset.sending;editable.forEach(el=>el.disabled=false)}
 store.set(key,null);if(!form.isConnected)return;notify(draft?'草稿已保存':v.id?'作品已保存':'发布成功');go(draft?'me/draft':'story/'+res.id)}
const adminLabels={hide:'下架作品',restore:'恢复作品',pin:'置顶作品',unpin:'取消置顶',silence:'隐藏评论',show:'恢复评论',suspend:'停用账号',enable:'恢复账号',resolve:'标记已处理'};
const changeButton=(a,id)=>button('change',adminLabels[a],'',(['suspend','hide','silence'].includes(a)?'soft danger':'soft'),`data-id="${id}" data-action="${a}"`);
function admRow(v){let content='',buttons='',title='',when=v.created||v.published||v.joined;const see=button('inspect','查看正文','','soft',`data-id="${v.id}"`);if(adminTab==='stories'){title=(v.seriesId?'《'+v.seriesTitle+'》第 '+v.chapter+' 章 · ':'')+v.title+(v.hidden?' · 已下架':v.pinned?' · 置顶':'');content=v.summary;buttons=see+(v.hidden?'':changeButton(v.pinned?'unpin':'pin',v.id))+changeButton(v.hidden?'restore':'hide',v.id)}else if(adminTab==='users'){title=v.nickname+' · '+v.id;content=v.admin?'站长':(v.disabled?'已停用':'正常')+' · '+v.total+' 篇作品';buttons=v.admin?'':changeButton(v.disabled?'enable':'suspend',v.id)}else if(adminTab==='comments'){title='《'+v.title+'》'+(v.hidden?' · 已隐藏':'');content=v.body;buttons=changeButton(v.hidden?'show':'silence',v.id)}else if(adminTab==='reports'){title=(v.done?'已处理 · ':'待处理 · ')+(v.kind==='story'?'作品':'评论')+'举报';content=v.reason+'\n'+v.quote;buttons=button('locate','查看内容','','soft',`data-id="${esc(v.target)}" data-kind="${v.kind}"`)+(v.done?'':changeButton('resolve',v.id))}else{title=(adminLabels[v.action]||v.action)+' · '+v.target;content=v.note}
return `<div class="adminrow"><div>${adminTab==='users'?`<div class="admin-identity">${avatar(v)}<strong>${esc(title)}</strong></div>`:`<strong>${esc(title)}</strong>`}<p>${esc(content)}</p><small>${esc(v.nickname)} · ${date(when)} ${esc(adminTab==='reports'||adminTab==='audit'?'':v.reason||v.note)}</small></div><div class="inline">${buttons}</div></div>`}

let runningArchive = null,
  lastArchive = null;
function archiveControls() {
  return `<div class="admin-export">
    <div class="export-intro"><span class="export-mark">${icon('Files', 21)}</span><div><strong>全站离线阅读</strong><small>公开作品、章节目录、评论和配图视频 · HTML 压缩包</small></div></div>
    ${button('download-pages', '下载页面', 'Download', 'primary', 'aria-describedby="export-note"')}
    <div id="export-note" role="status" aria-live="polite" hidden></div>
  </div>`;
}
function releaseArchive() {
  if (runningArchive) {
    runningArchive.abort();
    runningArchive = null;
  }
  if (lastArchive) {
    URL.revokeObjectURL(lastArchive.zip);
    URL.revokeObjectURL(lastArchive.book);
    lastArchive = null;
  }
}
function renderArchive() {
  const status = $('#export-note'),
    control = $('[data-do=download-pages]');
  if (!status || !control) return;
  control.disabled = !!runningArchive;
  control.innerHTML = icon('Download') + (runningArchive ? '正在打包…' : '下载页面');
  status.hidden = !runningArchive && !lastArchive;
  if (runningArchive) {
    status.innerHTML = `<div class="row"><span class="export-state">正在准备…</span>${button('stop-download', '取消', '', 'text')}</div><progress max="100" value="0" aria-label="导出进度"></progress>`;
  } else if (lastArchive) {
    const { pages, totals, zip, book, stamp, skipped } = lastArchive;
    status.innerHTML = `<div class="export-done">${icon('CircleCheck', 16)}已生成 ${pages} 个 HTML 页面，含 ${totals.articles} 篇正文、${totals.books} 部连载和 ${totals.comments} 条评论。</div>
      <div>解压后打开 <b>index.html</b>。${skipped ? '有 ' + skipped + ' 个媒体文件未能保存，已在正文中标注。' : ''}</div>
      <div class="export-links"><a href="${zip}" download="67书院-全站页面-${stamp}.zip">${icon('Download', 15)}重新下载 ZIP</a><a href="${book}" download="67书院-合订本-${stamp}.html">${icon('FileText', 15)}单独下载合订本 HTML（不含视频）</a></div>`;
  } else status.textContent = '';
}
async function exportPages() {
  if (!user?.admin || runningArchive) return;
  releaseArchive();
  const operation = new AbortController();
  runningArchive = operation;
  renderArchive();
  function report(label, percent) {
    if (runningArchive !== operation) return;
    const text = $('#export-note .export-state'),
      bar = $('#export-note progress');
    if (text) text.textContent = label;
    if (bar) bar.value = percent;
  }
  try {
    const { createArchive } = await import('./archive.js?v=67-10');
    const result = await createArchive({ api, signal: operation.signal, report });
    if (operation.signal.aborted || !user?.admin || route !== 'admin' || runningArchive !== operation)
      return;
    const { zip, book, ...summary } = result;
    lastArchive = { ...summary, zipBlob:zip, bookBlob:book, zip: URL.createObjectURL(zip), book: URL.createObjectURL(book) };
    runningArchive = null;
    renderArchive();
    $('#export-note a[download]')?.click();
  } catch (e) {
    if (runningArchive !== operation) return;
    runningArchive = null;
    renderArchive();
    const status = $('#export-note');
    if (!status) return;
    status.hidden = false;
    status.textContent = operation.signal.aborted
      ? '已取消下载。'
      : e.connection || e.name === 'TypeError'
        ? '下载未完成，请检查网络后重试。'
        : e.message || '下载失败，请重试。';
  } finally {
    if (runningArchive === operation) {
      runningArchive = null;
      renderArchive();
    }
  }
}
async function admin(seq){if(!user?.admin){main.innerHTML=empty('需要管理员权限','',button('me','返回我的','','soft'));return}const totals=await api('admin/totals');if(seq!==version)return;main.innerHTML=`<div class="admin"><div class="row"><h1>管理后台</h1>${button('me','返回我的','ArrowLeft','text')}</div><a class="traffic-entry" href="#/admin/traffic">${icon('CalendarDays',21)}访问统计<small>文章总字数、每日访问和软件打开次数</small>${icon('ChevronRight',17)}</a>${archiveControls()}<div class="metrics">${[['reports','待处理举报'],['stories','作品'],['comments','评论'],['users','用户']].map(([k,n])=>`<button data-do="adminTab" data-value="${k}">${n}<b>${totals[k]}</b></button>`).join('')}</div><div class="sheet"><div class="row adminbar">${tabs([['reports','举报'],['stories','作品'],['comments','评论'],['users','用户'],['audit','操作记录']],adminTab,'adminTab')}<form id="adminsearch"><input name="q" type="search" aria-label="后台搜索" placeholder="搜索" maxlength="70" value="${esc(adminSearch)}"><button aria-label="搜索">${icon('Search')}</button></form></div><div id="rows"></div><div id="adminpages"></div></div></div>`;renderArchive();await adminRows()}
async function adminRows(){const a=++activity;const d=await api('admin/'+adminTab+'?'+new URLSearchParams({q:adminSearch,page:step}));if(a!==activity||!$('#rows'))return;if(!d.items.length&&step){step--;return adminRows()}$('#rows').innerHTML=d.items.map(admRow).join('')||empty('暂无记录');$('#adminpages').innerHTML=(step?button('prev','上一页','ChevronLeft','soft'):'')+(d.more?button('next','下一页','ChevronRight','soft'):'')}
let previous='';async function paint(){
 painting++;
 try {return await paintRoute()} finally {painting--}
}
async function paintRoute(){mediaEditor?.destroy();mediaEditor=null;trafficPanel.stop();const seq=++version;activity++;main.classList.remove('no-stories');modal.close();const h=location.hash.slice(2).split('/');previous=route;route=h[0]||'';if(route!=='admin')releaseArchive();param=h[1]||'';if(route!==''){keyword='';category=''}current=null;header();document.title='67书院 · 汪嘉昱 & 任奕行';window.scrollTo(0,0);main.innerHTML='<div class="wait">轻轻翻页…</div>';try{if(route==='story')await read(seq);else if(route==='write')await write(seq);else if(route==='series')await serial.directory(param,seq);else if(['me','shelf'].includes(route))await account();else if(route==='admin'&&param==='traffic'&&user?.admin)await trafficPanel.start();else if(route==='admin')await admin(seq);else await home()}catch(e){if(seq===version)main.innerHTML=empty(e.message,'',button('home','回首页','','soft')+button('retry','重试','','soft'))}}
async function interact(el){let {do:act,kind,id,value,action}=el.dataset;switch(act){
 case 'home':keyword=category='';go('');break;case 'back':if(route==='story'&&current?.seriesId)go('series/'+current.seriesId);else if(previous==='shelf'||previous==='me')history.back();else go('');break;
 case 'admin':case 'me':case 'shelf':go(act);break;case 'retry':await paint();break;
 case 'start':{const result=await api('stories?sort=new');if(!result.items.length)throw Error('还没有作品');go((result.items[0].seriesId?'series/':'story/')+result.items[0].id);break}
 case 'random':go('story/'+(await api('random')).id);break;
 case 'scope':go(route+'/'+value);break;case 'category':category=value;$$('[data-do=category]').forEach(b=>{b.classList.toggle('sel',b===el);b.setAttribute('aria-pressed',String(b===el))});await load();break;
 case 'clear':keyword=category='';go('');break;case 'more':await load(false);break;case 'reload':await load();break;
 case 'book-new':serial.bookForm();break;
 case 'book-edit':serial.bookForm(id);break;
 case 'book-remove':serial.confirmRemove(id);break;
 case 'follow-book':if(user)await serial.toggleFollow(el);else{afterLogin=async()=>{await serial.toggleFollow(el);await paint()};auth()}break;
 case 'write':gate(()=>go('write'));break;case 'edit':go('write/'+current.id);break;case 'draft':await publish(true);break;
 case 'preview':{mediaEditor?.validate();const v=draftPayload();show(v.title||'预览',`<div class="prose">${renderBody(v,textBody,mediaEditor?.previewUrls())||'还没有正文'}</div>`,'wide');break}
 case 'login':case 'register':auth(act);break;case 'close':{let registered=!!$('.newid');modal.close();afterLogin=null;if(registered)await paint();break;}
 case 'continue':{modal.close();const fn=afterLogin;afterLogin=null;if(fn)await fn();else await paint();break}
 case 'portrait':{
   if(!user)return auth();
   const session=token;
   chooseAvatar({person:user,icon,save:payload=>api('avatar',payload),saved:person=>{
     if(!user||session!==token||user.id!==person.id)return;
     user.avatar=person.avatar;
     refreshPortraits(user);header();
     store.set('portrait-update',JSON.stringify({id:user.id,avatar:user.avatar}));
     const message=user.avatar?'头像已更新':'已恢复默认头像';
     if(modal.open){const status=$('.settings-portrait .link');if(status){status.textContent=message;setTimeout(()=>{if(status.isConnected)status.innerHTML=icon('Camera')+'更换头像'},1700)}}else notify(message);
   }});break;
 }
 case 'settings':settings();break;
 case 'logout':await api('logout',{});signOut();afterLogin=null;go('');notify('已退出登录');break;
 case 'mark':if(!user){afterLogin=async()=>{await paint();const target=$('[data-key="'+id+'"] [data-kind="'+kind+'"]');if(target&&target.getAttribute('aria-pressed')==='false')await interact(target)};auth();break}{const r=await api('mark',{id,kind,on:el.getAttribute('aria-pressed')!=='true'});if((scope==='save'&&kind==='save'&&!r.saved||scope==='like'&&kind==='like'&&!r.liked)&&route==='shelf'){await load();break}if(!el.isConnected)break;el.outerHTML=mark({id,...r},kind,route==='story');if(kind==='save')notify(r.saved?'已加入书架':'已取消收藏');break}
 case 'reply':gate(async()=>{if(!$('#replyto'))await paint();if(!$('#replyto'))return;reply=id;$('#replyto').innerHTML=button('cancelreply','回复 '+esc(el.dataset.name),'X','text');$('#comment textarea').focus()});break;
 case 'cancelreply':reply=null;$('#replyto').innerHTML='';break;case 'morecomments':await comments(false);break;
 case 'copy':try{await navigator.clipboard.writeText(location.href);notify('链接已复制')}catch{show('分享链接',`<input readonly value="${esc(location.href)}">`);modal.querySelector('input').select()}break;
 case 'dark':night=!night;store.set('dark',night?'1':'0');applyTheme();header();if($('.readtools [data-do=dark]'))$('.readtools [data-do=dark]').innerHTML=icon(night?'Sun':'Moon');break;
 case 'smaller':case 'larger':font=Math.min(28,Math.max(15,font+(act==='larger'?1:-1)));store.set('font',font);$('#size').textContent=font;$('.prose').style.fontSize=(font/16)+'rem';break;
 case 'deletecomment':ask('删除评论','删除后评论将不再显示。',async()=>{await api('uncomment',{id});$('#ncomments').textContent=+$('#ncomments').textContent-1;await comments()},'删除');break;
 case 'remove':ask('删除作品','作品将从书院和个人列表中移除。',async()=>{await api('remove',{id});store.set('draft-'+user.id+'-'+id,null);await load()},'删除');break;
 case 'report':gate(()=>ask('举报'+(kind==='story'?'作品':'评论'),'举报仅向站长展示。',async reason=>{await api('report',{kind,id,reason});notify('已提交，等待站长处理')},'提交举报',true));break;
 case 'download-pages':await exportPages();break;
 case 'stop-download':runningArchive?.abort();break;
 case 'adminTab':adminTab=value;adminSearch='';step=0;await paint();break;
 case 'locate':adminTab=kind==='story'?'stories':'comments';adminSearch=id;step=0;await paint();break;
 case 'inspect':{let s=(await api('admin/detail?id='+id)).item;show(s.title,`<div class="prose">${renderBody(s,textBody,new Map())}</div>`,'wide');inspectMedia(s,modal,token,textBody);break}
 case 'prev':case 'next':step+=act==='next'?1:-1;await adminRows();break;
 case 'change':ask(adminLabels[action],action==='suspend'?'对方会立即退出，恢复账号前无法再次登录。':'此操作将写入管理记录。',async note=>{await api('admin/change',{id,action,note:note||''});notify('已'+adminLabels[action]);if(action==='hide'&&route==='story')go('');else await paint()},'确认',['hide','silence','suspend'].includes(action));break;
 case 'searchpop':show('搜索作品','<form id="mobileSearch"><input maxlength="70" name="q" placeholder="输入标题、摘要或作者"><button class="primary full">搜索</button></form>');break;
 case 'updates':await updater.check(true);break;
 case 'about':show('关于67书院','<div class="about">'+community.map(p=>'<p>'+esc(p)+'</p>').join('')+'</div>');break;
 }}
async function submit(f){const d=Object.fromEntries(new FormData(f));switch(f.id){case 'search':case 'mobileSearch':keyword=d.q.trim();category='';modal.close();go('');break;case 'adminsearch':adminSearch=d.q.trim();step=0;await adminRows();break;
 case 'login':case 'register':{let fresh=f.id==='register';if(fresh&&d.password!==d.confirm)throw Error('两次密码不一致');
 const submitButton=f.querySelector('[type=submit],button.primary');
 const label=submitButton.textContent;
 submitButton.textContent=fresh?'正在注册…':'正在登录…';
 submitButton.disabled=true;
 let v;
 try{v=await api(f.id,fresh?{nickname:d.name,password:d.password}:d)}
 finally{submitButton.textContent=label;submitButton.disabled=false}
 accept(v);void counter.record();if(fresh){show('注册成功',`<p>你好，${esc(user.nickname)}。你的六位登录 ID 是</p><div class="newid">${user.id}</div><p class="muted">记下这个号码，也可以直接使用昵称登录。</p>${button('continue','进入书院','','primary full')}`)}else{modal.close();const fn=afterLogin;afterLogin=null;if(fn)await fn();else await paint();notify('登录成功')}break}
 case 'profile':user=(await api('profile',d)).user;modal.close();await paint();notify('昵称已更新');break;
 case 'password':if(d.next!==d.confirm)throw Error('两次密码不一致');accept(await api('password',{old:d.old,next:d.next}));modal.close();notify('密码已修改');break;
 case 'ask':{const act=pending;await act(d.reason);modal.close();break}
 case 'book-form':await serial.saveBook(f,d);break;
 case 'editor':await publish(false);break;
 case 'comment':{const id=current.id;await api('comment',{id,parent:reply,body:d.body});if(!f.isConnected)return;f.reset();reply=null;$('#replyto').innerHTML='';$('#ncomments').textContent=+$('#ncomments').textContent+1;await comments();notify('评论已发布');break}
 }}
async function busy(el,fn){if(el.dataset.busy)return;revision++;el.dataset.busy='1';if(el.tagName==='BUTTON')el.disabled=true;try{if($('#problem'))$('#problem').textContent='';await fn()}catch(e){error(e)}finally{revision++;delete el.dataset.busy;if(el.tagName==='BUTTON')el.disabled=false}}
// TV remotes and keyboard-only browsers: keep native form keys and dialog focus intact.
function moveFocus(event){
 if(document.querySelector('#avatar-dialog[open]'))return;
 if(event.defaultPrevented||event.ctrlKey||event.shiftKey||event.altKey||event.metaKey)return;
 if(!['ArrowUp','ArrowLeft','ArrowRight','ArrowDown'].includes(event.key))return;
 if(event.target.closest('input,textarea,select,[contenteditable]'))return;
 if(!matchMedia('(min-width: 1100px), (min-aspect-ratio: 2/1)').matches)return;
 const root=modal.open?modal:document;
 const targets=[...root.querySelectorAll('button:not(:disabled),a[href],select,summary,input:not([type=hidden]),textarea')].filter(el=>el.tabIndex>=0&&el.getClientRects().length);
 if(!targets.length)return;
 const current=document.activeElement;
 const xAxis=/Left|Right/.test(event.key), sign=/Right|Down/.test(event.key)?1:-1;
 const center=el=>{const r=el.getBoundingClientRect();return [(r.left+r.right)/2,(r.top+r.bottom)/2]};
 let next;
 if(!targets.includes(current))next=targets.find(el=>el.matches('[aria-current=page]'))||targets[0];
 else{
   const [x,y]=center(current);let best=Infinity;
   for(const el of targets){
    if(el===current)continue;
    const [a,b]=center(el),forward=sign*(xAxis?a-x:b-y),side=Math.abs(xAxis?b-y:a-x);
    if(forward<5||side>Math.max(forward*2,65))continue;
    const score=forward+side*2.5;
    if(score<best){next=el;best=score}
   }
 }
 if(next){event.preventDefault();next.focus({preventScroll:true});next.scrollIntoView({block:'nearest',inline:'nearest'})}
}
document.addEventListener('keydown',moveFocus);
document.addEventListener('click',e=>{const el=e.target.closest('[data-do]');if(!el||e.metaKey||e.ctrlKey)return;e.preventDefault();busy(el,()=>interact(el))});
document.addEventListener('submit',e=>{e.preventDefault();const f=e.target;busy(f,()=>submit(f))});
document.addEventListener('input',e=>{if(e.target.closest('#editor')&&e.target.name!=='seriesId')cacheDraft()});
document.addEventListener('change',e=>{
 if(e.target.name==='seriesId'){serial.selection(edited,true);cacheDraft()}
 if(e.target.name==='bookCover')$('.book-mini').src='images/'+e.target.value+'.webp';
 if(e.target.id==='sort'){sort=e.target.value;store.set('sort',sort);load()}if(e.target.name==='cover')$('#mini').src='images/'+e.target.value+'.webp'});
modal.addEventListener('cancel',()=>{afterLogin=null;if($('.newid'))paint()});
window.addEventListener('storage',e=>{
 if(e.key==='cx-portrait-update'&&user){
  try{const v=JSON.parse(e.newValue);if(v?.id===user.id&&(v.avatar===null||/^[0-9a-f]{32}$/.test(v.avatar))){user.avatar=v.avatar;refreshPortraits(user);header()}}catch{}
 }
 if(e.key==='cx-session'&&(e.newValue||'')!==token)location.reload()});
window.addEventListener('hashchange',paint);
async function boot(){header();if(token){try{const d=await api('me');if(d.user)user=d.user;else signOut()}catch(e){error(e)}}
 const counted=counter.record();
 // Limit delays when an owner opens a direct link to their own dashboard.
 if(user?.admin&&location.hash==='#/admin/traffic')await Promise.race([counted,new Promise(done=>setTimeout(done,1000))]);
 await paint();void updater.check();
}

// Preserve search filters, the number of open pages, the scroll position and all
// in-progress forms. Never navigate away from an editor in response to a push.
function liveBusy() {
  return writing || painting || searching || runningArchive || modal.open ||
    !!document.querySelector('#avatar-dialog[open], [data-busy], [data-sending]') ||
    document.activeElement?.matches('select, #search input, #adminsearch input') ||
    window.getSelection()?.isCollapsed===false;
}
async function visiblePages(path, fields, last, valid) {
  const items = [];
  for(let n=0; n<=last; n++) {
    const result = await api(path+'?'+new URLSearchParams({...fields,page:n}));
    if(!valid()) return null;
    items.push(...result.items);
    if(!result.more || n===last) return {...result,items,page:n};
  }
}
async function refreshVisible() {
  const seq=version, work=activity, generation=revision, ticket=token;
  const valid=()=>{
    const same=seq===version && work===activity && generation===revision && ticket===token && !liveBusy();
    if(!same && seq===version)refreshService?.queue(800);
    return same;
  };
  if(ticket){
    const next=(await api('me')).user;
    if(!valid())return;
    if(!next){
      if(route==='write')cacheDraft();
      signOut();header();
      if(route==='write')notify('登录已过期，正文已在本机保留，请重新登录');
      else await paint();
      return;
    }
    if(!user || next.nickname!==user.nickname || next.avatar!==user.avatar || next.admin!==user.admin){
      user=next;header();refreshPortraits(user);
      if(route==='me'||route==='admin'){await paint();return}
    }
  }
  if(route==='admin'&&param==='traffic')return trafficPanel.refresh();
  if(route==='write')return;
  if(route==='story' && current){
    try {
      const s=(await api('story?id='+encodeURIComponent(current.id))).item;
      if(!valid())return;
      const result=await visiblePages('comments',{id:s.id},commentPage,valid);
      if(!result || !valid())return;
      // The comment form is deliberately outside the replaced elements.
      if(JSON.stringify(s)!==JSON.stringify(current)){
        const sameMedia=JSON.stringify(s.media)===JSON.stringify(current.media);
        const keepBody=sameMedia&&s.body===current.body;
        current=s;
        document.title=s.title+' · 67书院';
        const article=$('.reader article.sheet');
        if(keepBody && s.media?.length){
          // Preserve the live video node (and playback position) during reactions and comments.
          const fragment=document.createElement('template');fragment.innerHTML=renderArticle(s);
          const updated=fragment.content.querySelector('article');
          const prose=article.querySelector('.prose');
          for(const node of [...article.children])if(node!==prose)node.remove();
          let after=false;
          for(const node of [...updated.children]){
            if(node.matches('.prose')){after=true;continue}
            if(after)article.append(node);else article.insertBefore(node,prose);
          }
        }else article.outerHTML=renderArticle(s);
      }
      $('#ncomments').textContent=s.comments;
      commentPage=result.page;
      renderComments($('#replies'),result,true);
    }catch(e){
      if(e.status===404 && valid()){
        const text=$('#comment textarea')?.value;
        current=null;
        main.innerHTML=empty('作品不存在或已下架','',button('home','回首页','','soft'));
        if(text){const copy=document.createElement('textarea');copy.readOnly=true;copy.value=text;copy.setAttribute('aria-label','未发送的评论');main.append(copy)}
      }else throw e;
    }
    return;
  }
  if(route==='series'){
    try {await serial.directory(param,seq,valid)}
    catch(e){if(e.status===404 && valid())await paint();else throw e}
  }else if(route==='me' && user && scope==='series')await serial.manager(seq,valid);
  else if(route==='admin' && user?.admin && $('#rows')){
    const totals=await api('admin/totals');
    if(!valid())return;
    for(const node of $$('.metrics [data-value]'))node.querySelector('b').textContent=totals[node.dataset.value];
    await adminRows();
  }else if($('#grid')){
    const result=await visiblePages('stories',{scope,sort,category,q:keyword},page,valid);
    if(!result || !valid())return;
    page=result.page;
    renderList($('#grid'),result,true);
  }else if(!$('.welcome') && !current)await paint();
}

if('serviceWorker' in navigator && location.protocol==='https:'){
  navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'}).catch(()=>{});
}
const standalone = window.navigator.standalone===true || matchMedia('(display-mode: standalone)').matches;
const counter=createCounter({request:requestJson,token:()=>token,standalone});
const trafficPanel=createTrafficView({api,esc,icon,go,main,allowed:()=>!!user?.admin&&route==='admin'&&param==='traffic'});
const updater=updates({client:detectClient(navigator.userAgent,standalone),modal,show,esc,notify});
if(updater.control)document.querySelector('footer').insertAdjacentHTML('beforeend',updater.control);
installExports(()=>lastArchive,notify);
refreshService=observeLibrary({addresses:liveAddresses,refresh:refreshVisible,busy:liveBusy});
boot();
