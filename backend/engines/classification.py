from typing import Dict, Any, Optional
from datetime import datetime, timedelta

async def classify_event(log: Dict[str, Any], db=None) -> Dict[str, Any]:
    """
    Classifies a log event based on type, behavior, and historical context.
    Returns {severity, risk_score, is_anomaly}
    """
    event_type = log.get("event_type", "unknown").lower()
    data_transfer = log.get("data_transfer", 0)
    source_ip = log.get("source_ip")
    geolocation = log.get("geolocation") or log.get("geo")
    
    severity = "low"
    risk_score = 10.0
    is_anomaly = False

    # 1. Base Logic by Event Type
    if "failed_login" in event_type or "login_failure" in event_type:
        severity = "medium"
        risk_score = 45.0
        # Repeated check below
    elif "privilege_escalation" in event_type:
        severity = "critical"
        risk_score = 95.0
    elif "data_exfiltration" in event_type or "exfiltration" in event_type:
        severity = "critical"
        risk_score = 90.0
    elif "port_scan" in event_type:
        severity = "medium"
        risk_score = 50.0
    elif "download" in event_type:
        severity = "low"
        risk_score = 20.0
        if data_transfer > 1024: # 1GB threshold
            severity = "medium"
            risk_score = 55.0

    # 2. Enhancements
    # Data Transfer Threshold
    if data_transfer > 5000: # 5GB high-risk threshold
        risk_score = min(100.0, risk_score + 30.0)
        if risk_score > 85: severity = "critical"
        elif risk_score > 70: severity = "high"

    # Unknown Geolocation
    if geolocation and geolocation.get("country") == "Unknown":
        is_anomaly = True
        risk_score = min(100.0, risk_score + 15.0)

    # Repeated Failed Logins Escalation
    if db and source_ip and ("failed_login" in event_type or "login_failure" in event_type):
        five_mins_ago = datetime.utcnow() - timedelta(minutes=5)
        recent_failures = await db.logs.count_documents({
            "source_ip": source_ip,
            "event_type": {"$regex": "login_failure|failed_login", "$options": "i"},
            "timestamp": {"$gte": five_mins_ago}
        })
        
        if recent_failures >= 5:
            severity = "high"
            risk_score = max(risk_score, 75.0)
        if recent_failures >= 10:
            severity = "critical"
            risk_score = max(risk_score, 90.0)

    # Final Severity sync with score if not already high
    if risk_score > 85: severity = "critical"
    elif risk_score > 70: severity = "high"
    elif risk_score > 40 and severity == "low": severity = "medium"

    return {
        "severity": severity,
        "risk_score": risk_score,
        "is_anomaly": is_anomaly
    }
