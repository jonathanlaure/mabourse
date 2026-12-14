// Cloudflare Pages Function: /api/chart?symbol=SAN.PA&interval=30m&range=5d
export async function onRequestGet(context: { request: Request }): Promise<Response> {
  const url = new URL(context.request.url);
  const symbol = url.searchParams.get('symbol');
  const interval = url.searchParams.get('interval') || '30m';
  const range = url.searchParams.get('range') || '5d';

  if (!symbol || !/^[A-Z0-9.\-^]{1,16}$/i.test(symbol)) {
    return new Response(JSON.stringify({ error: 'Invalid symbol' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const allowedIntervals = new Set(['30m', '60m', '1d']);
  const allowedRanges = new Set(['5d', '1mo', '6mo']);
  const safeInterval = allowedIntervals.has(interval) ? interval : '30m';
  const safeRange = allowedRanges.has(range) ? range : '5d';

  const targetUrl = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(
    symbol
  )}?interval=${safeInterval}&range=${safeRange}`;

  try {
    const upstream = await fetch(targetUrl, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; MaBourse/1.0)',
        Accept: 'application/json',
      },
    });

    const body = await upstream.text();
    return new Response(body, {
      status: upstream.status,
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'public, max-age=60',
      },
    });
  } catch {
    return new Response(JSON.stringify({ error: 'Upstream unavailable' }), {
      status: 502,
      headers: { 'Content-Type': 'application/json' },
    });
  }
}
