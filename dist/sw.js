const CACHE='sest-v5-andel-mp3';
const FILES=['./','./index.html','./style.css','./app.js','./config.js','./manifest.webmanifest','./icon.svg','./icon-192.png','./icon-512.png',
  './audio/Andel_ukol_01_vanocni_koleda_alternativa.mp3',
  './audio/Andel_ukol_02_basnicka_alternativa.mp3',
  './audio/Andel_ukol_03_deset_vanocnich_veci_alternativa.mp3',
  './audio/Andel_ukol_04_predvadeni_alternativa.mp3',
  './audio/Andel_ukol_05_zivy_betlem_alternativa.mp3'];
self.addEventListener('install',event=>event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(FILES)).then(()=>self.skipWaiting())));
self.addEventListener('activate',event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',event=>{if(event.request.method==='GET'&&new URL(event.request.url).origin===self.location.origin)event.respondWith(caches.match(event.request).then(cached=>cached||fetch(event.request)));});
