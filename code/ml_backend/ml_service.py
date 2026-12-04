import os
import pandas as pd
import numpy as np
from sklearn.model_selection import train_test_split
from sklearn.metrics import mean_squared_error, mean_absolute_error, r2_score
from xgboost import XGBRegressor

# Path to the dataset extracted from your bundle
DATA_PATH = os.path.join(os.path.dirname(__file__), "notebooks", "nifty500_stocks.csv")

def load_stock_data():
    if not os.path.exists(DATA_PATH):
        raise FileNotFoundError(f"Dataset not found at {DATA_PATH}. Please ensure nifty500_stocks.csv is in ml_backend/notebooks/")
    df = pd.read_csv(DATA_PATH)
    return df

def get_available_symbols():
    try:
        df = load_stock_data()
        symbol_col = next((col for col in ['Symbol', 'ticker', 'SYMBOL'] if col in df.columns), None)
        if symbol_col:
            return sorted(df[symbol_col].dropna().unique().tolist())
        return []
    except Exception as e:
        print(f"Error loading symbols: {e}")
        return ["RELIANCE", "TCS", "INFY", "HDFCBANK"]

def run_prediction_pipeline(symbol: str, horizon: int = 5):
    """
    Runs feature engineering, model training/prediction for the specified stock symbol.
    """
    df = load_stock_data()
    
    # Robust column lookup using safe generators
    symbol_col = next((col for col in ['Symbol', 'ticker', 'SYMBOL'] if col in df.columns), None)
    date_col = next((col for col in ['Date', 'date', 'DATE'] if col in df.columns), None)
    close_col = next((col for col in ['Close', 'close', 'CLOSE'] if col in df.columns), None)
    
    if not symbol_col or not close_col:
        raise ValueError("Dataset columns do not match expected stock schema.")

    # Filter data for the requested stock
    stock_df = df[df[symbol_col].astype(str).str.upper() == symbol.upper()].copy()
    
    if stock_df.empty:
        # Fallback if symbol not found, take first available symbol
        available = df[symbol_col].dropna().unique()
        if len(available) > 0:
            symbol = available[0]
            stock_df = df[df[symbol_col] == symbol].copy()
        else:
            raise ValueError(f"Stock symbol '{symbol}' not found in dataset.")

    if date_col and date_col in stock_df.columns:
        stock_df[date_col] = pd.to_datetime(stock_df[date_col])
        stock_df = stock_df.sort_values(by=date_col)

    stock_df = stock_df.reset_index(drop=True)

    # Feature Engineering (Matching notebook logic: lags, rolling averages)
    stock_df['Lag_1'] = stock_df[close_col].shift(1)
    stock_df['Lag_2'] = stock_df[close_col].shift(2)
    stock_df['Rolling_Mean_5'] = stock_df[close_col].rolling(window=5).mean()
    stock_df['Rolling_Std_5'] = stock_df[close_col].rolling(window=5).std()
    stock_df['Daily_Return'] = stock_df[close_col].pct_change()

    stock_df = stock_df.dropna().reset_index(drop=True)

    feature_cols = ['Lag_1', 'Lag_2', 'Rolling_Mean_5', 'Rolling_Std_5', 'Daily_Return']
    if 'Volume' in stock_df.columns:
        stock_df['Volume_Lag_1'] = stock_df['Volume'].shift(1)
        feature_cols.append('Volume_Lag_1')
        stock_df = stock_df.dropna().reset_index(drop=True)

    X = stock_df[feature_cols]
    y = stock_df[close_col]

    if len(X) < 15:
        raise ValueError(f"Not enough historical data points for {symbol} to train model.")

    # Chronological Train/Test Split
    X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.2, shuffle=False)

    # Train XGBoost Model (as used in notebook)
    model = XGBRegressor(n_estimators=100, learning_rate=0.05, random_state=42)
    model.fit(X_train, y_train)

    # Predictions & Metrics
    y_pred_test = model.predict(X_test)
    
    mse = float(mean_squared_error(y_test, y_pred_test))
    mae = float(mean_absolute_error(y_test, y_pred_test))
    r2 = float(r2_score(y_test, y_pred_test))

    # Future forecast generation
    last_row = X.iloc[[-1]].copy()
    future_preds = []
    
    for i in range(horizon):
        pred = float(model.predict(last_row)[0])
        future_preds.append(pred)
        # Update lag for multi-step rollout
        last_row['Lag_2'] = last_row['Lag_1']
        last_row['Lag_1'] = pred

    dates = []
    if date_col:
        last_date = stock_df[date_col].iloc[-1]
        future_dates = pd.bdate_range(start=last_date, periods=horizon + 1)[1:]
        dates = [d.strftime('%Y-%m-%d') for d in future_dates]
    else:
        dates = [f"Day +{i+1}" for i in range(horizon)]

    return {
        "symbol": symbol,
        "metrics": {
            "mse": round(mse, 4),
            "mae": round(mae, 4),
            "r2": round(r2, 4)
        },
        "test_actuals": y_test.tail(10).tolist(),
        "test_predictions": [round(float(p), 2) for p in y_pred_test[-10:]],
        "forecast": {
            "dates": dates,
            "prices": [round(float(p), 2) for p in future_preds]
        }
    }