import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import type { Plugin } from 'vite';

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

          const upstream = await fetch(target, {
            headers: {
              'User-Agent': 'Mozilla/5.0 (compatible; MaBourse/1.0)',
              Accept: 'application/json',
            },
          });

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
    },
  };
}

export default defineConfig({
  plugins: [
    react(),
    localChartProxy(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icon.svg'],
      manifest: {
        name: 'Ma Bourse — CAC 40 & Nasdaq',
        short_name: 'Ma Bourse',
        description: 'Suivi rapide des 40 actions du CAC 40 et du Nasdaq en 30m, 4h et 1J',
        theme_color: '#0b1120',
        background_color: '#0b1120',
        display: 'standalone',
        orientation: 'portrait',
        start_url: '/',
        icons: [
          {
            src: 'icon.svg',
            sizes: 'any',
            type: 'image/svg+xml',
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
