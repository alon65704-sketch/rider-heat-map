const CACHE="riderheat-shell-v1";
const SHELL=["/","/style.css","/app.js","/filter.svg","/chevron.svg","/locate.svg","/mark.svg","/pin.svg","/roads.svg","/icon192.png","/icon512.png","/manifest.webmanifest"];
self.addEventListener("install",event=>event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(SHELL)).then(()=>self.skipWaiting())));
self.addEventListener("activate",event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(key=>key.startsWith("riderheat-shell-")&&key!==CACHE).map(key=>caches.delete(key)))).then(()=>self.clients.claim())));
self.addEventListener("fetch",event=>{
  const url=new URL(event.request.url);
  if(event.request.method!=="GET"||url.origin!==self.location.origin||url.pathname.startsWith("/api/"))return;
  const key=event.request.mode==="navigate"?"/":url.pathname;
  if(SHELL.includes(key))event.respondWith(caches.open(CACHE).then(async cache=>(await cache.match(key))||fetch(event.request)));
});
