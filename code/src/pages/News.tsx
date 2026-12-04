// ============================================================
// News.tsx — Latest stock-market news (stocks and indices only)
// ============================================================

import { useEffect, useState } from "react";
import { ExternalLink, Newspaper, RefreshCw, Search } from "lucide-react";
import { AppHeader } from "@/components/AppHeader";
import { fetchNews, type NewsArticle, type NewsTopic } from "@/lib/newsApi";
import { timeAgo } from "@/lib/notifications";

const topics: { id: NewsTopic; label: string }[] = [
  { id: "market", label: "Market" },
  { id: "indices", label: "Indices" },
  { id: "banking", label: "Banking" },
  { id: "it", label: "IT" },
  { id: "auto", label: "Auto" },
  { id: "pharma", label: "Pharma" },
  { id: "energy", label: "Energy" },
];

const REFRESH_MS = 5 * 60_000;

export default function News() {
  const [topic, setTopic] = useState<NewsTopic>("market");
  const [symbolInput, setSymbolInput] = useState("");
  const [symbol, setSymbol] = useState(""); // active stock filter (overrides topic)
  const [articles, setArticles] = useState<NewsArticle[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [stale, setStale] = useState(false);
  const [tick, setTick] = useState(0); // bump to force a reload

  useEffect(() => {
    const controller = new AbortController();

    const load = (silent: boolean) => {
      if (!silent) setLoading(true);
      fetchNews({ topic, symbol: symbol || undefined }, controller.signal)
        .then((res) => {
          if (controller.signal.aborted) return;
          setArticles(res.articles);
          setStale(res.stale);
          setError(null);
        })
        .catch((e: Error) => {
          if (controller.signal.aborted) return;
          if (!silent) {
            setArticles([]);
            setError(e.message);
          }
        })
        .finally(() => {
          if (!controller.signal.aborted && !silent) setLoading(false);
        });
    };

    load(false);
    const timer = setInterval(() => load(true), REFRESH_MS);
    return () => {
      controller.abort();
      clearInterval(timer);
    };
  }, [topic, symbol, tick]);

  const submitSymbol = (e: React.FormEvent) => {
    e.preventDefault();
    setSymbol(symbolInput.trim().toUpperCase());
  };

  const clearSymbol = () => {
    setSymbolInput("");
    setSymbol("");
  };

  return (
    <div className="min-h-screen bg-cream text-ink">
      <AppHeader />

      <main className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold font-heading flex items-center gap-2">
              <Newspaper size={26} /> Stock News
            </h1>
            <p className="text-ink/50 text-sm mt-1">
              Latest headlines on Indian stocks and indices. Updates every 5 minutes.
            </p>
          </div>
          <button
            onClick={() => setTick((t) => t + 1)}
            className="p-2 rounded-lg border-2 border-ink/10 hover:bg-ink/5 transition-colors"
            aria-label="Refresh news"
          >
            <RefreshCw size={16} className={loading ? "animate-spin" : ""} />
          </button>
        </div>

        {/* Stock search */}
        <form onSubmit={submitSymbol} className="flex gap-2">
          <div className="relative flex-1">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink/40" />
            <input
              value={symbolInput}
              onChange={(e) => setSymbolInput(e.target.value)}
              placeholder="News for a stock, e.g. TCS or RELIANCE"
              className="w-full pl-9 pr-3 py-2 rounded-lg border-2 border-ink/10 bg-card text-sm focus:outline-none focus:border-blue-ink"
            />
          </div>
          <button
            type="submit"
            className="px-4 py-2 text-sm font-medium text-white bg-blue-ink rounded-lg hover:bg-blue-ink/90 transition-colors"
          >
            Search
          </button>
          {symbol && (
            <button
              type="button"
              onClick={clearSymbol}
              className="px-4 py-2 text-sm font-medium border-2 border-ink/10 rounded-lg hover:bg-ink/5 transition-colors"
            >
              Clear
            </button>
          )}
        </form>

        {/* Topic chips (hidden while a single stock is selected) */}
        {!symbol ? (
          <div className="flex flex-wrap gap-2">
            {topics.map((t) => (
              <button
                key={t.id}
                onClick={() => setTopic(t.id)}
                className={`px-3 py-1.5 text-sm rounded-full border-2 transition-colors ${
                  topic === t.id
                    ? "bg-blue-ink text-white border-blue-ink"
                    : "border-ink/10 hover:bg-ink/5"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        ) : (
          <p className="text-sm text-ink/60">
            Showing news for <span className="font-semibold">{symbol}</span>
          </p>
        )}

        {stale && (
          <p className="text-xs text-yellow-700 bg-yellow-50 border border-yellow-200 rounded-lg px-3 py-2">
            ⚠ News source unreachable — showing the last saved headlines.
          </p>
        )}

        {/* Content */}
        {loading && (
          <div className="space-y-3">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="h-24 rounded-2xl bg-ink/5 animate-pulse" />
            ))}
          </div>
        )}

        {!loading && error && (
          <div className="rounded-2xl border-2 border-red-200 bg-red-50 p-6 text-sm text-red-700">
            Couldn't load news: {error}
            {/failed to fetch|networkerror/i.test(error) && (
              <span className="block mt-1 text-red-600/80">
                Check that the PHP backend is running and <code>news.php</code> is in the{" "}
                <code>marketlens-api</code> folder.
              </span>
            )}
          </div>
        )}

        {!loading && !error && articles.length === 0 && (
          <div className="rounded-2xl border-2 border-ink/10 bg-card p-8 text-center text-ink/50 text-sm">
            No stock news found{symbol ? ` for ${symbol}` : ""}. Try another topic or symbol.
          </div>
        )}

        {!loading && articles.length > 0 && (
          <ul className="space-y-3">
            {articles.map((a) => (
              <li key={a.id}>
                <a
                  href={a.link}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex gap-4 p-4 rounded-2xl border-2 border-ink/10 bg-card hover:shadow-md hover:border-blue-ink/30 transition-all"
                >
                  {a.thumbnail && (
                    <img
                      src={a.thumbnail}
                      alt=""
                      loading="lazy"
                      referrerPolicy="no-referrer"
                      className="hidden sm:block w-28 h-20 object-cover rounded-lg shrink-0"
                      onError={(e) => (e.currentTarget.style.display = "none")}
                    />
                  )}
                  <div className="min-w-0 flex-1">
                    <h2 className="font-semibold leading-snug">{a.title}</h2>
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 mt-2 text-xs text-ink/50">
                      <span>{a.publisher}</span>
                      {a.publishedAt && (
                        <>
                          <span>·</span>
                          <span>{timeAgo(a.publishedAt * 1000)}</span>
                        </>
                      )}
                      {a.tickers.map((t) => (
                        <button
                          key={t}
                          type="button"
                          onClick={(e) => {
                            e.preventDefault();
                            setSymbolInput(t);
                            setSymbol(t);
                          }}
                          className="px-1.5 py-0.5 rounded bg-blue-ink/10 text-blue-ink font-mono hover:bg-blue-ink/20"
                        >
                          {t}
                        </button>
                      ))}
                    </div>
                  </div>
                  <ExternalLink size={14} className="text-ink/30 shrink-0 mt-1" />
                </a>
              </li>
            ))}
          </ul>
        )}
      </main>
    </div>
  );
}
