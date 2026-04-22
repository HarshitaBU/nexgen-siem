import pandas as pd
from sklearn.ensemble import IsolationForest

def extract_features(logs_list: list) -> pd.DataFrame:
    features = []
    severity_map = {"low": 1, "medium": 2, "high": 3, "critical": 4}
    
    for log in logs_list:
        score = log.get("risk_score", 0)
        sev_str = str(log.get("severity", "low")).lower()
        sev_num = severity_map.get(sev_str, 1)
        
        # Time feature
        ts = log.get("timestamp")
        hour = 12
        if ts:
            try:
                if isinstance(ts, str):
                    from datetime import datetime
                    dt = datetime.fromisoformat(ts.replace("Z", "+00:00"))
                    hour = dt.hour
                else:
                    hour = ts.hour
            except Exception:
                pass
                
        features.append([score, sev_num, hour])
        
    return pd.DataFrame(features, columns=["risk_score", "severity_num", "hour"])

async def run_predictive_engine(db) -> dict:
    """
    Fetch historical logs and run Isolation Forest anomaly detection.
    """
    # Fetch recent historical logs to build a baseline and detect outliers
    docs = await db.logs.find({}).sort("timestamp", -1).limit(1000).to_list(1000)
    
    if not docs or len(docs) < 10:
        return {
            "total_analyzed": len(docs),
            "anomalies_detected": 0,
            "predicted_anomalies": [],
            "message": "Not enough historical logs to train Isolation Forest."
        }
        
    df = extract_features(docs)
    
    # Train Isolation Forest
    # Contamination defines the expected proportion of outliers (e.g., 5%)
    model = IsolationForest(contamination=0.05, random_state=42)
    model.fit(df)
    
    # Predict anomalies (-1 for anomaly, 1 for normal)
    preds = model.predict(df)
    scores = model.decision_function(df)
    
    anomalies = []
    for i, pred in enumerate(preds):
        if pred == -1:
            log_data = docs[i]
            
            # Map sklearn score to a 0-100 anomaly severity metric
            # lower decision_function value = higher anomaly likelihood
            base_score = float(abs(scores[i]))
            anom_score = min(100.0, base_score * 200) # Scaling for readability
            
            # Generate a possible cause using heuristics
            risk = log_data.get("risk_score", 0)
            sev = log_data.get("severity", "low")
            if risk > 70:
                cause = "High risk score combined with unusual activity timing."
            elif sev in ["critical", "high"]:
                cause = "Rare critical severity event that deviates from baseline."
            else:
                cause = "Unusual behavior pattern compared to standard historical traffic."
                
            anomalies.append({
                "log_id": str(log_data.get("_id") or log_data.get("id")),
                "event_type": log_data.get("event_type", "unknown"),
                "timestamp": str(log_data.get("timestamp", "")),
                "anomaly_score": round(anom_score, 2),
                "possible_cause": cause,
            })
            
    # Sort anomalies from most anomalous to least
    anomalies.sort(key=lambda x: x["anomaly_score"], reverse=True)
    
    # Overall score can be an average of top anomalies
    overall_anomaly_score = 0
    if anomalies:
        overall_anomaly_score = sum([a["anomaly_score"] for a in anomalies]) / len(anomalies)

    return {
        "total_analyzed": len(docs),
        "anomalies_detected": len(anomalies),
        "average_anomaly_score": round(overall_anomaly_score, 2),
        "predicted_anomalies": anomalies
    }
