interface KVNamespaceLike {
  get(key: string): Promise<string | null>;
  put(key: string, value: string, options?: { expirationTtl?: number }): Promise<void>;
}

interface Env {
  ASSETS: {
    fetch(request: Request): Promise<Response>;
  };
  ALERTS_KV?: KVNamespaceLike;
  TELEGRAM_BOT_TOKEN?: string;
  TELEGRAM_CHAT_ID?: string;
}

export interface AlertConfig {
  enabled: boolean;
  thresholdPercent: number; // e.g. -5 means trigger when delta <= -5%
  window: '1h' | '24h';
  cooldownHours: number;
  symbols: string[];
}

const DEFAULT_ALERT_CONFIG: AlertConfig = {
  enabled: true,
  thresholdPercent: -5,
  window: '24h',
  cooldownHours: 4,
  symbols: ['SAN.PA', 'MC.PA', 'TTE.PA', 'AIR.PA', 'AAPL', 'NVDA'],
};

const CONFIG_KV_KEY = 'alert_config_v1';

const YAHOO_HEADERS = {
  'User-Agent': 'Mozilla/5.0 (compatible; MaBourse/1.0)',
  Accept: 'application/json',
};

async function loadAlertConfig(env: Env): Promise<AlertConfig> {
  if (!env.ALERTS_KV) return DEFAULT_ALERT_CONFIG;
  try {
    const raw = await env.ALERTS_KV.get(CONFIG_KV_KEY);
    if (!raw) return DEFAULT_ALERT_CONFIG;
    const parsed = JSON.parse(raw) as Partial<AlertConfig>;
    return {
      enabled: typeof parsed.enabled === 'boolean' ? parsed.enabled : DEFAULT_ALERT_CONFIG.enabled,
      thresholdPercent:
        typeof parsed.thresholdPercent === 'number'
          ? parsed.thresholdPercent
          : DEFAULT_ALERT_CONFIG.thresholdPercent,
      window: parsed.window === '1h' || parsed.window === '24h' ? parsed.window : '24h',
      cooldownHours:
        typeof parsed.cooldownHours === 'number' && parsed.cooldownHours >= 1
          ? parsed.cooldownHours
          : 4,
      symbols:
        Array.isArray(parsed.symbols) && parsed.symbols.length > 0
          ? parsed.symbols.filter((s) => /^[A-Z0-9.\-^]{1,16}$/i.test(s)).slice(0, 20)
          : DEFAULT_ALERT_CONFIG.symbols,
    };
  } catch {
    return DEFAULT_ALERT_CONFIG;
  }
}

async function sendTelegramMessage(env: Env, text: string): Promise<{ ok: boolean; error?: string }> {
  if (!env.TELEGRAM_BOT_TOKEN || !env.TELEGRAM_CHAT_ID) {
    return { ok: false, error: 'TELEGRAM_BOT_TOKEN ou TELEGRAM_CHAT_ID manquant dans Cloudflare' };
  }

  try {
    const res = await fetch(
      `https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendMessage`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: env.TELEGRAM_CHAT_ID,
          text,
          parse_mode: 'HTML',
          disable_web_page_preview: true,
        }),
      }
    );
    if (!res.ok) {
      const errText = await res.text();
      return { ok: false, error: `Telegram HTTP ${res.status}: ${errText}` };
    }
    return { ok: true };
  } catch (err) {
    return { ok: false, error: String(err) };
  }
}

