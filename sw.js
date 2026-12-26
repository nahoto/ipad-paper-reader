const cacheName="paper-reader-ipad-1";
self.oninstall=e=>e.waitUntil(caches.open(cacheName).then(c=>c.addAll(["./","./reader.js","./manifest.webmanifest"])));
self.onfetch=e=>e.respondWith(caches.open(cacheName).then(async c=>{
  const url=new URL(e.request.url);
  if(url.pathname===new URL("index.html",self.registration.scope).pathname)
    return (await c.match(self.registration.scope))||Response.error();
  return (await c.match(e.request,{ignoreSearch:true}))||Response.error();
}));
