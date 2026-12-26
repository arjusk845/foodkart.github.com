const C='foodkart-v10',F=['index.html','admin.html','super-admin.html','super-admin.css','super-admin.js','partner.html','partner.css','partner.js','restaurant.html','restaurant.js','style.css','data.js','app.js','admin.js','manifest.json','icon-192.png','icon-512.png'];
self.addEventListener('install',e=>e.waitUntil(caches.open(C).then(c=>c.addAll(F))));
self.addEventListener('fetch',e=>{if(e.request.url.includes('/api/'))return;
 e.respondWith(fetch(e.request).catch(()=>caches.match(e.request)))});
