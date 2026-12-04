/* Eventys — réveil quotidien de la base Supabase.
   L'offre gratuite met la base en pause après une semaine sans activité : l'app
   et le lien client tombent alors en panne. Vercel appelle cette adresse une
   fois par jour (voir "crons" dans vercel.json) : une lecture légère suffit. */
const SB_URL = 'https://qtktxkolgxytroblylae.supabase.co';
const SB_KEY = 'sb_publishable_Wf4Qc4XkVxI9-5fnFoRoVg_1Yir0Jlt';

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  try {
    const r = await fetch(`${SB_URL}/rest/v1/rpc/tarifs_publics`, {
      method: 'POST',
      headers: { apikey: SB_KEY, Authorization: `Bearer ${SB_KEY}`, 'Content-Type': 'application/json' },
      body: '{}'
    });
    res.statusCode = r.ok ? 200 : 502;
    return res.end(r.ok ? 'ok' : 'base indisponible');
  } catch (e) {
    res.statusCode = 500;
    return res.end('erreur');
  }
};
