from fastapi import APIRouter, Depends
from auth import get_current_user
from db import get_db
from engines.predictive_engine import run_predictive_engine

router = APIRouter(prefix="/api/predict", tags=["predictive"])

@router.get("/anomalies")
async def predict_anomalies():
    """
    Run the predictive anomaly detection engine (Isolation Forest)
    on historical logs and return predicted anomalies.
    """
    db = get_db()
    result = await run_predictive_engine(db)
    return result
