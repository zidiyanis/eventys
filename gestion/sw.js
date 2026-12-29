/* Eventys Gestion : cache des fichiers de l'app pour un démarrage instantané.
   Les données (Supabase) ne passent jamais par ce cache. */
const V = 'gestion-v4';
const FIXES = ['/gestion/supabase.js', '/gestion/icone-192.png', '/gestion/icone-180.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(V).then(c => c.addAll(FIXES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

// Affiche tout de suite la copie gardée, et la met à jour en arrière-plan.
function rapide(req) {
  return caches.open(V).then(c => c.match(req, { ignoreSearch: true }).then(vieux => {
    const frais = fetch(req).then(r => { if (r && (r.ok || r.type === 'opaque')) c.put(req, r.clone()); return r; });
    if (vieux) { frais.catch(() => {}); return vieux; }
    return frais;
  }));
}

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const u = new URL(req.url);
  const local = u.origin === location.origin && (u.pathname === '/gestion' || u.pathname.startsWith('/gestion/'));
  const police = u.hostname === 'fonts.googleapis.com' || u.hostname === 'fonts.gstatic.com';
  if (!local && !police) return;
  if (u.pathname === '/gestion/sw.js') return;
  e.respondWith(rapide(req));
});

// Notifications (envoyées par la fonction Supabase « notif »)
self.addEventListener('push', e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (x) { d = { texte: e.data && e.data.text() }; }
  e.waitUntil(self.registration.showNotification(d.titre || 'Eventys', {
    body: d.texte || '', tag: d.tag || undefined, icon: '/gestion/icone-192.png', badge: '/gestion/icone-192.png', data: { url: d.url || '/gestion' }
  }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const tag = e.notification.tag || '';
  const ecran = tag.startsWith('demande-') ? 'valider' : tag === 'veille' ? 'demain' : '';
  const url = ((e.notification.data && e.notification.data.url) || '/gestion') + (ecran ? '#' + ecran : '');
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(l => {
    for (const c of l) if (c.url.includes('/gestion') && 'focus' in c) { if (ecran) c.postMessage({ ouvrir: ecran }); return c.focus(); }
    return self.clients.openWindow(url);
  }));
});
