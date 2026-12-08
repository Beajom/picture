'use strict';
const CACHE_NAME='privatevault-shell-v11';
const ASSETS=['./','./index.html','./sync-core.js','./sync-transport.js','./style.css?v=11','./app.js?v=11','./install-v3.js','./manifest.webmanifest','./icon.svg','./icon-192.png','./icon-512.png'];
self.addEventListener('install',event=>event.waitUntil(caches.open(CACHE_NAME).then(cache=>cache.addAll(ASSETS)).then(()=>self.skipWaiting())));
self.addEventListener('activate',event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(key=>key.startsWith('privatevault-shell-')&&key!==CACHE_NAME).map(key=>caches.delete(key)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',event=>{
 if(event.request.method!=='GET')return;
 const url=new URL(event.request.url);
 if(!url.href.startsWith(self.registration.scope))return;
 const allowed=ASSETS.map(path=>new URL(path,self.registration.scope).href);
 const isNav=event.request.mode==='navigate';
 if(!isNav&&!allowed.includes(url.href))return;
 event.respondWith(fetch(event.request).then(response=>{
  if(response.ok){const copy=response.clone();event.waitUntil(caches.open(CACHE_NAME).then(cache=>cache.put(event.request,copy)));}
  return response;
 }).catch(async()=>{const cached=await caches.match(event.request,{cacheName:CACHE_NAME});return cached||(isNav?await caches.match(new URL('./index.html',self.registration.scope).href,{cacheName:CACHE_NAME}):Response.error())||Response.error();}));
});