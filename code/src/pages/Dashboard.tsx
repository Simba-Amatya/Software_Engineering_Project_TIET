// ============================================================
// Dashboard.tsx — Main authenticated dashboard
// ============================================================
// Core page after login: displays market indices, an interactive
// price chart, and a searchable/customizable stock watchlist.
// Live prices come from the backend API with mockData.ts fallback.
// ============================================================

import { useState, useEffect, useMemo } from "react";
import { Link } from "react-router";
import { motion, AnimatePresence } from "framer-motion";
import { AppHeader } from "@/components/AppHeader";
import StockChart from "@/components/StockChart";
import { marketIndices, stocks } from "@/data/mockData";
import { fetchQuote, searchStocks, type Quote, type SearchResult } from "@/lib/stockApi";
import { pushNotification } from "@/lib/notifications";
import { TrendingUp, Search, Star, BarChart3, LineChart, X, BrainCircuit, Loader2, Plus } from "lucide-react";

// Fade-in animation for dashboard sections
const fadeIn = {
  hidden: { opacity: 0, y: 20 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.5 } },
};

// Yahoo Finance symbols for the four index cards
const indexDefs = [
  { label: "NIFTY 50", symbol: "^NSEI" },
  { label: "SENSEX", symbol: "^BSESN" },
  { label: "NIFTY BANK", symbol: "^NSEBANK" },
  { label: "NIFTY IT", symbol: "^CNXIT" },
];

const formatPercent = (pct: number) => `${pct >= 0 ? "+" : ""}${pct.toFixed(2)}%`;

// "TATAMOTORS.NS" -> "TATAMOTORS" (BSE symbols keep their .BO suffix)
const displaySymbol = (symbol: string) => symbol.replace(/\.NS$/, "");

// Stocks the user added through search are remembered between visits
const EXTRAS_KEY = "marketlens_extra_stocks";

// Remember the selected stock and starred stocks between visits
const SELECTED_KEY = "marketlens_selected_symbol";
const FAVORITES_KEY = "marketlens_favorites";

function loadSelected(): string {
  try {
    return localStorage.getItem(SELECTED_KEY) || stocks[0].symbol;
  } catch {
    return stocks[0].symbol;
  }
}

function loadFavorites(): Set<string> {
  try {
    const raw = localStorage.getItem(FAVORITES_KEY);
    if (raw) return new Set(JSON.parse(raw) as string[]);
  } catch {
    /* ignore */
  }
  return new Set(["TCS", "RELIANCE"]);
}

interface ExtraStock {
  symbol: string;
  name: string;
}

function loadExtras(): ExtraStock[] {
  try {
    const raw = localStorage.getItem(EXTRAS_KEY);
    return raw ? (JSON.parse(raw) as ExtraStock[]) : [];
  } catch {
    return [];
  }
}

