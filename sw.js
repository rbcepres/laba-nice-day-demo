const CACHE='lnd-demo-v16.5.13-auth-deferred-2';
const ASSETS=['./','./index.html','./manifest.webmanifest','./icon-192.png','./icon-512.png','./icon-maskable-512.png','./logo-horizontal.png','./logo-mascot.png','./v24.css','./v24.js','./v25.css','./v25.js','./v26.css','./v26.js','./v27.js','./inventory-engine.js','./inventory-redesign.js','./credential-verifier.js','./local-auth.js','./legacy-auth.js','./release-config.js','./consumable-pricing-core.js','./consumable-pricing.js'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(ASSETS)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('lnd-demo-v16.5.13-auth-deferred-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET')return;
  if(new URL(e.request.url).origin!==self.location.origin)return;
  const isNavigation=e.request.mode==='navigate'||e.request.destination==='document';
  if(isNavigation){
    e.respondWith(fetch(e.request).then(resp=>{
      if(resp&&resp.ok){const copy=resp.clone();caches.open(CACHE).then(c=>c.put('./index.html',copy));}
      return resp;
    }).catch(()=>caches.open(CACHE).then(c=>c.match('./index.html'))));
    return;
  }
  // Search only this release cache. Same-origin transitions must never use an
  // older application's cached script when both versions share a URL.
  e.respondWith(caches.open(CACHE).then(cache=>cache.match(e.request).then(r=>r||fetch(e.request).then(resp=>{
    const copy=resp.clone();cache.put(e.request,copy);return resp;
  }))));
});
