import { StockItem } from '../data/stocks';

export type Timeframe = '30m' | '4h' | '1d';

export interface Candle {
  time: number; // Unix timestamp in seconds
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface ChartResult {
  candles: Candle[];
  price: number;
  change: number;
  changePercent: number;
  source: 'live' | 'cache' | 'demo';
  updatedAt: number;
}

export const TIMEFRAME_CONFIG: Record<
  Timeframe,
  { label: string; shortLabel: string; interval: string; range: string; stepSec: number }
> = {
  '30m': { label: '30 minutes', shortLabel: '30m', interval: '30m', range: '5d', stepSec: 1800 },
  '4h': { label: '4 heures', shortLabel: '4h', interval: '60m', range: '1mo', stepSec: 14400 },
  '1d': { label: '1 journée', shortLabel: '1J', interval: '1d', range: '6mo', stepSec: 86400 },
};

function cacheKey(symbol: string, timeframe: Timeframe) {
  return `pwa-chart-${symbol}-${timeframe}`;
}

function aggregateCandles(candles: Candle[], groupSize: number): Candle[] {
  if (groupSize <= 1) return candles;
  const result: Candle[] = [];
  for (let i = 0; i < candles.length; i += groupSize) {
    const chunk = candles.slice(i, i + groupSize);
    if (chunk.length === 0) continue;
    result.push({
      time: chunk[0].time,
      open: chunk[0].open,
      high: Math.max(...chunk.map((c) => c.high)),
      low: Math.min(...chunk.map((c) => c.low)),
      close: chunk[chunk.length - 1].close,
      volume: chunk.reduce((sum, c) => sum + c.volume, 0),
    });
  }
  return result;
}

function generateDemoCandles(stock: StockItem, timeframe: Timeframe): ChartResult {
  const { stepSec } = TIMEFRAME_CONFIG[timeframe];
  const count = 48;
  const now = Math.floor(Date.now() / 1000);
  // Deterministic seed from symbol + timeframe so the chart looks stable
  let seed = 0;
  for (const ch of stock.symbol + timeframe) {
    seed = (seed * 31 + ch.charCodeAt(0)) % 2147483647;
  }
  const nextRand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  const volatility = timeframe === '30m' ? 0.004 : timeframe === '4h' ? 0.009 : 0.016;
  let price = stock.refPrice * (0.97 + nextRand() * 0.06);
  const candles: Candle[] = [];

  for (let i = count - 1; i >= 0; i--) {
    const time = now - i * stepSec;
    const open = price;
    const delta = (nextRand() - 0.49) * 2 * volatility * open;
    const close = Math.max(0.5, open + delta);
    const wickUp = nextRand() * volatility * 0.7 * open;
    const wickDown = nextRand() * volatility * 0.7 * open;
    const high = Math.max(open, close) + wickUp;
    const low = Math.max(0.2, Math.min(open, close) - wickDown);
    const volume = Math.round(50000 + nextRand() * 350000);

    candles.push({ time, open, high, low, close, volume });
    price = close;
  }

  const first = candles[0].open;
  const last = candles[candles.length - 1].close;
  const change = last - first;
  const changePercent = first > 0 ? (change / first) * 100 : 0;

  return {
    candles,
    price: last,
    change,
    changePercent,
    source: 'demo',
    updatedAt: Date.now(),
  };
}

export async function fetchStockChart(stock: StockItem, timeframe: Timeframe): Promise<ChartResult> {
  const cfg = TIMEFRAME_CONFIG[timeframe];

  try {
    const res = await fetch(
      `/api/chart?symbol=${encodeURIComponent(stock.symbol)}&interval=${cfg.interval}&range=${cfg.range}`
    );

    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const json = await res.json();
    const result = json?.chart?.result?.[0];
    if (!result?.timestamp || !result?.indicators?.quote?.[0]) {
      throw new Error('Format de données invalide');
    }

    const timestamps: number[] = result.timestamp;
    const quote = result.indicators.quote[0];
    const rawCandles: Candle[] = [];

    for (let i = 0; i < timestamps.length; i++) {
      const o = quote.open?.[i];
      const h = quote.high?.[i];
      const l = quote.low?.[i];
      const c = quote.close?.[i];
      const v = quote.volume?.[i] ?? 0;
      if (o != null && h != null && l != null && c != null) {
        rawCandles.push({ time: timestamps[i], open: o, high: h, low: l, close: c, volume: v });
      }
    }

    if (rawCandles.length === 0) throw new Error('Aucune bougie disponible');

    // Yahoo Finance doesn't have a native 4h interval; aggregate 60m into 4h buckets
    const candles =
      timeframe === '4h' ? aggregateCandles(rawCandles, 4).slice(-60) : rawCandles.slice(-60);

    const first = candles[0].open;
    const last = candles[candles.length - 1].close;
    const change = last - first;
    const changePercent = first > 0 ? (change / first) * 100 : 0;

    const output: ChartResult = {
      candles,
      price: last,
      change,
      changePercent,
      source: 'live',
      updatedAt: Date.now(),
    };

    try {
      localStorage.setItem(cacheKey(stock.symbol, timeframe), JSON.stringify(output));
    } catch {
      // Ignore storage quota errors
    }

    return output;
  } catch {
    // Fallback 1: cached real data if available
    try {
      const cached = localStorage.getItem(cacheKey(stock.symbol, timeframe));
      if (cached) {
        const parsed = JSON.parse(cached) as ChartResult;
        return { ...parsed, source: 'cache' };
      }
    } catch {
      // Ignore cache read errors
    }

    // Fallback 2: simulated offline data
    return generateDemoCandles(stock, timeframe);
  }
}
