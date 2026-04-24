"""
Adaptive Risk Scoring Engine
Combines behavioral anomaly, threat intel, severity, and history into a composite score.
"""
from typing import Dict, Optional


SEVERITY_BASE = {"low": 10, "medium": 35, "high": 65, "critical": 90}

EVENT_MULTIPLIERS = {
    "authentication": 1.3,
    "network": 1.1,
    "file_access": 1.2,
    "process": 1.15,
    "dns": 1.05,
    "web": 1.0,
    "database": 1.4,
    "system": 1.1,
    "unknown": 0.9,
}

OUTCOME_BONUS = {
    "fail": 20,
    "failed": 20,
    "failure": 20,
    "denied": 15,
    "blocked": 10,
    "rejected": 15,
    "timeout": 5,
}


def compute_risk_score(
    log_doc: dict,
    behavioral: dict,
    threat_context: dict,
    historical_alerts: int = 0,
) -> float:
    """
    Compute a composite 0–100 risk score.

    Weights:
      - Severity base:          30%
      - Behavioral anomaly:     25%
      - Threat intelligence:    25%
      - Outcome/action:         10%
      - Historical context:     10%
    """
    # 1. Severity base score
    severity = log_doc.get("severity", "low")
    base = SEVERITY_BASE.get(severity, 10)

    # 2. Event type multiplier
    event_type = log_doc.get("event_type", "unknown")
    multiplier = EVENT_MULTIPLIERS.get(event_type, 1.0)
    severity_score = min(base * multiplier, 100)

    # 3. Behavioral anomaly contribution (0–100)
    anomaly_score = behavioral.get("anomaly_score", 0.0) * 100
    is_anomaly = behavioral.get("is_anomaly", False)
    if is_anomaly:
        anomaly_score = max(anomaly_score, 60)

    # 4. Threat intel score (0–100)
    threat_score = threat_context.get("threat_score", 0.0)
    is_known_malicious = threat_context.get("is_known_malicious", False)
    if is_known_malicious:
        threat_score = max(threat_score, 80)

    # 5. Outcome bonus
    outcome = str(log_doc.get("outcome") or "").lower()
    outcome_bonus = max(OUTCOME_BONUS.get(kw, 0) for kw in OUTCOME_BONUS if kw in outcome) if outcome else 0

    # 6. Historical penalty (each previous alert adds 2 points, capped)
    history_bonus = min(historical_alerts * 2, 20)

    # Weighted composite
    score = (
        severity_score * 0.25
        + anomaly_score * 0.30
        + threat_score * 0.30
        + outcome_bonus * 0.10
        + history_bonus * 0.05
    )

    # Boost logic for SIEM Visibility
    # If it's known malicious OR highly anomalous, ensure it hits HIGH threshold
    if is_known_malicious and score < 75:
        score = 75 + (score * 0.1)  # Guarantee HIGH
    elif is_anomaly and score < 65:
        score = 65 + (score * 0.1)  # Guarantee at least borderline HIGH/MEDIUM

    return round(min(max(score, 0.0), 100.0), 2)


def classify_risk(score: float) -> str:
    if score > 85:
        return "critical"
    if score > 70:
        return "high"
    if score > 40:
        return "medium"
    return "low"


def should_alert(score: float, is_anomaly: bool, is_known_malicious: bool) -> bool:
    """Determine if an alert should be generated."""
    if is_known_malicious:
        return True
    if score > 70:
        return True
    if is_anomaly and score >= 40:
        return True
    return False
