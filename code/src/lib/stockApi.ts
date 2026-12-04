// ============================================================
// stockApi.ts — Talks to the PHP backend (stocks.php, search.php)
// ============================================================

const API_URL = "http://localhost/marketlens-api";

export type Timeframe = "1D" | "1W" | "1M" | "1Y";

export interface Quote {
  symbol: string;
  name: string;
  exchange: string | null;
  currency: string;
  price: number | null;
  previousClose: number | null;
  change: number | null;
  changePercent: number | null;
  dayHigh: number | null;
  dayLow: number | null;
  volume: number | null;
  fiftyTwoWeekHigh: number | null;
  fiftyTwoWeekLow: number | null;
  timestamp: number | null;
}

export interface HistoryPoint {
  time: string;
  price: number;
}

export interface SearchResult {
  symbol: string; // e.g. "TATAMOTORS.NS"
  name: string;
  exchange: "NSE" | "BSE";
}

async function request<T>(
  file: string,
  params: Record<string, string>,
  signal?: AbortSignal,
): Promise<T> {
  const query = new URLSearchParams(params).toString();
  const response = await fetch(`${API_URL}/${file}?${query}`, { signal });

  let json: { success?: boolean; message?: string; data?: T } | null = null;
  try {
    json = await response.json();
  } catch {
    json = null;
  }

  if (!response.ok || !json?.success || json.data === undefined) {
    throw new Error(json?.message ?? `Request failed (${response.status})`);
  }

  return json.data;
}

// Latest price + day change for a stock (e.g. "TCS") or index (e.g. "^NSEI")
export function fetchQuote(symbol: string, signal?: AbortSignal): Promise<Quote> {
  return request<Quote>("stocks.php", { symbol }, signal);
}

// Price history for the chart
export async function fetchHistory(
  symbol: string,
  range: Timeframe,
  signal?: AbortSignal,
): Promise<HistoryPoint[]> {
  const data = await request<{ history: HistoryPoint[] }>(
    "stocks.php",
    { symbol, range },
    signal,
  );
  return data.history;
}

// Search NSE/BSE listings by company name or symbol
export async function searchStocks(
  q: string,
  signal?: AbortSignal,
): Promise<SearchResult[]> {
  const data = await request<{ results: SearchResult[] }>("search.php", { q }, signal);
  return data.results;
}