async function computeWindowDelta(
  symbol: string,
  window: '1h' | '24h'
): Promise<{ price: number; refPrice: number; deltaPercent: number } | null> {
  const targetUrl = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(
    symbol
  )}?interval=15m&range=5d`;

  try {
    const res = await fetch(targetUrl, { headers: YAHOO_HEADERS });
    if (!res.ok) return null;
    const json = (await res.json()) as {
      chart?: {
        result?: Array<{
          timestamp?: number[];
          meta?: { regularMarketPrice?: number };
          indicators?: { quote?: Array<{ close?: Array<number | null> }> };
        }>;
      };
    };
    const r = json?.chart?.result?.[0];
    if (!r?.timestamp || !r.indicators?.quote?.[0]?.close) return null;

    const points: Array<{ t: number; c: number }> = [];
    const closes = r.indicators.quote[0].close;
    for (let i = 0; i < r.timestamp.length; i++) {
      const c = closes[i];
      if (typeof c === 'number') {
        points.push({ t: r.timestamp[i], c });
      }
    }
    if (points.length < 2) return null;

    const lastPoint = points[points.length - 1];
    const currentPrice = r.meta?.regularMarketPrice ?? lastPoint.c;
    const lookbackSec = window === '1h' ? 3600 : 86400;
    const targetTime = lastPoint.t - lookbackSec;

    // Find the closest candle at or before targetTime
    let refPoint = points[0];
    for (let i = points.length - 2; i >= 0; i--) {
      if (points[i].t <= targetTime) {
        refPoint = points[i];
        break;
      }
    }

    if (refPoint.c === 0) return null;
    const deltaPercent = ((currentPrice - refPoint.c) / refPoint.c) * 100;
    return { price: currentPrice, refPrice: refPoint.c, deltaPercent };
  } catch {
    return null;
  }
}

async function runAlertCheck(env: Env, dryRun = false) {
  const config = await loadAlertConfig(env);
  if (!config.enabled && !dryRun) {
    return { checked: 0, triggered: [] as Array<{ symbol: string; deltaPercent: number; price: number }>, results: [] as Array<{ symbol: string; deltaPercent: number; price: number; triggered: boolean }> };
  }

  const triggered: Array<{ symbol: string; deltaPercent: number; price: number }> = [];
  const results: Array<{ symbol: string; deltaPercent: number; price: number; triggered: boolean }> = [];
  const cooldownSec = Math.max(300, Math.round(config.cooldownHours * 3600));

  for (const symbol of config.symbols) {
    const data = await computeWindowDelta(symbol, config.window);
    if (!data) continue;

    const hit =
      config.thresholdPercent < 0
        ? data.deltaPercent <= config.thresholdPercent
        : data.deltaPercent >= config.thresholdPercent;

    results.push({
      symbol,
      price: data.price,
      deltaPercent: data.deltaPercent,
      triggered: hit,
    });

    if (hit && !dryRun) {
      const cooldownKey = `cooldown:${symbol}:${config.window}`;
      const alreadySent = env.ALERTS_KV ? await env.ALERTS_KV.get(cooldownKey) : null;
      if (!alreadySent) {
        const sign = data.deltaPercent >= 0 ? '+' : '';
        const emoji = data.deltaPercent < 0 ? '🔻' : '🚀';
        const msg =
          `${emoji} <b>Alerte Ma Bourse</b>\n` +
          `<b>${symbol}</b> : <b>${sign}${data.deltaPercent.toFixed(2)} %</b> sur <b>${config.window}</b>\n` +
          `Cours actuel : <b>${data.price.toFixed(2)}</b> (réf. ${data.refPrice.toFixed(2)})`;

        const sent = await sendTelegramMessage(env, msg);
        if (sent.ok) {
          triggered.push({ symbol, deltaPercent: data.deltaPercent, price: data.price });
          if (env.ALERTS_KV) {
            await env.ALERTS_KV.put(cooldownKey, String(Date.now()), {
              expirationTtl: cooldownSec,
            });
          }
        }
      }
    }
  }

  return { checked: results.length, triggered, results };
}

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

      const allowedIntervals = new Set(['30m', '60m', '1d', '1mo']);
      const allowedRanges = new Set(['5d', '1mo', '6mo', '5y']);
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

    if (url.pathname === '/api/alerts/config') {
      if (request.method === 'GET') {
        const config = await loadAlertConfig(env);
        return new Response(
          JSON.stringify({
            config,
            telegramConfigured: Boolean(env.TELEGRAM_BOT_TOKEN && env.TELEGRAM_CHAT_ID),
            kvConfigured: Boolean(env.ALERTS_KV),
          }),
          { headers: { 'Content-Type': 'application/json; charset=utf-8' } }
        );
      }

      if (request.method === 'POST') {
        if (!env.ALERTS_KV) {
          return new Response(
            JSON.stringify({
              ok: false,
              error: 'Ajoute un binding KV nommé ALERTS_KV dans Cloudflare pour sauvegarder tes réglages.',
            }),
            { status: 400, headers: { 'Content-Type': 'application/json' } }
          );
        }

        try {
          const body = (await request.json()) as Partial<AlertConfig>;
          const next: AlertConfig = {
            enabled: Boolean(body.enabled),
            thresholdPercent:
              typeof body.thresholdPercent === 'number' && Number.isFinite(body.thresholdPercent)
                ? Math.max(-50, Math.min(50, body.thresholdPercent))
                : -5,
            window: body.window === '1h' ? '1h' : '24h',
            cooldownHours:
              typeof body.cooldownHours === 'number' && body.cooldownHours >= 1
                ? Math.min(48, Math.round(body.cooldownHours))
                : 4,
            symbols: Array.isArray(body.symbols)
              ? body.symbols.filter((s) => /^[A-Z0-9.\-^]{1,16}$/i.test(s)).slice(0, 20)
              : DEFAULT_ALERT_CONFIG.symbols,
          };

          await env.ALERTS_KV.put(CONFIG_KV_KEY, JSON.stringify(next));
          return new Response(JSON.stringify({ ok: true, config: next }), {
            headers: { 'Content-Type': 'application/json' },
          });
        } catch {
          return new Response(JSON.stringify({ ok: false, error: 'JSON invalide' }), {
            status: 400,
            headers: { 'Content-Type': 'application/json' },
          });
        }
      }
    }

    if (url.pathname === '/api/alerts/test' && request.method === 'POST') {
      const res = await sendTelegramMessage(
        env,
        '✅ <b>Ma Bourse</b> : ton bot Telegram est bien connecté ! Tu recevras ici tes alertes de variation.'
      );
      return new Response(JSON.stringify(res), {
        status: res.ok ? 200 : 400,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    if (url.pathname === '/api/alerts/check' && request.method === 'POST') {
      const report = await runAlertCheck(env, false);
      return new Response(JSON.stringify(report), {
        headers: { 'Content-Type': 'application/json' },
      });
    }

    return env.ASSETS.fetch(request);
  },

  async scheduled(_event: unknown, env: Env): Promise<void> {
    await runAlertCheck(env, false);
  },
};
