// Never cache HTML from an API, a session, a manuscript, a user's avatar or a download.
const cacheName = '67-static-v1';
const assets = ['/', '/index.html','/manifest.webmanifest','/app.js','/media.js','/media-format.js','/media.css','/traffic.js','/traffic.css','/updates.js','/exports-native.js','/config.js','/live.js',
  '/portrait.js','/series.js','/shared.js','/style.css','/icons.js','/archive.js','/archive-pages.js','/archive-zip.js'];
self.addEventListener('install', event=>event.waitUntil(self.skipWaiting()));
self.addEventListener('activate', event=>event.waitUntil((async()=>{
  const keys=await caches.keys();
  await Promise.all(keys.filter(k=>k.startsWith('67-static-')&&k!==cacheName).map(k=>caches.delete(k)));
  await self.clients.claim();
})()));
self.addEventListener('fetch', event=>{
  const req=event.request, url=new URL(req.url);
  if(req.method!=='GET' || url.origin!==location.origin || req.headers.has('authorization'))return;
  if(!assets.includes(url.pathname) && !/^\/(images|app-icons)\/[a-z0-9]+\.(webp|png)$/.test(url.pathname))return;
  event.respondWith((async()=>{
    try{
      const response=await fetch(req);
      if(response.ok && !response.redirected){
        const copy=response.clone();
        event.waitUntil(caches.open(cacheName).then(c=>c.put(req,copy)).catch(()=>{}));
      }
      return response;
    }catch{
      const cached=await caches.match(req,{cacheName});
      if(cached)return cached;
      if(req.mode==='navigate')return new Response('<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>67书院</title><main style="text-align:center;margin-top:26vh;color:#126856;font:18px system-ui"><h1>67书院</h1><p>请连接网络，再回来读书。</p><a href="/">重新连接</a></main>',{headers:{'Content-Type':'text/html;charset=utf-8'}});
      return Response.error();
    }
  })());
});
