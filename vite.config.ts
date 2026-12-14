import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import type { Plugin } from 'vite';

const YAHOO_HEADERS = {
  'User-Agent': 'Mozilla/5.0 (compatible; MaBourse/1.0)',
  Accept: 'application/json',
};

function localChartProxy(): Plugin {
  return {
    name: 'local-chart-proxy',
    configureServer(server) {
      server.middlewares.use('/api/chart', async (req, res) => {
        try {
          const reqUrl = (req as { url?: string }).url || '';
          const url = new URL(reqUrl, 'http://localhost');
          const symbol = url.searchParams.get('symbol') || '';
          const interval = url.searchParams.get('interval') || '30m';
          const range = url.searchParams.get('range') || '5d';

          if (!symbol || !/^[A-Z0-9.\-^]{1,16}$/i.test(symbol)) {
            res.statusCode = 400;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ error: 'Invalid symbol' }));
            return;
          }

          const target = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(
            symbol
          )}?interval=${encodeURIComponent(interval)}&range=${encodeURIComponent(range)}`;

          const upstream = await fetch(target, { headers: YAHOO_HEADERS });
          const text = await upstream.text();
          res.statusCode = upstream.status;
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.end(text);
        } catch {
          res.statusCode = 502;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ error: 'Upstream unavailable' }));
        }
      });

      server.middlewares.use('/api/quotes', async (req, res) => {
        try {
          const reqUrl = (req as { url?: string }).url || '';
          const url = new URL(reqUrl, 'http://localhost');
          const raw = url.searchParams.get('symbols') || '';
          const symbols = raw
            .split(',')
            .map((s) => s.trim())
            .filter((s) => /^[A-Z0-9.\-^]{1,16}$/i.test(s))
            .slice(0, 20);

          const quotes: Record<string, { price: number; changePercent: number }> = {};
          await Promise.all(
            symbols.map(async (symbol) => {
              try {
                const target = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(
                  symbol
                )}?interval=1d&range=5d`;
                const upstream = await fetch(target, { headers: YAHOO_HEADERS });
                if (!upstream.ok) return;
                const json = (await upstream.json()) as {
                  chart?: {
                    result?: Array<{
                      meta?: { regularMarketPrice?: number; chartPreviousClose?: number };
                      indicators?: { quote?: Array<{ close?: Array<number | null> }> };
                    }>;
                  };
                };
                const r = json?.chart?.result?.[0];
                if (!r) return;
                const closes = (r.indicators?.quote?.[0]?.close ?? []).filter(
                  (v): v is number => typeof v === 'number'
                );
                const price = r.meta?.regularMarketPrice ?? closes[closes.length - 1];
                const prevClose =
                  closes.length >= 2
                    ? closes[closes.length - 2]
                    : r.meta?.chartPreviousClose ?? price;
                if (typeof price === 'number' && typeof prevClose === 'number' && prevClose !== 0) {
                  quotes[symbol] = {
                    price,
                    changePercent: ((price - prevClose) / prevClose) * 100,
                  };
                }
              } catch {
                // Skip individual failed quote
              }
            })
          );

          res.statusCode = 200;
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.end(JSON.stringify({ quotes }));
        } catch {
          res.statusCode = 502;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ quotes: {} }));
        }
      });
    },
  };
}

export default defineConfig({
  plugins: [
    react(),
    localChartProxy(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon-32.png', 'apple-touch-icon.png', 'icon-192.png', 'icon-512.png'],
      manifest: {
        name: 'Ma Bourse — CAC 40 & Nasdaq',
        short_name: 'Ma Bourse',
        description: 'Suivi rapide des 40 actions du CAC 40 et du Nasdaq en 30m, 4h, 1J et 1M',
        theme_color: '#0b1120',
        background_color: '#0b1120',
        display: 'standalone',
        orientation: 'portrait',
        start_url: '/',
        icons: [
          {
            src: 'icon-192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any maskable',
          },
          {
            src: 'icon-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any maskable',
          },
        ],
      },
      devOptions: {
        enabled: true,
      },
    }),
  ],
});
