// Keeps the app, every job and the offline chart on the phone. Never keeps Esri, AHO or street map tiles: their terms do not allow it (LICENCES.md).
const V="boatchart-ce6b5c7956", FILES=["addr.json", "app.css", "app.js", "base.json", "icon-180.png", "icon-192.png", "icon-512.png", "index.html", "jobs/bundall-runaway.json", "jobs/capri-coomera.json", "jobs/index.json", "jobs/latest.json", "lib/leaflet-rotate-src.js", "lib/leaflet.min.css", "lib/leaflet.min.js", "manifest.webmanifest"];
self.addEventListener("install",e=>e.waitUntil(caches.open(V).then(c=>c.addAll(FILES.map(f=>new Request(f,{cache:"reload"})))).then(()=>self.skipWaiting())));
self.addEventListener("activate",e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith("boatchart-")&&x!==V).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener("fetch",e=>{ const u=new URL(e.request.url); if(e.request.method!=="GET"||u.origin!==location.origin) return;
  const big=/\/(base\.json|addr\.json|lib\/|icon)/.test(u.pathname), key=u.pathname.endsWith("/")?u.pathname+"index.html":u.pathname;
  const kept=()=>caches.open(V).then(c=>c.match(key));
  if(big){ e.respondWith(kept().then(r=>r||fetch(e.request))); return; }
  // page and jobs: newest when there is signal, the kept copy after 3 seconds or with none
  e.respondWith((async()=>{ const net=fetch(e.request).then(async r=>{ if(r.ok){ const c=await caches.open(V); await c.put(key,r.clone()); } return r; });
    const slow=new Promise(r=>setTimeout(r,3000)).then(kept);
    try{ return (await Promise.race([net,slow.then(r=>r||net)])); }catch(x){ return (await kept())||Response.error(); } })()); });
