import React, { useState, useEffect } from "react";
import { fetchSymbols, runBackendPrediction, PredictionResponse } from "../lib/ml/mlApi";

export default function MlLab() {
  const [symbols, setSymbols] = useState<string[]>([]);
  const [selectedSymbol, setSelectedSymbol] = useState<string>("RELIANCE");
  const [horizon, setHorizon] = useState<number>(5);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<PredictionResponse | null>(null);

  useEffect(() => {
    fetchSymbols().then((data) => {
      if (data && data.length > 0) {
        setSymbols(data);
        setSelectedSymbol(data[0]);
      }
    });
  }, []);

  const handleRunModel = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await runBackendPrediction(selectedSymbol, horizon);
      setResult(data);
    } catch (err: any) {
      setError(err.message || "Failed to run prediction");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-bold tracking-tight">MarketLens ML Lab</h1>
        <p className="text-muted-foreground">
          Train and evaluate real machine learning models powered by your Python backend & XGBoost workflow.
        </p>
      </div>

      {/* Controls Card */}
      <div className="p-6 rounded-xl border bg-card text-card-foreground shadow-sm flex flex-wrap gap-4 items-end">
        <div className="flex flex-col gap-2 flex-1 min-w-[200px]">
          <label className="text-sm font-medium">Stock Symbol</label>
          <select
            value={selectedSymbol}
            onChange={(e) => setSelectedSymbol(e.target.value)}
            className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
          >
            {symbols.map((sym) => (
              <option key={sym} value={sym}>
                {sym}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-col gap-2 w-[150px]">
          <label className="text-sm font-medium">Horizon (Days)</label>
          <input
            type="number"
            min="1"
            max="30"
            value={horizon}
            onChange={(e) => setHorizon(Number(e.target.value))}
            className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
        </div>

        <button
          onClick={handleRunModel}
          disabled={loading}
          className="inline-flex items-center justify-center rounded-md text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 bg-primary text-primary-foreground hover:bg-primary/90 h-10 px-6 py-2"
        >
          {loading ? "Training & Predicting..." : "Run ML Model"}
        </button>
      </div>

      {error && (
        <div className="p-4 rounded-lg bg-destructive/10 text-destructive border border-destructive/20 text-sm">
          {error}
        </div>
      )}

      {/* Results Section */}
      {result && (
        <div className="space-y-6">
          {/* Metrics Grid */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="p-6 rounded-xl border bg-card shadow-sm">
              <h3 className="text-sm font-medium text-muted-foreground">Mean Squared Error (MSE)</h3>
              <p className="text-2xl font-bold mt-2">{result.metrics.mse}</p>
            </div>
            <div className="p-6 rounded-xl border bg-card shadow-sm">
              <h3 className="text-sm font-medium text-muted-foreground">Mean Absolute Error (MAE)</h3>
              <p className="text-2xl font-bold mt-2">{result.metrics.mae}</p>
            </div>
            <div className="p-6 rounded-xl border bg-card shadow-sm">
              <h3 className="text-sm font-medium text-muted-foreground">R² Score</h3>
              <p className="text-2xl font-bold mt-2">{result.metrics.r2}</p>
            </div>
          </div>

          {/* Forecast Table / Summary */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="p-6 rounded-xl border bg-card shadow-sm space-y-4">
              <h3 className="text-lg font-semibold">Future Forecast ({result.symbol})</h3>
              <div className="border rounded-md overflow-hidden">
                <table className="w-full text-sm text-left">
                  <thead className="bg-muted text-muted-foreground border-b">
                    <tr>
                      <th className="p-3">Date</th>
                      <th className="p-3 text-right">Predicted Price</th>
                    </tr>
                  </thead>
                  <tbody>
                    {result.forecast.dates.map((date, idx) => (
                      <tr key={date} className="border-b last:border-0">
                        <td className="p-3">{date}</td>
                        <td className="p-3 text-right font-medium">₹{result.forecast.prices[idx]}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="p-6 rounded-xl border bg-card shadow-sm space-y-4">
              <h3 className="text-lg font-semibold">Test Evaluation (Last 10 Actuals vs Predictions)</h3>
              <div className="border rounded-md overflow-hidden">
                <table className="w-full text-sm text-left">
                  <thead className="bg-muted text-muted-foreground border-b">
                    <tr>
                      <th className="p-3">Actual Price</th>
                      <th className="p-3 text-right">Predicted Price</th>
                    </tr>
                  </thead>
                  <tbody>
                    {result.test_actuals.map((actual, idx) => (
                      <tr key={idx} className="border-b last:border-0">
                        <td className="p-3">₹{actual.toFixed(2)}</td>
                        <td className="p-3 text-right font-medium">₹{result.test_predictions[idx]}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}