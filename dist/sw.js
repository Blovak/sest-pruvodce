const CACHE='sest-v3-manual-audio';
const FILES=['./','./index.html','./style.css','./app.js','./config.js','./manifest.webmanifest','./icon.svg','./icon-192.png','./icon-512.png',...Array.from({length:5},(_,i)=>`./audio/zastaveni-${i+1}.wav`)];
self.addEventListener('install',event=>event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(FILES)).then(()=>self.skipWaiting())));
self.addEventListener('activate',event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',event=>{if(event.request.method==='GET'&&new URL(event.request.url).origin===self.location.origin)event.respondWith(caches.match(event.request).then(cached=>cached||fetch(event.request)));});
