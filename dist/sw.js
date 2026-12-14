const CACHE='sest-v11-sixth-recording';
const FILES=['./','./index.html','./style.css','./app.js','./shared.js','./config.js','./manifest.webmanifest','./icon.svg','./icon-192.png','./icon-512.png',
  './audio/zvoneni_1.mp3',
  './audio/Andel_uvod_hledani_Jeziska.mp3',
  './audio/Andel_ukol_01_vanocni_koleda_alternativa.mp3',
  './audio/Andel_ukol_02_basnicka_alternativa.mp3',
  './audio/Andel_ukol_03_deset_vanocnich_veci_alternativa.mp3',
  './audio/Andel_ukol_04_predvadeni_alternativa.mp3',
  './audio/Andel_ukol_05_zivy_betlem_alternativa.mp3',
  './audio/Andel_zaver_podekovani_a_cesta_za_Jeziskem.mp3'];
self.addEventListener('install',event=>event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(FILES)).then(()=>self.skipWaiting())));
self.addEventListener('activate',event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',event=>{if(event.request.method==='GET'&&new URL(event.request.url).origin===self.location.origin&&!new URL(event.request.url).pathname.startsWith('/api/')&&!['/admin','/admin.html','/admin.js'].includes(new URL(event.request.url).pathname))event.respondWith(caches.match(event.request).then(cached=>cached||fetch(event.request)));});
