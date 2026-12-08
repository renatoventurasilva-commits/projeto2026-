// Vercel Serverless Function — lista oficial de categorias do site brasileiro.
export default async function handler(req, res) {
  res.setHeader('Cache-Control', 's-maxage=3600, stale-while-revalidate=86400');
  res.setHeader('Access-Control-Allow-Origin', '*');
  if (req.method !== 'GET') return res.status(405).json({ error: 'Método não permitido.' });
  try {
    const headers = { Accept: 'application/json' };
    if (process.env.ML_ACCESS_TOKEN) headers.Authorization = `Bearer ${process.env.ML_ACCESS_TOKEN}`;
    const upstream = await fetch('https://api.mercadolibre.com/sites/MLB/categories', { headers, signal: AbortSignal.timeout(15000) });
    const body = await upstream.json().catch(() => []);
    if (!upstream.ok) return res.status(502).json({ error: 'Não foi possível carregar as categorias oficiais.' });
    return res.status(200).json({ categories: Array.isArray(body) ? body.map(c => ({ id: c.id, name: c.name })) : [] });
  } catch (error) {
    return res.status(502).json({ error: 'Falha ao conectar às categorias do Mercado Livre.' });
  }
}
