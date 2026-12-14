import { useEffect, useState } from 'react';
import { ALL_STOCKS } from '../data/stocks';

interface AlertConfig {
  enabled: boolean;
  thresholdPercent: number;
  window: '1h' | '24h';
  cooldownHours: number;
  symbols: string[];
}

interface CheckResultItem {
  symbol: string;
  price: number;
  deltaPercent: number;
  triggered: boolean;
}

interface AlertsPanelProps {
  favorites: string[];
  onClose: () => void;
}

const DEFAULT_CONFIG: AlertConfig = {
  enabled: true,
  thresholdPercent: -5,
  window: '24h',
  cooldownHours: 4,
  symbols: ['SAN.PA', 'MC.PA', 'TTE.PA', 'AIR.PA', 'AAPL', 'NVDA'],
};

const PRESET_THRESHOLDS = [-2, -3, -5, -10, 5];

export default function AlertsPanel({ favorites, onClose }: AlertsPanelProps) {
  const [config, setConfig] = useState<AlertConfig>(DEFAULT_CONFIG);
  const [telegramOk, setTelegramOk] = useState(false);
  const [kvOk, setKvOk] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [checkResults, setCheckResults] = useState<CheckResultItem[] | null>(null);

  useEffect(() => {
    fetch('/api/alerts/config')
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then(
        (data: {
          config: AlertConfig;
          telegramConfigured: boolean;
          kvConfigured: boolean;
        }) => {
          setConfig(data.config);
          setTelegramOk(data.telegramConfigured);
          setKvOk(data.kvConfigured);
        }
      )
      .catch(() => {
        setFeedback('API alertes disponible une fois déployée sur Cloudflare.');
      })
      .finally(() => setLoading(false));
  }, []);

  const handleSave = async () => {
    setSaving(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/alerts/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(config),
      });
      const json = (await res.json()) as { ok: boolean; error?: string };
      if (json.ok) {
        setFeedback('✅ Réglages enregistrés sur Cloudflare.');
      } else {
        setFeedback(`⚠️ ${json.error || 'Erreur lors de la sauvegarde.'}`);
      }
    } catch {
      setFeedback('⚠️ Impossible de joindre le Worker.');
    } finally {
      setSaving(false);
    }
  };

  const handleTestTelegram = async () => {
    setFeedback('Envoi du test Telegram…');
    try {
      const res = await fetch('/api/alerts/test', { method: 'POST' });
      const json = (await res.json()) as { ok: boolean; error?: string };
      setFeedback(
        json.ok
          ? '✅ Message de test envoyé sur Telegram !'
          : `⚠️ ${json.error || 'Échec de l’envoi Telegram.'}`
      );
    } catch {
      setFeedback('⚠️ Impossible de joindre le Worker.');
    }
  };

  const handleCheckNow = async () => {
    setFeedback('Vérification des cours en cours…');
    try {
      const res = await fetch('/api/alerts/check', { method: 'POST' });
      const json = (await res.json()) as {
        checked: number;
        triggered: unknown[];
        results: CheckResultItem[];
      };
      setCheckResults(json.results || []);
      setFeedback(
        `Vérifié ${json.checked} actions · ${json.triggered.length} alerte(s) envoyée(s).`
      );
    } catch {
      setFeedback('⚠️ Impossible de lancer la vérification.');
    }
  };

  const toggleSymbol = (sym: string) => {
    setConfig((prev) => {
      const exists = prev.symbols.includes(sym);
      const next = exists
        ? prev.symbols.filter((s) => s !== sym)
        : [...prev.symbols, sym].slice(0, 20);
      return { ...prev, symbols: next };
    });
  };

  return (
    <section className="card alerts-card">
      <div className="alerts-head">
        <div>
          <h2>Alertes Telegram</h2>
          <p className="stock-meta">Vérification auto toutes les 15 min (Cron Cloudflare)</p>
        </div>
        <button className="mini-btn" onClick={onClose}>
          Fermer
        </button>
      </div>

      <div className="status-pills">
        <span className={`pill-status ${telegramOk ? 'ok' : 'warn'}`}>
          Telegram : {telegramOk ? 'Connecté' : 'Secrets à ajouter'}
        </span>
        <span className={`pill-status ${kvOk ? 'ok' : 'warn'}`}>
          Stockage KV : {kvOk ? 'Connecté' : 'À activer'}
        </span>
      </div>

      {loading ? (
        <p className="stock-meta">Chargement des réglages…</p>
      ) : (
        <>
          <label className="switch-row">
            <span>Activer la surveillance automatique</span>
            <input
              type="checkbox"
              checked={config.enabled}
              onChange={(e) => setConfig((c) => ({ ...c, enabled: e.target.checked }))}
            />
          </label>

          <div className="field-block">
            <span className="field-label">Fenêtre de comparaison (delta)</span>
            <div className="tf-group two-col">
              <button
                className={`tf-btn ${config.window === '1h' ? 'active' : ''}`}
                onClick={() => setConfig((c) => ({ ...c, window: '1h' }))}
              >
                -1 heure
              </button>
              <button
                className={`tf-btn ${config.window === '24h' ? 'active' : ''}`}
                onClick={() => setConfig((c) => ({ ...c, window: '24h' }))}
              >
                -24 heures
              </button>
            </div>
          </div>

          <div className="field-block">
            <span className="field-label">
              Variation déclenchant l&apos;alerte ({config.thresholdPercent > 0 ? '+' : ''}
              {config.thresholdPercent} %)
            </span>
            <div className="preset-row">
              {PRESET_THRESHOLDS.map((val) => (
                <button
                  key={val}
                  className={`mini-btn ${config.thresholdPercent === val ? 'active' : ''}`}
                  onClick={() => setConfig((c) => ({ ...c, thresholdPercent: val }))}
                >
                  {val > 0 ? `+${val}%` : `${val}%`}
                </button>
              ))}
              <input
                type="number"
                step="0.5"
                min="-50"
                max="50"
                className="num-input"
                value={config.thresholdPercent}
                onChange={(e) =>
                  setConfig((c) => ({
                    ...c,
                    thresholdPercent: Number(e.target.value),
                  }))
                }
                aria-label="Pourcentage personnalisé"
              />
            </div>
          </div>

          <div className="field-block">
            <span className="field-label">Anti-répétition (cooldown)</span>
            <div className="tf-group three-col">
              {[1, 4, 24].map((h) => (
                <button
                  key={h}
                  className={`mini-btn ${config.cooldownHours === h ? 'active' : ''}`}
                  onClick={() => setConfig((c) => ({ ...c, cooldownHours: h }))}
                >
                  {h}h
                </button>
              ))}
            </div>
          </div>

          <div className="field-block">
            <div className="watched-head">
              <span className="field-label">
                Actions surveillées ({config.symbols.length}/20)
              </span>
              <button
                className="mini-btn"
                onClick={() =>
                  setConfig((c) => ({ ...c, symbols: favorites.slice(0, 20) }))
                }
              >
                Utiliser mes favoris
              </button>
            </div>
            <div className="chip-list">
              {ALL_STOCKS.filter(
                (s) => config.symbols.includes(s.symbol) || favorites.includes(s.symbol)
              ).map((stock) => {
                const selected = config.symbols.includes(stock.symbol);
                return (
                  <button
                    key={stock.symbol}
                    className={`chip ${selected ? 'active' : ''}`}
                    onClick={() => toggleSymbol(stock.symbol)}
                  >
                    {stock.ticker}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="alert-actions">
            <button className="primary-btn" onClick={handleSave} disabled={saving}>
              {saving ? 'Sauvegarde…' : 'Sauvegarder'}
            </button>
            <button className="mini-btn" onClick={handleTestTelegram}>
              Tester Telegram
            </button>
            <button className="mini-btn" onClick={handleCheckNow}>
              Vérifier maintenant
            </button>
          </div>

          {feedback && <p className="alert-feedback">{feedback}</p>}

          {checkResults && checkResults.length > 0 && (
            <ul className="check-list">
              {checkResults.map((r) => (
                <li key={r.symbol}>
                  <span>{r.symbol}</span>
                  <span>{r.price.toFixed(2)}</span>
                  <span className={r.deltaPercent >= 0 ? 'up-text' : 'down-text'}>
                    {r.deltaPercent >= 0 ? '+' : ''}
                    {r.deltaPercent.toFixed(2)}% {r.triggered ? '🔔' : ''}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </section>
  );
}
