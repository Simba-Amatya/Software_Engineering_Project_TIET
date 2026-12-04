// ============================================================
// StockChart.tsx — Interactive stock price chart
// ============================================================
// Loads real price history from the PHP backend (stocks.php).
// If the backend is unreachable it falls back to the demo data
// in mockData.ts and shows a small "Demo data" label.
// ============================================================

import { useEffect, useRef, useState } from "react";
import {
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Area,
  AreaChart,
} from "recharts";
import { Loader2 } from "lucide-react";
import { chartData } from "@/data/mockData";
import {
  fetchHistory,
  type HistoryPoint,
  type Timeframe,
} from "@/lib/stockApi";

interface StockChartProps {
  symbol: string;
  name: string;
  price: number;
  change: number; // absolute change in ₹
  changePercent: number; // percent change, e.g. 1.13
}

const timeframes: Timeframe[] = ["1D", "1W", "1M", "1Y"];

// Remember the chosen timeframe across page refreshes
const TIMEFRAME_KEY = "marketlens_timeframe";

function loadTimeframe(): Timeframe {
  try {
    const saved = localStorage.getItem(TIMEFRAME_KEY) as Timeframe | null;
    if (saved && timeframes.includes(saved)) return saved;
  } catch {
    /* ignore */
  }
  return "1D";
}

const nowLabel = () =>
  new Date().toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });

// Custom tooltip that shows on hover over the chart
function CustomTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: Array<{ value: number }>;
  label?: string;
}) {
  if (active && payload && payload.length) {
    return (
      <div className="bg-card/95 backdrop-blur-sm border-2 border-ink/10 rounded-xl px-4 py-3 shadow-lg">
        <p className="text-xs text-ink/60 font-medium">{label}</p>
        <p className="text-lg font-bold text-ink font-heading">
          ₹{payload[0].value.toFixed(2)}
        </p>
      </div>
    );
  }
  return null;
}

