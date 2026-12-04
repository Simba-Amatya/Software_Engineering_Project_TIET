// ============================================================
// newsApi.ts — Stock news from the PHP backend (news.php)
// ============================================================

const API_URL = "http://localhost/marketlens-api";

export type NewsTopic =
  | "market"
  | "indices"
  | "banking"
  | "it"
  | "auto"
  | "pharma"
  | "energy";

export interface NewsArticle {
  id: string;
  title: string;
  publisher: string;
  link: string;
  publishedAt: number | null; // unix seconds
  thumbnail: string | null;
  tickers: string[];
}

export interface NewsResponse {
  articles: NewsArticle[];
  stale: boolean;
}

export async function fetchNews(
  opts: { topic?: NewsTopic; symbol?: string },
  signal?: AbortSignal,
): Promise<NewsResponse> {
  const params = new URLSearchParams();
  if (opts.symbol) params.set("symbol", opts.symbol);
  else params.set("topic", opts.topic ?? "market");
  params.set("_", String(Date.now()));

  const response = await fetch(`${API_URL}/news.php?${params}`, {
    signal,
    cache: "no-store",
  });

  let json: {
    success?: boolean;
    message?: string;
    stale?: boolean;
    data?: { articles: NewsArticle[] };
  } | null = null;
  try {
    json = await response.json();
  } catch {
    json = null;
  }

  if (!response.ok || !json?.success || !json.data) {
    throw new Error(json?.message ?? `Request failed (${response.status})`);
  }

  return { articles: json.data.articles, stale: json.stale === true };
}
