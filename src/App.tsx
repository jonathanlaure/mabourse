import { useEffect, useMemo, useState } from 'react';
import { ALL_STOCKS, CAC40_STOCKS, NASDAQ_STOCKS, StockItem } from './data/stocks';
import {
  ChartResult,
  fetchBatchQuotes,
  fetchRecentVariations,
  fetchStockChart,
  loadCachedQuotes,
  QuoteSummary,
  RecentVariations,
  Timeframe,
  TIMEFRAME_CONFIG,
} from './services/marketData';
import StockChart from './components/StockChart';
import AlertsPanel from './components/AlertsPanel';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

type MarketTab = 'CAC40' | 'NASDAQ' | 'FAVORIS';

const FAVORITES_KEY = 'bourse-pwa-favorites-v1';
const DEFAULT_FAVORITES = ['SAN.PA', 'MC.PA', 'TTE.PA', 'AIR.PA', 'AAPL', 'NVDA'];

function formatPct(val: number | null | undefined): string {
  if (typeof val !== 'number' || Number.isNaN(val)) return '—';
  return `${val >= 0 ? '+' : ''}${val.toFixed(2)}%`;
}

export default function App() {
  const [selectedSymbol, setSelectedSymbol] = useState<string>('SAN.PA');
  const [timeframe, setTimeframe] = useState<Timeframe>('30m');
  const [chartMode, setChartMode] = useState<'candles' | 'line'>('candles');
  const [tab, setTab] = useState<MarketTab>('CAC40');
  const [query, setQuery] = useState('');
  const [favorites, setFavorites] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(FAVORITES_KEY);
      if (saved) return JSON.parse(saved) as string[];
    } catch {
      // Ignore storage read errors
    }
    return DEFAULT_FAVORITES;
  });

  const [chartData, setChartData] = useState<ChartResult | null>(null);
  const [variations, setVariations] = useState<RecentVariations | null>(null);
  const [quotes, setQuotes] = useState<Record<string, QuoteSummary>>(() => loadCachedQuotes());
  const [loading, setLoading] = useState(true);
  const [reloadTick, setReloadTick] = useState(0);
  const [isOnline, setIsOnline] = useState(() => navigator.onLine);
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [showAlerts, setShowAlerts] = useState(false);

  const selectedStock = useMemo(
    () => ALL_STOCKS.find((s) => s.symbol === selectedSymbol) ?? CAC40_STOCKS[0],
    [selectedSymbol]
  );

  useEffect(() => {
    try {
      localStorage.setItem(FAVORITES_KEY, JSON.stringify(favorites));
    } catch {
      // Ignore storage write errors
    }
  }, [favorites]);

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    const handleInstallPrompt = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    window.addEventListener('beforeinstallprompt', handleInstallPrompt);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('beforeinstallprompt', handleInstallPrompt);
    };
  }, []);

  // Load chart for selected stock + timeframe
  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    fetchStockChart(selectedStock, timeframe).then((res) => {
      if (!cancelled) {
        setChartData(res);
        setLoading(false);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [selectedStock, timeframe, reloadTick]);

  // Load multi-period recent variations (1J, 5J, 1M, 6M) for selected stock
  useEffect(() => {
    let cancelled = false;
    setVariations(null);
    fetchRecentVariations(selectedStock).then((vars) => {
      if (!cancelled) setVariations(vars);
    });
    return () => {
      cancelled = true;
    };
  }, [selectedStock, reloadTick]);

  // Load daily % variations for the stock list in small progressive batches
  useEffect(() => {
    let cancelled = false;
    const symbols = ALL_STOCKS.map((s) => s.symbol);
    fetchBatchQuotes(symbols, (partial) => {
      if (!cancelled) setQuotes(partial);
    }).then((all) => {
      if (!cancelled) setQuotes(all);
    });
    return () => {
      cancelled = true;
    };
  }, [reloadTick]);

  const filteredStocks = useMemo(() => {
    const q = query.trim().toLowerCase();
    let base: StockItem[];
    if (q) {
      base = ALL_STOCKS;
    } else if (tab === 'CAC40') {
      base = CAC40_STOCKS;
    } else if (tab === 'NASDAQ') {
      base = NASDAQ_STOCKS;
    } else {
      base = ALL_STOCKS.filter((s) => favorites.includes(s.symbol));
    }

    const list = !q
      ? [...base]
      : base.filter(
          (s) =>
            s.name.toLowerCase().includes(q) ||
            s.ticker.toLowerCase().includes(q) ||
            s.sector.toLowerCase().includes(q)
        );

    return list.sort((a, b) => {
      const pctA = quotes[a.symbol]?.changePercent;
      const pctB = quotes[b.symbol]?.changePercent;
      const hasA = typeof pctA === 'number';
      const hasB = typeof pctB === 'number';
      if (hasA && hasB) return pctA - pctB; // Plus forte baisse -> plus forte hausse
      if (hasA) return -1;
      if (hasB) return 1;
      return a.name.localeCompare(b.name, 'fr');
    });
  }, [tab, query, favorites, quotes]);

  const toggleFavorite = (symbol: string) => {
    setFavorites((prev) =>
      prev.includes(symbol) ? prev.filter((item) => item !== symbol) : [...prev, symbol]
    );
  };

  const handleSelectStock = (stock: StockItem) => {
    setSelectedSymbol(stock.symbol);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleInstall = async () => {
    if (!installPrompt) return;
    await installPrompt.prompt();
    const { outcome } = await installPrompt.userChoice;
    if (outcome === 'accepted') setInstallPrompt(null);
  };

  const isPositive = (chartData?.change ?? 0) >= 0;
  const isFav = favorites.includes(selectedStock.symbol);

  const variationItems: Array<{ label: string; value: number | null | undefined }> = [
    { label: '1J', value: variations?.d1 },
    { label: '5J', value: variations?.d5 },
    { label: '1M', value: variations?.m1 },
    { label: '6M', value: variations?.m6 },
  ];

  return (
    <div className="app">
      <header className="header">
        <div>
          <h1>Ma Bourse</h1>
          <p className="subtitle">CAC 40 (40) &amp; Nasdaq</p>
        </div>
        <div className="header-right">
          <button
            className={`mini-btn ${showAlerts ? 'active' : ''}`}
            onClick={() => setShowAlerts((v) => !v)}
          >
            🔔 Alertes
          </button>
          {installPrompt && (
            <button className="install-pill" onClick={handleInstall}>
              Installer
            </button>
          )}
          <span className={`badge ${isOnline ? 'online' : 'offline'}`}>
            <span className="dot" />
            {isOnline ? 'En ligne' : 'Hors-ligne'}
          </span>
        </div>
      </header>

      {showAlerts && (
        <AlertsPanel favorites={favorites} onClose={() => setShowAlerts(false)} />
      )}

      {/* Selected stock chart card */}
      <section className="card chart-card">
        <div className="stock-head">
          <div>
            <div className="stock-title-row">
              <h2>{selectedStock.name}</h2>
              <span className="market-tag">{selectedStock.market}</span>
            </div>
            <p className="stock-meta">
              {selectedStock.symbol} · {selectedStock.sector}
            </p>
          </div>
          <button
            className={`fav-btn ${isFav ? 'active' : ''}`}
            onClick={() => toggleFavorite(selectedStock.symbol)}
            aria-label="Ajouter aux favoris"
            title="Favori"
          >
            {isFav ? '★' : '☆'}
          </button>
        </div>

        <div className="price-row">
          <div className="price-main">
            {chartData ? (
              <>
                <span className="price-val">
                  {chartData.price.toFixed(2)} {selectedStock.currency}
                </span>
                <span className={`delta ${isPositive ? 'up' : 'down'}`}>
                  {isPositive ? '+' : ''}
                  {chartData.change.toFixed(2)} ({formatPct(chartData.changePercent)})
                </span>
              </>
            ) : (
              <span className="price-val">Chargement…</span>
            )}
          </div>
          {chartData && (
            <span className={`source-tag ${chartData.source}`}>
              {chartData.source === 'live'
                ? 'Temps réel'
                : chartData.source === 'cache'
                ? 'Cache local'
                : 'Mode démo'}
            </span>
          )}
        </div>

        {/* Quick timeframe buttons: 30m, 4h, 1J, 1M */}
        <div className="controls-row">
          <div className="tf-group" role="group" aria-label="Période du graphique">
            {(['30m', '4h', '1d', '1mo'] as Timeframe[]).map((tf) => (
              <button
                key={tf}
                className={`tf-btn ${timeframe === tf ? 'active' : ''}`}
                onClick={() => setTimeframe(tf)}
              >
                {TIMEFRAME_CONFIG[tf].shortLabel}
              </button>
            ))}
          </div>

          <div className="mode-group">
            <button
              className={`mini-btn ${chartMode === 'candles' ? 'active' : ''}`}
              onClick={() => setChartMode('candles')}
            >
              Bougies
            </button>
            <button
              className={`mini-btn ${chartMode === 'line' ? 'active' : ''}`}
              onClick={() => setChartMode('line')}
            >
              Courbe
            </button>
            <button
              className="mini-btn"
              onClick={() => setReloadTick((t) => t + 1)}
              aria-label="Actualiser"
              title="Actualiser"
            >
              ↻
            </button>
          </div>
        </div>

        {loading && !chartData ? (
          <div className="chart-skeleton">Chargement du cours…</div>
        ) : (
          chartData && (
            <StockChart
              candles={chartData.candles}
              currency={selectedStock.currency}
              timeframe={timeframe}
              mode={chartMode}
              isPositive={isPositive}
            />
          )
        )}

        {/* Recent multi-period variations */}
        <div className="perf-grid" aria-label="Variations récentes">
          {variationItems.map((item) => {
            const val = item.value;
            const cls =
              typeof val !== 'number' ? 'neutral' : val >= 0 ? 'up' : 'down';
            return (
              <div key={item.label} className={`perf-pill ${cls}`}>
                <span className="perf-label">{item.label}</span>
                <span className="perf-val">{formatPct(val)}</span>
              </div>
            );
          })}
        </div>
      </section>

      {/* Fast stock picker */}
      <section className="card picker-card">
        <input
          type="search"
          className="search-input"
          placeholder="Rechercher une action (Sanofi, LVMH, Apple…)"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />

        {!query && (
          <div className="tabs">
            <button
              className={`tab ${tab === 'CAC40' ? 'active' : ''}`}
              onClick={() => setTab('CAC40')}
            >
              CAC 40 ({CAC40_STOCKS.length})
            </button>
            <button
              className={`tab ${tab === 'NASDAQ' ? 'active' : ''}`}
              onClick={() => setTab('NASDAQ')}
            >
              Nasdaq ({NASDAQ_STOCKS.length})
            </button>
            <button
              className={`tab ${tab === 'FAVORIS' ? 'active' : ''}`}
              onClick={() => setTab('FAVORIS')}
            >
              ★ Favoris ({favorites.length})
            </button>
          </div>
        )}

        <ul className="stock-list">
          {filteredStocks.map((stock) => {
            const active = stock.symbol === selectedStock.symbol;
            const fav = favorites.includes(stock.symbol);
            const q = quotes[stock.symbol];
            const qUp = (q?.changePercent ?? 0) >= 0;

            return (
              <li
                key={stock.symbol}
                className={`stock-row ${active ? 'selected' : ''}`}
                onClick={() => handleSelectStock(stock)}
              >
                <div className="stock-row-main">
                  <span className="stock-name">{stock.name}</span>
                  <span className="stock-sub">
                    {stock.ticker} · {stock.sector}
                  </span>
                </div>
                <div className="stock-row-right">
                  {q ? (
                    <div className="row-quote">
                      <span className="row-price">
                        {q.price.toFixed(2)} {stock.currency}
                      </span>
                      <span className={`row-pct ${qUp ? 'up' : 'down'}`}>
                        {formatPct(q.changePercent)}
                      </span>
                    </div>
                  ) : (
                    <span className="stock-market-mini">{stock.market}</span>
                  )}
                  <button
                    className={`star-mini ${fav ? 'active' : ''}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleFavorite(stock.symbol);
                    }}
                    aria-label={`Favori ${stock.name}`}
                  >
                    {fav ? '★' : '☆'}
                  </button>
                </div>
              </li>
            );
          })}
          {filteredStocks.length === 0 && (
            <li className="empty">Aucune action trouvée.</li>
          )}
        </ul>
      </section>
    </div>
  );
}
