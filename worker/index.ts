interface Env {
  ASSETS: {
    fetch(request: Request): Promise<Response>;
  };
}

const YAHOO_HEADERS = {
  'User-Agent': 'Mozilla/5.0 (compatible; MaBourse/1.0)',
  Accept: 'application/json',
};

async function fetchYahooQuote(symbol: string) {
  const targetUrl = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(
    symbol
  )}?interval=1d&range=5d`;
  try {
    const res = await fetch(targetUrl, { headers: YAHOO_HEADERS });
    if (!res.ok) return null;
    const json = (await res.json()) as {
      chart?: {
        result?: Array<{
          meta?: { regularMarketPrice?: number; chartPreviousClose?: number };
          indicators?: { quote?: Array<{ close?: Array<number | null> }> };
        }>;
      };
    };
    const r = json?.chart?.result?.[0];
    if (!r) return null;
    const closes = (r.indicators?.quote?.[0]?.close ?? []).filter(
      (v): v is number => typeof v === 'number'
    );
    const price = r.meta?.regularMarketPrice ?? closes[closes.length - 1];
    const prevClose =
      closes.length >= 2
        ? closes[closes.length - 2]
        : r.meta?.chartPreviousClose ?? price;
    if (typeof price !== 'number' || typeof prevClose !== 'number' || prevClose === 0) {
      return null;
    }
    const changePercent = ((price - prevClose) / prevClose) * 100;
    return { price, changePercent };
  } catch {
    return null;
  }
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname === '/api/chart') {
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
        const upstream = await fetch(targetUrl, { headers: YAHOO_HEADERS });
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

    if (url.pathname === '/api/quotes') {
      const raw = url.searchParams.get('symbols') || '';
      const symbols = raw
        .split(',')
        .map((s) => s.trim())
        .filter((s) => /^[A-Z0-9.\-^]{1,16}$/i.test(s))
        .slice(0, 20);

      if (symbols.length === 0) {
        return new Response(JSON.stringify({ quotes: {} }), {
          headers: { 'Content-Type': 'application/json' },
        });
      }

      const entries = await Promise.all(
        symbols.map(async (sym) => [sym, await fetchYahooQuote(sym)] as const)
      );
      const quotes: Record<string, { price: number; changePercent: number }> = {};
      for (const [sym, data] of entries) {
        if (data) quotes[sym] = data;
      }

      return new Response(JSON.stringify({ quotes }), {
        headers: {
          'Content-Type': 'application/json; charset=utf-8',
          'Cache-Control': 'public, max-age=120',
        },
      });
    }

    return env.ASSETS.fetch(request);
  },
};
