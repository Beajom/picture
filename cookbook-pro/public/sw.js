// A release's static shell stays coherent until the user activates the next worker.
const NAME='cookbook-v1-stable16';const ASSETS=['/','/index.html','/style.css','/app.mjs','/cloud.mjs','/core.mjs','/recipes.mjs','/meal-planner.mjs','/extra-recipes.mjs','/cover-catalog.mjs','/update.mjs','/manifest.webmanifest','/icon.svg','/icon-192.png','/icon-512.png'];
self.addEventListener('install',e=>e.waitUntil(caches.open(NAME).then(c=>c.addAll(ASSETS.map(u=>new Request(u,{cache:'reload'}))))));
self.addEventListener('message',e=>{if(e.data?.type==='ACTIVATE_UPDATE')self.skipWaiting()});
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('cookbook-v1-')&&x!==NAME).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==location.origin)return;if(e.request.mode==='navigate'){e.respondWith(caches.open(NAME).then(c=>c.match('/')).then(r=>r||fetch(e.request)));return}if(!ASSETS.includes(u.pathname))return;e.respondWith(caches.open(NAME).then(c=>c.match(u.pathname)).then(r=>r||fetch(e.request)))});
