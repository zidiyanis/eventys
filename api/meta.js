/* Eventys — webhook Meta (messages Instagram + Messenger).
   GET  : vérification de l'abonnement par Meta (hub.challenge).
   POST : Meta envoie chaque message ici. On transmet le corps BRUT et la
          signature à la base : c'est elle qui vérifie la signature (clé secrète
          stockée côté Supabase, jamais ici), range le message et prévient Discord.
   Aucun secret dans ce fichier. */
const SB_URL = 'https://qtktxkolgxytroblylae.supabase.co';
const SB_KEY = 'sb_publishable_Wf4Qc4XkVxI9-5fnFoRoVg_1Yir0Jlt';

const rpc = (fn, args) => fetch(`${SB_URL}/rest/v1/rpc/${fn}`, {
  method: 'POST',
  headers: { apikey: SB_KEY, Authorization: `Bearer ${SB_KEY}`, 'Content-Type': 'application/json' },
  body: JSON.stringify(args)
});

function corpsBrut(req) {
  return new Promise((ok, ko) => {
    const parts = [];
    req.on('data', c => parts.push(c));
    req.on('end', () => ok(Buffer.concat(parts).toString('utf8')));
    req.on('error', ko);
  });
}

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  try {
    if (req.method === 'GET') {
      const u = new URL(req.url, 'https://x');
      const mode = u.searchParams.get('hub.mode');
      const jeton = u.searchParams.get('hub.verify_token');
      const defi = u.searchParams.get('hub.challenge') || '';
      if (mode === 'subscribe' && jeton) {
        const r = await rpc('meta_verif', { jeton });
        if (r.ok && (await r.json()) === true) { res.statusCode = 200; return res.end(defi); }
      }
      res.statusCode = 403; return res.end('refuse');
    }
    if (req.method === 'POST') {
      const corps = await corpsBrut(req);
      const r = await rpc('meta_webhook', { corps, signature: req.headers['x-hub-signature-256'] || null });
      res.statusCode = r.ok ? 200 : (r.status === 403 ? 403 : 500);
      return res.end(r.ok ? 'ok' : 'refuse');
    }
    res.statusCode = 405; return res.end();
  } catch (e) {
    res.statusCode = 500; return res.end('erreur');
  }
};