export default function StockChart({
  symbol,
  name,
  price,
  change,
  changePercent,
}: StockChartProps) {
  const [timeframe, setTimeframe] = useState<Timeframe>(loadTimeframe);
  const [data, setData] = useState<HistoryPoint[]>([]);
  const [loading, setLoading] = useState(true);
  const [isDemo, setIsDemo] = useState(false);
  // Only animate the first draw; live ticks should move the line smoothly without replaying the animation
  const [animate, setAnimate] = useState(true);
  const isDemoRef = useRef(false);

  useEffect(() => {
    try {
      localStorage.setItem(TIMEFRAME_KEY, timeframe);
    } catch {
      /* ignore */
    }
  }, [timeframe]);

  // Load history whenever the stock or timeframe changes
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setAnimate(true);

    // silent = background refresh (no spinner, no replayed animation)
    const load = (silent: boolean) =>
      fetchHistory(symbol, timeframe, controller.signal)
        .then((points) => {
          if (controller.signal.aborted) return;
          setData(points);
          setIsDemo(false);
          isDemoRef.current = false;
          if (silent) setAnimate(false);
        })
        .catch(() => {
          if (controller.signal.aborted || silent) return;
          setData(chartData[symbol]?.[timeframe] ?? []);
          setIsDemo(true);
          isDemoRef.current = true;
        })
        .finally(() => {
          if (!controller.signal.aborted && !silent) setLoading(false);
        });

    load(false);
    // Pull fresh candles from the backend every 30s (intraday only changes fast)
    const refresh = setInterval(() => load(true), 30_000);

    return () => {
      controller.abort();
      clearInterval(refresh);
    };
  }, [symbol, timeframe]);

  // Live ticks: every time a new price arrives from the dashboard poll,
  // push it onto the end of the line so the chart moves in real time
  useEffect(() => {
    if (loading || isDemoRef.current || !price) return;
    setAnimate(false);
    setData((prev) => {
      if (prev.length === 0) return prev;
      const last = prev[prev.length - 1];
      if (timeframe === "1D") {
        const label = nowLabel();
        if (last.time === label) {
          if (last.price === price) return prev;
          return [...prev.slice(0, -1), { time: label, price }];
        }
        return [...prev, { time: label, price }];
      }
      // Longer ranges: the latest point is "today", so just update it
      if (last.price === price) return prev;
      return [...prev.slice(0, -1), { ...last, price }];
    });
  }, [price, loading, timeframe]);

  const isPositive = changePercent >= 0;
  const gradientId = symbol.replace(/[^A-Za-z0-9]/g, "_");
  const sign = isPositive ? "+" : "";
  const lineColor = isPositive ? "#2563eb" : "#ef4444";

  return (
    <div className="bg-card rounded-2xl border-2 border-ink/10 p-6 shadow-sm hover:shadow-md transition-shadow duration-300 notebook-card">
      {/* Header: stock info and price */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between mb-6 gap-2">
        <div>
          <div className="flex items-center gap-3">
            <h2 className="text-2xl font-bold text-ink font-heading">Market Performance</h2>
            {!isDemo && !loading && (
              <span className="inline-flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-wider text-green-600">
                <span className="relative flex size-2">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-green-500 opacity-75" />
                  <span className="relative inline-flex size-2 rounded-full bg-green-500" />
                </span>
                Live
              </span>
            )}
            {isDemo && (
              <span className="text-[10px] font-mono uppercase tracking-wider text-ink/40 border border-ink/10 rounded px-1.5 py-0.5">
                Demo data
              </span>
            )}
          </div>
          <p className="text-ink/50 text-sm mt-1">
            {symbol} — {name}
          </p>
        </div>
        <div className="text-right">
          <p className="text-3xl font-bold text-ink font-heading">₹{price.toFixed(2)}</p>
          <p className={`text-sm font-semibold ${isPositive ? "text-green-600" : "text-red-500"}`}>
            {sign}{change.toFixed(2)} ({sign}{changePercent.toFixed(2)}%)
          </p>
        </div>
      </div>

      {/* Timeframe selector buttons */}
      <div className="flex gap-2 mb-6">
        {timeframes.map((tf) => (
          <button
            key={tf}
            onClick={() => setTimeframe(tf)}
            className={`px-4 py-1.5 text-sm font-medium rounded-lg transition-all duration-200 ${
              timeframe === tf
                ? "bg-blue-ink text-white shadow-md"
                : "bg-ink/5 text-ink/60 hover:bg-ink/10"
            }`}
          >
            {tf}
          </button>
        ))}
      </div>

      {/* The chart itself */}
      <div className="h-[300px] sm:h-[350px] relative">
        {loading && (
          <div className="absolute inset-0 z-10 flex items-center justify-center bg-card/60">
            <Loader2 className="size-6 animate-spin text-blue-ink" />
          </div>
        )}

        {!loading && data.length === 0 ? (
          <div className="h-full flex items-center justify-center text-sm text-ink/40">
            No chart data available
          </div>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data}>
              <defs>
                <linearGradient id={`gradient-${gradientId}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor={lineColor} stopOpacity={0.3} />
                  <stop offset="95%" stopColor={lineColor} stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#d4c5a9" opacity={0.4} />
              <XAxis
                dataKey="time"
                stroke="#8b7355"
                fontSize={12}
                tickLine={false}
                axisLine={{ stroke: "#d4c5a9" }}
                minTickGap={32}
              />
              <YAxis
                stroke="#8b7355"
                fontSize={12}
                tickLine={false}
                axisLine={{ stroke: "#d4c5a9" }}
                domain={["auto", "auto"]}
                tickFormatter={(v: number) => `₹${v.toLocaleString("en-IN")}`}
              />
              <Tooltip content={<CustomTooltip />} />
              <Area
                type="monotone"
                dataKey="price"
                stroke={lineColor}
                strokeWidth={2.5}
                fill={`url(#gradient-${gradientId})`}
                isAnimationActive={animate}
                animationDuration={800}
                animationEasing="ease-out"
              />
            </AreaChart>
          </ResponsiveContainer>
        )}
      </div>
    </div>
  );
}