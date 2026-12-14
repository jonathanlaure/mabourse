import { useState, MouseEvent, TouchEvent } from 'react';
import { Candle, Timeframe } from '../services/marketData';

interface StockChartProps {
  candles: Candle[];
  currency: string;
  timeframe: Timeframe;
  mode: 'candles' | 'line';
  isPositive: boolean;
}

function formatTime(unixSec: number, timeframe: Timeframe): string {
  const date = new Date(unixSec * 1000);
  if (timeframe === '1mo') {
    return date.toLocaleDateString('fr-FR', { month: 'short', year: '2-digit' });
  }
  if (timeframe === '1d') {
    return date.toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: '2-digit' });
  }
  return date.toLocaleString('fr-FR', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function StockChart({
  candles,
  currency,
  timeframe,
  mode,
  isPositive,
}: StockChartProps) {
  const [activeIndex, setActiveIndex] = useState<number | null>(null);

  if (candles.length === 0) {
    return <div className="chart-empty">Aucune donnée disponible</div>;
  }

  const width = 440;
  const height = 220;
  const padTop = 14;
  const padBottom = 26;
  const padLeft = 8;
  const padRight = 54;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const minPrice = Math.min(...candles.map((c) => c.low));
  const maxPrice = Math.max(...candles.map((c) => c.high));
  const priceSpan = maxPrice - minPrice || 1;
  const paddedMin = minPrice - priceSpan * 0.06;
  const paddedMax = maxPrice + priceSpan * 0.06;
  const span = paddedMax - paddedMin;

  const xFor = (i: number) =>
    padLeft + (candles.length === 1 ? plotW / 2 : (i / (candles.length - 1)) * plotW);
  const yFor = (p: number) => padTop + ((paddedMax - p) / span) * plotH;

  const candleW = Math.max(2.5, Math.min(8, (plotW / candles.length) * 0.65));
  const lineColor = isPositive ? '#22c55e' : '#ef4444';

  const linePath = candles
    .map((c, i) => `${i === 0 ? 'M' : 'L'} ${xFor(i).toFixed(1)} ${yFor(c.close).toFixed(1)}`)
    .join(' ');
  const areaPath = `${linePath} L ${xFor(candles.length - 1).toFixed(1)} ${(
    padTop + plotH
  ).toFixed(1)} L ${xFor(0).toFixed(1)} ${(padTop + plotH).toFixed(1)} Z`;

  const gridLevels = [0, 0.33, 0.66, 1].map((t) => paddedMax - t * span);

  const pickIndexFromClientX = (clientX: number, rect: DOMRect) => {
    const relX = ((clientX - rect.left) / rect.width) * width;
    const ratio = (relX - padLeft) / plotW;
    const idx = Math.round(ratio * (candles.length - 1));
    setActiveIndex(Math.max(0, Math.min(candles.length - 1, idx)));
  };

  const handleMouseMove = (e: MouseEvent<SVGSVGElement>) => {
    pickIndexFromClientX(e.clientX, e.currentTarget.getBoundingClientRect());
  };

  const handleTouchMove = (e: TouchEvent<SVGSVGElement>) => {
    if (e.touches.length > 0) {
      pickIndexFromClientX(e.touches[0].clientX, e.currentTarget.getBoundingClientRect());
    }
  };

  const inspected = activeIndex !== null ? candles[activeIndex] : null;

  return (
    <div className="chart-wrap">
      <div className="chart-tooltip">
        {inspected ? (
          <>
            <span className="tt-time">{formatTime(inspected.time, timeframe)}</span>
            <span>
              O: <b>{inspected.open.toFixed(2)}</b>
            </span>
            <span>
              H: <b>{inspected.high.toFixed(2)}</b>
            </span>
            <span>
              B: <b>{inspected.low.toFixed(2)}</b>
            </span>
            <span>
              C: <b>{inspected.close.toFixed(2)} {currency}</b>
            </span>
          </>
        ) : (
          <span className="tt-hint">
            Glisse le doigt ou la souris sur le graphique pour lire le détail
          </span>
        )}
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="chart-svg"
        onMouseMove={handleMouseMove}
        onMouseLeave={() => setActiveIndex(null)}
        onTouchStart={handleTouchMove}
        onTouchMove={handleTouchMove}
        onTouchEnd={() => setActiveIndex(null)}
      >
        <defs>
          <linearGradient id="areaGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={lineColor} stopOpacity="0.32" />
            <stop offset="100%" stopColor={lineColor} stopOpacity="0.02" />
          </linearGradient>
        </defs>

        {gridLevels.map((level, idx) => {
          const y = yFor(level);
          return (
            <g key={idx}>
              <line
                x1={padLeft}
                x2={width - padRight}
                y1={y}
                y2={y}
                stroke="#1e293b"
                strokeDasharray="3 3"
              />
              <text
                x={width - padRight + 6}
                y={y + 4}
                fill="#94a3b8"
                fontSize="10"
                fontFamily="ui-monospace, SFMono-Regular, monospace"
              >
                {level.toFixed(level >= 100 ? 0 : 2)}
              </text>
            </g>
          );
        })}

        {mode === 'line' ? (
          <>
            <path d={areaPath} fill="url(#areaGrad)" />
            <path d={linePath} fill="none" stroke={lineColor} strokeWidth="2.2" />
          </>
        ) : (
          candles.map((c, i) => {
            const x = xFor(i);
            const up = c.close >= c.open;
            const color = up ? '#22c55e' : '#ef4444';
            const bodyTop = yFor(Math.max(c.open, c.close));
            const bodyBottom = yFor(Math.min(c.open, c.close));
            const bodyH = Math.max(1.5, bodyBottom - bodyTop);
            return (
              <g key={c.time}>
                <line
                  x1={x}
                  x2={x}
                  y1={yFor(c.high)}
                  y2={yFor(c.low)}
                  stroke={color}
                  strokeWidth="1.2"
                />
                <rect
                  x={x - candleW / 2}
                  y={bodyTop}
                  width={candleW}
                  height={bodyH}
                  fill={color}
                  rx="1"
                />
              </g>
            );
          })
        )}

        {activeIndex !== null && inspected && (
          <g>
            <line
              x1={xFor(activeIndex)}
              x2={xFor(activeIndex)}
              y1={padTop}
              y2={padTop + plotH}
              stroke="#38bdf8"
              strokeWidth="1"
              strokeDasharray="3 3"
            />
            <circle
              cx={xFor(activeIndex)}
              cy={yFor(inspected.close)}
              r="4"
              fill="#38bdf8"
              stroke="#0b1120"
              strokeWidth="1.5"
            />
          </g>
        )}

        {/* X axis labels */}
        {[0, Math.floor(candles.length / 2), candles.length - 1].map((idx, k) => (
          <text
            key={k}
            x={xFor(idx)}
            y={height - 6}
            textAnchor={k === 0 ? 'start' : k === 2 ? 'end' : 'middle'}
            fill="#64748b"
            fontSize="10"
          >
            {formatTime(candles[idx].time, timeframe)}
          </text>
        ))}
      </svg>
    </div>
  );
}
