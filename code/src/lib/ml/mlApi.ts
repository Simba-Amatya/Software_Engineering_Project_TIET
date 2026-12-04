const API_BASE_URL = "http://localhost:8000";

export interface PredictionResponse {
  symbol: string;
  metrics: {
    mse: number;
    mae: number;
    r2: number;
  };
  test_actuals: number[];
  test_predictions: number[];
  forecast: {
    dates: string[];
    prices: number[];
  };
}

export async function fetchSymbols(): Promise<string[]> {
  try {
    const response = await fetch(`${API_BASE_URL}/symbols`);
    if (!response.ok) throw new Error("Failed to fetch symbols");
    const data = await response.json();
    return data.symbols || [];
  } catch (error) {
    console.error("Error fetching symbols from backend:", error);
    return ["RELIANCE", "TCS", "INFY", "HDFCBANK"];
  }
}

export async function runBackendPrediction(symbol: string, horizon: number = 5): Promise<PredictionResponse> {
  const response = await fetch(`${API_BASE_URL}/predict`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ symbol, horizon }),
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.detail || "Failed to generate prediction from backend");
  }

  return response.json();
}