export default function Dashboard() {
  // Stocks added from search (saved in localStorage)
  const [extraStocks, setExtraStocks] = useState<ExtraStock[]>(loadExtras);
  // Search results from the backend
  const [searchResults, setSearchResults] = useState<SearchResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [addingSymbol, setAddingSymbol] = useState<string | null>(null);
  const [searchError, setSearchError] = useState<string | null>(null);

  // Live quotes keyed by symbol (filled in by the backend)
  const [quotes, setQuotes] = useState<Record<string, Quote>>({});
  const [status, setStatus] = useState<"loading" | "live" | "offline">("loading");
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);

  // Fetch all quotes on load, then refresh every 30 seconds
  useEffect(() => {
    let cancelled = false;

    async function load() {
      const symbols = [
        ...stocks.map((s) => s.symbol),
        ...extraStocks.map((e) => e.symbol),
        ...indexDefs.map((i) => i.symbol),
      ];
      const results = await Promise.allSettled(symbols.map((s) => fetchQuote(s)));
      if (cancelled) return;

      const next: Record<string, Quote> = {};
      results.forEach((r, i) => {
        if (r.status === "fulfilled" && r.value.price !== null) {
          next[symbols[i]] = r.value;
        }
      });

      if (Object.keys(next).length > 0) {
        setQuotes((prev) => ({ ...prev, ...next }));
        setStatus("live");
        setLastUpdated(new Date());
      } else {
        setStatus("offline");
      }
    }

    load();
    const timer = setInterval(load, 30_000);

    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [extraStocks]);

  // Save added stocks
  useEffect(() => {
    try {
      localStorage.setItem(EXTRAS_KEY, JSON.stringify(extraStocks));
    } catch {
      /* storage unavailable — ignore */
    }
  }, [extraStocks]);

  // Watchlist = built-in stocks + stocks added from search
  const baseStocks = useMemo(
    () => [
      ...stocks,
      ...extraStocks.map((e) => ({
        symbol: e.symbol,
        name: e.name,
        price: 0,
        change: 0,
        percentChange: "+0.00%",
      })),
    ],
    [extraStocks],
  );

  // Watchlist: live values where available, demo values otherwise
  const liveStocks = useMemo(
    () =>
      baseStocks.map((s) => {
        const q = quotes[s.symbol];
        if (!q || q.price === null) {
          return { ...s, changePercent: parseFloat(s.percentChange) };
        }
        const pct = q.changePercent ?? 0;
        return {
          ...s,
          price: q.price,
          change: q.change ?? 0,
          changePercent: pct,
          percentChange: formatPercent(pct),
        };
      }),
    [quotes, baseStocks],
  );

  // Index cards: live values where available, demo values otherwise
  const indexCards = useMemo(
    () =>
      indexDefs.map((def) => {
        const demo = marketIndices.find((m) => m.symbol === def.label)!;
        const q = quotes[def.symbol];
        if (!q || q.price === null) return demo;
        const pct = q.changePercent ?? 0;
        return {
          symbol: def.label,
          value: q.price.toLocaleString("en-IN", {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
          }),
          change: formatPercent(pct),
          positive: pct >= 0,
        };
      }),
    [quotes],
  );

  // Currently selected stock for the chart (stored by symbol so it stays live)
  const [selectedSymbol, setSelectedSymbol] = useState<string>(loadSelected);
  const selectedStock =
    liveStocks.find((s) => s.symbol === selectedSymbol) ?? liveStocks[0];
  // Which stocks are "starred" in the watchlist
  const [favorites, setFavorites] = useState<Set<string>>(loadFavorites);

  // Persist selection so a page refresh keeps the same stock open
  useEffect(() => {
    try {
      localStorage.setItem(SELECTED_KEY, selectedSymbol);
    } catch {
      /* ignore */
    }
  }, [selectedSymbol]);

  useEffect(() => {
    try {
      localStorage.setItem(FAVORITES_KEY, JSON.stringify([...favorites]));
    } catch {
      /* ignore */
    }
  }, [favorites]);

  // Live feed: poll just the selected stock every 5 seconds so the
  // price header and the chart keep moving between the 30s full refreshes
  useEffect(() => {
    let cancelled = false;
    const tick = () => {
      fetchQuote(selectedSymbol)
        .then((q) => {
          if (cancelled || q.price === null) return;
          setQuotes((prev) => ({ ...prev, [selectedSymbol]: q }));
          setStatus("live");
          setLastUpdated(new Date());
        })
        .catch(() => {
          /* keep the last known price */
        });
    };
    const timer = setInterval(tick, 5_000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [selectedSymbol]);

  // Notifications: raise alerts from real price moves (once per stock per day)
  useEffect(() => {
    if (status !== "live") return;
    const day = new Date().toISOString().slice(0, 10);

    liveStocks.forEach((s) => {
      const q = quotes[s.symbol];
      if (!q || q.price === null) return;
      const pct = q.changePercent ?? 0;
      const abs = Math.abs(pct);
      const sym = displaySymbol(s.symbol);
      const dir = pct >= 0 ? "up" : "down";

      if (favorites.has(s.symbol) && abs >= 0.5) {
        pushNotification({
          key: `watch:${s.symbol}:${day}:${dir}:${Math.floor(abs)}`,
          kind: "watchlist",
          title: `Watchlist alert: ${sym}`,
          desc: `${s.name} is ${dir} ${formatPercent(pct)} today at ₹${q.price.toFixed(2)} — past your 0.5% threshold.`,
        });
      } else if (abs >= 1.5) {
        pushNotification({
          key: `move:${s.symbol}:${day}:${dir}:${Math.floor(abs)}`,
          kind: "price",
          title: `${sym} ${dir} ${formatPercent(pct)} today`,
          desc: `${s.name} is trading at ₹${q.price.toFixed(2)}.`,
        });
      }
    });

    indexDefs.forEach((def) => {
      const q = quotes[def.symbol];
      if (!q || q.price === null) return;
      const pct = q.changePercent ?? 0;
      if (Math.abs(pct) < 1) return;
      const dir = pct >= 0 ? "up" : "down";
      pushNotification({
        key: `index:${def.symbol}:${day}:${dir}:${Math.floor(Math.abs(pct))}`,
        kind: "index",
        title: `${def.label} ${dir} ${formatPercent(pct)}`,
        desc: `The index is at ${q.price.toLocaleString("en-IN", { maximumFractionDigits: 2 })}.`,
      });
    });
  }, [quotes, favorites, status, liveStocks]);

  // Search filter for the watchlist
  const [searchQuery, setSearchQuery] = useState("");
  // Modal for "Coming Soon" quick actions
  const [modal, setModal] = useState<string | null>(null);

  // Search the backend 400ms after the user stops typing
  useEffect(() => {
    const q = searchQuery.trim();
    setSearchError(null);

    if (q.length < 2) {
      setSearchResults([]);
      setSearching(false);
      return;
    }

    const controller = new AbortController();
    setSearching(true);

    const timer = setTimeout(() => {
      searchStocks(q, controller.signal)
        .then(setSearchResults)
        .catch(() => {
          if (!controller.signal.aborted) setSearchResults([]);
        })
        .finally(() => {
          if (!controller.signal.aborted) setSearching(false);
        });
    }, 400);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [searchQuery]);

  // Add a searched stock to the watchlist and show its chart
  const addStock = async (symbol: string, fallbackName: string) => {
    setSearchError(null);

    if (baseStocks.some((s) => s.symbol === symbol)) {
      setSelectedSymbol(symbol);
      setSearchQuery("");
      return;
    }

    setAddingSymbol(symbol);
    try {
      const quote = await fetchQuote(symbol);
      if (quote.price === null) throw new Error("No price available");

      setQuotes((prev) => ({ ...prev, [symbol]: quote }));
      setExtraStocks((prev) => [...prev, { symbol, name: quote.name || fallbackName }]);
      setSelectedSymbol(symbol);
      setSearchQuery("");
    } catch {
      setSearchError(`Couldn't load "${displaySymbol(symbol)}". Check the symbol and try again.`);
    } finally {
      setAddingSymbol(null);
    }
  };

  const removeStock = (symbol: string) => {
    setExtraStocks((prev) => prev.filter((e) => e.symbol !== symbol));
    if (selectedSymbol === symbol) setSelectedSymbol(stocks[0].symbol);
  };

  // Hide results that are already in the watchlist
  const visibleResults = searchResults.filter(
    (r) => !baseStocks.some((s) => s.symbol === r.symbol || s.symbol === displaySymbol(r.symbol)),
  );
  const typedQuery = searchQuery.trim();
  const looksLikeSymbol = /^[A-Za-z0-9&.\-]{1,20}$/.test(typedQuery);

  // Toggle star/favorite on a stock
  const toggleFavorite = (symbol: string) => {
    setFavorites((prev) => {
      const next = new Set(prev);
      if (next.has(symbol)) next.delete(symbol);
      else next.add(symbol);
      return next;
    });
  };

  // Filter stocks by search
  const filteredStocks = liveStocks.filter(
    (s) =>
      s.symbol.toLowerCase().includes(searchQuery.toLowerCase()) ||
      s.name.toLowerCase().includes(searchQuery.toLowerCase()),
  );

  // Feature cards data
  const featureCards = [
    { icon: LineChart, title: "📈 Analyze", desc: "Interactive charts help you understand historical price movements." },
    { icon: Star, title: "⭐ Watch", desc: "Build your personal watchlist and keep important stocks together." },
    { icon: BrainCircuit, title: "🧠 Predict", desc: "Upload NIFTY data and train five ML models to forecast next-day closing prices." },
    { icon: BarChart3, title: "📊 Track", desc: "Monitor major market indices and stock performance from one dashboard." },
  ];

  // Quick action cards — some navigate to real pages, others open the "coming soon" modal
  const quickActions: { icon: typeof Search; label: string; desc: string; to?: string }[] = [
    { icon: BrainCircuit, label: "ML Price Prediction", desc: "Upload NIFTY 500 data and run five ML models that forecast next-day closing prices.", to: "/ml-lab" },
    { icon: Search, label: "Search a Stock", desc: "Find stocks by name or symbol" },
    { icon: Star, label: "Build Watchlist", desc: "Curate your favorite stocks" },
  ];

  return (
    <div className="min-h-screen bg-cream text-ink">
      {/* ============ HEADER ============ */}
      <AppHeader searchValue={searchQuery} onSearch={setSearchQuery} />

      {/* ============ MAIN CONTENT ============ */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">

        {/* Welcome message */}
        <motion.div initial="hidden" animate="visible" variants={fadeIn}>
          <h1 className="text-2xl sm:text-3xl font-bold text-ink font-heading">
            Welcome back, Investor 👋
          </h1>
          <p className="text-ink/50 mt-1">Here's a quick look at the market today.</p>
          <p className="text-xs font-mono text-ink/40 mt-2">
            {status === "loading" && "Loading live prices…"}
            {status === "live" &&
              `● Live prices (NSE) · updated ${lastUpdated?.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", second: "2-digit" })}`}
            {status === "offline" && "○ Backend unreachable — showing demo data"}
          </p>
        </motion.div>

        {/* ============ MARKET CARDS ============ */}
        <motion.div
          initial="hidden"
          animate="visible"
          variants={{ visible: { transition: { staggerChildren: 0.08 } } }}
          className="grid grid-cols-2 lg:grid-cols-4 gap-4"
        >
          {indexCards.map((idx) => (
            <motion.div
              key={idx.symbol}
              variants={fadeIn}
              whileHover={{ y: -4, transition: { duration: 0.2 } }}
              className="bg-card rounded-2xl border-2 border-ink/10 p-5 shadow-sm hover:shadow-md transition-all duration-200 notebook-card"
            >
              <p className="text-xs font-semibold text-ink/40 font-mono uppercase tracking-wider">{idx.symbol}</p>
              <p className="text-2xl font-bold text-ink mt-1 font-heading">{idx.value}</p>
              <p className={`text-sm font-semibold mt-1 ${idx.positive ? "text-green-600" : "text-red-500"}`}>
                {idx.change}
              </p>
            </motion.div>
          ))}
        </motion.div>

        {/* ============ CHART + WATCHLIST ============ */}
        <div className="grid lg:grid-cols-3 gap-6">
          {/* Main chart */}
          <motion.div
            initial="hidden"
            animate="visible"
            variants={fadeIn}
            className="lg:col-span-2"
          >
            <StockChart
              symbol={selectedStock.symbol}
              name={selectedStock.name}
              price={selectedStock.price}
              change={selectedStock.change}
              changePercent={selectedStock.changePercent}
            />
          </motion.div>

          {/* Watchlist */}
          <motion.div
            initial="hidden"
            animate="visible"
            variants={{ ...fadeIn, visible: { ...fadeIn.visible, transition: { duration: 0.5, delay: 0.15 } } }}
            className="bg-card rounded-2xl border-2 border-ink/10 p-6 shadow-sm notebook-card"
          >
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold text-ink font-heading flex items-center gap-2">
                <Star size={18} className="text-yellow-500" />
                Watchlist
              </h3>
              <span className="text-xs text-ink/30 font-mono">{filteredStocks.length} stocks</span>
            </div>

            {/* Search results from the backend */}
            {typedQuery.length >= 2 && (
              <div className="mb-4 rounded-xl border-2 border-blue-ink/20 bg-blue-ink/[0.03] p-2">
                <p className="px-2 py-1 text-[10px] font-mono uppercase tracking-wider text-ink/40 flex items-center gap-2">
                  Search results
                  {searching && <Loader2 size={12} className="animate-spin" />}
                </p>

                {visibleResults.map((r) => (
                  <button
                    key={r.symbol}
                    onClick={() => addStock(r.symbol, r.name)}
                    disabled={addingSymbol !== null}
                    className="w-full flex items-center justify-between gap-3 p-2 rounded-lg text-left hover:bg-blue-ink/10 transition-colors disabled:opacity-50"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-ink">
                        {displaySymbol(r.symbol)}
                        <span className="ml-2 text-[10px] font-mono text-ink/40">{r.exchange}</span>
                      </p>
                      <p className="text-xs text-ink/40 truncate">{r.name}</p>
                    </div>
                    {addingSymbol === r.symbol ? (
                      <Loader2 size={16} className="animate-spin text-blue-ink shrink-0" />
                    ) : (
                      <Plus size={16} className="text-blue-ink shrink-0" />
                    )}
                  </button>
                ))}

                {!searching && visibleResults.length === 0 && (
                  <p className="px-2 py-2 text-xs text-ink/40">
                    {filteredStocks.length > 0
                      ? "No other matches — your watchlist matches are below."
                      : "No matches found."}
                  </p>
                )}

                {/* If name search fails, let the user try the text as an NSE ticker */}
                {!searching && visibleResults.length === 0 && filteredStocks.length === 0 && looksLikeSymbol && (
                  <button
                    onClick={() => addStock(typedQuery.toUpperCase(), typedQuery.toUpperCase())}
                    disabled={addingSymbol !== null}
                    className="w-full mt-1 p-2 rounded-lg text-left text-xs font-medium text-blue-ink hover:bg-blue-ink/10 transition-colors disabled:opacity-50"
                  >
                    Look up "{typedQuery.toUpperCase()}" as an NSE symbol
                  </button>
                )}

                {searchError && <p className="px-2 pt-1 text-xs text-red-500">{searchError}</p>}
              </div>
            )}

            <div className="space-y-2">
              {filteredStocks.map((stock) => {
                const isPositive = stock.change >= 0;
                const isSelected = selectedStock.symbol === stock.symbol;
                const isExtra = extraStocks.some((e) => e.symbol === stock.symbol);

                return (
                  <button
                    key={stock.symbol}
                    onClick={() => setSelectedSymbol(stock.symbol)}
                    className={`w-full flex items-center justify-between p-3 rounded-xl text-left transition-all duration-200 ${
                      isSelected
                        ? "bg-blue-ink/10 border-2 border-blue-ink/30"
                        : "bg-ink/[0.02] border-2 border-transparent hover:border-ink/10 hover:bg-ink/[0.04]"
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      {/* Favorite star */}
                      <button
                        onClick={(e) => { e.stopPropagation(); toggleFavorite(stock.symbol); }}
                        className={`transition-colors ${favorites.has(stock.symbol) ? "text-yellow-500" : "text-ink/20 hover:text-yellow-300"}`}
                      >
                        <Star size={14} fill={favorites.has(stock.symbol) ? "currentColor" : "none"} />
                      </button>
                      {isExtra && (
                        <button
                          onClick={(e) => { e.stopPropagation(); removeStock(stock.symbol); }}
                          aria-label={`Remove ${displaySymbol(stock.symbol)}`}
                          className="text-ink/20 hover:text-red-500 transition-colors"
                        >
                          <X size={12} />
                        </button>
                      )}
                      <div>
                        <p className="text-sm font-bold text-ink">{displaySymbol(stock.symbol)}</p>
                        <p className="text-xs text-ink/40">{stock.name}</p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-bold text-ink">₹{stock.price.toFixed(2)}</p>
                      <p className={`text-xs font-semibold ${isPositive ? "text-green-600" : "text-red-500"}`}>
                        {stock.percentChange}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </motion.div>
        </div>

        {/* ============ WHAT MARKETLENS OFFERS ============ */}
        <motion.div
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, margin: "-50px" }}
          variants={{ visible: { transition: { staggerChildren: 0.1 } } }}
        >
          <h2 className="text-xl font-bold text-ink mb-4 font-heading">What MarketLens Offers</h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {featureCards.map((card) => (
              <motion.div
                key={card.title}
                variants={fadeIn}
                whileHover={{ y: -4 }}
                className="bg-card rounded-2xl border-2 border-ink/10 p-5 shadow-sm hover:shadow-md transition-all duration-200 notebook-card"
              >
                <h3 className="font-bold text-ink mb-1 font-heading">{card.title}</h3>
                <p className="text-sm text-ink/50 leading-relaxed">{card.desc}</p>
              </motion.div>
            ))}
          </div>
        </motion.div>

        {/* ============ QUICK ACTIONS ============ */}
        <motion.div
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true }}
          variants={{ visible: { transition: { staggerChildren: 0.1 } } }}
        >
          <h2 className="text-xl font-bold text-ink mb-4 font-heading">Quick Actions</h2>
          <div className="grid sm:grid-cols-3 gap-4">
            {quickActions.map((action) => {
              const inner = (
                <>
                  <div className="w-10 h-10 rounded-xl bg-blue-ink/10 flex items-center justify-center mb-3 group-hover:bg-blue-ink group-hover:text-white transition-all duration-300">
                    <action.icon size={20} className="text-blue-ink group-hover:text-white transition-colors" />
                  </div>
                  <p className="font-bold text-ink font-heading">{action.label}</p>
                  <p className="text-sm text-ink/40 mt-1">{action.desc}</p>
                </>
              );
              const className =
                "bg-card rounded-2xl border-2 border-ink/10 p-6 text-left shadow-sm hover:shadow-lg hover:border-blue-ink/30 transition-all duration-200 group notebook-card";
              return action.to ? (
                <motion.div key={action.label} variants={fadeIn} whileHover={{ y: -4 }} className={className}>
                  <Link to={action.to} className="block">
                    {inner}
                  </Link>
                </motion.div>
              ) : (
                <motion.button
                  key={action.label}
                  variants={fadeIn}
                  whileHover={{ y: -4 }}
                  whileTap={{ scale: 0.98 }}
                  onClick={() => setModal(action.label)}
                  className={className}
                >
                  {inner}
                </motion.button>
              );
            })}
          </div>
        </motion.div>
      </main>

      {/* ============ COMING SOON MODAL ============ */}
      <AnimatePresence>
        {modal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[100] flex items-center justify-center bg-ink/30 backdrop-blur-sm p-4"
            onClick={() => setModal(null)}
          >
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="bg-card rounded-2xl border-2 border-ink/10 p-8 max-w-sm w-full shadow-2xl text-center notebook-card"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="w-16 h-16 mx-auto bg-blue-ink/10 rounded-2xl flex items-center justify-center mb-4">
                <TrendingUp size={28} className="text-blue-ink" />
              </div>
              <h3 className="text-xl font-bold text-ink font-heading">{modal}</h3>
              <p className="text-ink/50 mt-2 text-sm">
                This feature is coming soon! We're building it as part of the full MarketLens Notebook platform.
              </p>
              <button
                onClick={() => setModal(null)}
                className="mt-6 px-6 py-2 bg-blue-ink text-white font-medium rounded-xl hover:bg-blue-ink/90 transition-all duration-200 inline-flex items-center gap-2"
              >
                Got it <X size={16} />
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}