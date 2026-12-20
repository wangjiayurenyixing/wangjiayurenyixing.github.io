// The two entry points share one Worker and database. Standalone deployments stay same-origin.
const pages = 'https://shuyuan67.pages.dev';
const worker = 'https://qingye-jyxy.wangqiwei366.workers.dev';
const hosted = location.origin === 'https://wangjiayurenyixing.github.io';
const targets = hosted ? [pages,worker] : [''];
export let endpoint = targets[0];
export const directEntry = location.origin === pages ? 'https://wangjiayurenyixing.github.io/#/me' : pages+'/#/me';
let healthyUntil=0, checking;

function unreachable(write, path){
  let text = navigator.onLine === false ? '设备当前处于离线状态，请恢复网络后重试。' : '暂时连不上书院，请切换网络或打开另一入口。';
  if(write) text = path==='register' ? '没有收到注册结果。请先用刚才的昵称和密码登录，避免重复注册。' : '没有收到操作结果，请先刷新确认。';
  return Object.assign(new Error(text), {connection:true});
}

async function fetchJson(base,path,options,ms,signal){
  const controller=new AbortController();
  const stop=()=>controller.abort();
  if(signal?.aborted)stop();
  signal?.addEventListener('abort',stop,{once:true});
  const timer=setTimeout(stop,ms);
  try{
    const res=await fetch(base+'/api/'+path,{...options,redirect:'error',cache:'no-store',credentials:'omit',signal:controller.signal});
    if(res.status>=500)throw Error('Service unavailable');
    const json=await res.json();
    if(!json || typeof json!=='object')throw Error('Invalid response');
    return {res,json};
  }finally{
    clearTimeout(timer);signal?.removeEventListener('abort',stop);
  }
}

// Only the health checks race. They contain neither a login token nor form fields.
// The JSON header exercises the same CORS preflight as the register form.
export function readyRoute(){
  if(!hosted || Date.now()<healthyUntil)return Promise.resolve(endpoint);
  if(checking)return checking;
  checking=new Promise((resolve,reject)=>{
    let remaining=targets.length;
    for(const base of targets){
      fetchJson(base,'health',{headers:{'Content-Type':'application/json'}},10000)
       .then(({res,json})=>{if(!res.ok||json.ok!==true)throw Error();resolve(base)})
       .catch(()=>{if(--remaining===0)reject(unreachable(false))});
    }
  }).then(base=>{endpoint=base;healthyUntil=Date.now()+90000;return base})
    .finally(()=>{checking=undefined});
  return checking;
}

export async function requestJson(path,body,token,signal){
  const headers={};
  if(token)headers.Authorization='Bearer '+token;
  if(body)headers['Content-Type']='application/json';
  const opts={method:body?'POST':'GET',headers,body:body?JSON.stringify(body):undefined};
  const first=await readyRoute();
  const candidates=body?[first]:[first,...targets.filter(x=>x!==first)];
  for(const base of candidates){
    try{
      const result=await fetchJson(base,path,opts,body?18000:11000,signal);
      endpoint=base; healthyUntil=Date.now()+90000;
      return result;
    }catch(e){
      if(signal?.aborted)throw e;
      // Never replay a write: the server may have accepted it before the response was lost.
      if(targets.length>1){endpoint=targets.find(x=>x!==base);healthyUntil=body?Date.now()+15000:0}
    }
  }
  throw unreachable(!!body,path);
}

export function liveAddresses() {
  return hosted ? [endpoint, ...targets.filter(base => base !== endpoint)] : [location.origin];
}
