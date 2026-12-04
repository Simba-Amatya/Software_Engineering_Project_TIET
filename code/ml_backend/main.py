from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from ml_service import run_prediction_pipeline, get_available_symbols

app = FastAPI(title="MarketLens ML API")

# Enable CORS for React frontend
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

class PredictionRequest(BaseModel):
    symbol: str
    horizon: int = 5

@app.get("/health")
def health():
    return {
        "status": "ok",
        "service": "MarketLens ML API",
    }

@app.get("/symbols")
def get_symbols():
    try:
        symbols = get_available_symbols()
        return {"symbols": symbols}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/predict")
def predict_stock(request: PredictionRequest):
    try:
        result = run_prediction_pipeline(request.symbol, request.horizon)
        return result
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))