// Vercel Serverless Function — consulta pública de anúncios do Mercado Livre.
// Opcional: configure ML_ACCESS_TOKEN nas Environment Variables da Vercel.
export default async function handler(req, res) {
  res.setHeader('Cache-Control', 's-maxage=60, stale-while-revalidate=300');
  res.setHeader('Access-Control-Allow-Origin', '*');
  if (req.method !== 'GET') return res.status(405).json({ error: 'Método não permitido.' });

  const q = String(req.query.q || '').trim().slice(0, 120);
  const category = String(req.query.category || '').trim().toUpperCase();
  const offset = Math.max(0, Math.min(950, Number.parseInt(req.query.offset || '0', 10) || 0));
  const limit = Math.max(1, Math.min(50, Number.parseInt(req.query.limit || '50', 10) || 50));
  if (!q && !/^MLB\d{4,}$/.test(category)) {
    return res.status(400).json({ error: 'Informe um termo de busca ou uma categoria MLB válida.' });
  }

  const url = new URL('https://api.mercadolibre.com/sites/MLB/search');
  if (q) url.searchParams.set('q', q);
  if (category) url.searchParams.set('category', category);
  url.searchParams.set('limit', String(limit));
  url.searchParams.set('offset', String(offset));

  try {
    const headers = { Accept: 'application/json' };
    if (process.env.ML_ACCESS_TOKEN) headers.Authorization = `Bearer ${process.env.ML_ACCESS_TOKEN}`;
    const upstream = await fetch(url, { headers, signal: AbortSignal.timeout(15000) });
    const body = await upstream.json().catch(() => ({}));
    if (!upstream.ok) {
      const status = upstream.status === 401 || upstream.status === 403 ? 502 : upstream.status;
      return res.status(status).json({ error: upstream.status === 401 || upstream.status === 403
        ? 'O Mercado Livre recusou a consulta. Confira se a integração/token tem permissão e configure ML_ACCESS_TOKEN na Vercel quando exigido.'
        : (body.message || body.error || `Mercado Livre respondeu ${upstream.status}.`) });
    }
    const results = (body.results || []).map(item => ({
      id: item.id,
      title: item.title,
      price: item.price,
      original_price: item.original_price,
      currency_id: item.currency_id,
      thumbnail: String(item.thumbnail || '').replace(/^http:\/\//, 'https://'),
      permalink: item.permalink,
      category_id: item.category_id,
      condition: item.condition,
      shipping: item.shipping ? { free_shipping: !!item.shipping.free_shipping } : undefined
    }));
    return res.status(200).json({ results, paging: body.paging || { offset, limit, total: results.length } });
  } catch (error) {
    return res.status(502).json({ error: 'Não foi possível conectar à API do Mercado Livre. Tente novamente.' });
  }
}
