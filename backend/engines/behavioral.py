"""
Behavioral Profiling Engine
Uses IsolationForest to detect anomalies from per-entity feature baselines.
Tracks user/IP/device behavior over time.
"""
import asyncio
import numpy as np
from datetime import datetime, timedelta
from typing import Dict, List, Optional, Tuple
from collections import defaultdict
from sklearn.ensemble import IsolationForest
from sklearn.preprocessing import StandardScaler
import pickle
import json


# In-memory entity profiles { entity_id -> profile }
_profiles: Dict[str, dict] = {}
_models: Dict[str, IsolationForest] = {}
_scalers: Dict[str, StandardScaler] = {}

MIN_SAMPLES = 10  # Minimum logs before training a model


def _entity_key(source_ip: Optional[str], user: Optional[str]) -> str:
    return f"ip:{source_ip}" if source_ip else f"user:{user or 'unknown'}"


def _extract_features(log_doc: dict) -> np.ndarray:
    """Extract numeric feature vector from a normalized log document."""
    now = datetime.utcnow()
    ts = log_doc.get("timestamp", now)
    if isinstance(ts, str):
        try:
            ts = datetime.fromisoformat(ts.replace("Z", "+00:00"))
        except Exception:
            ts = now

    hour = ts.hour
    dow = ts.weekday()

    severity_map = {"low": 0, "medium": 1, "high": 2, "critical": 3}
    severity = severity_map.get(log_doc.get("severity", "low"), 0)

    event_map = {
        "authentication": 0, "network": 1, "file_access": 2,
        "process": 3, "dns": 4, "web": 5, "database": 6, "system": 7, "unknown": 8
    }
    event_type = event_map.get(log_doc.get("event_type", "unknown"), 8)

    outcome_fail = 1 if str(log_doc.get("outcome", "")).lower() in ["fail", "failure", "failed", "denied", "blocked"] else 0

    # Encode source IP as numeric (last octet)
    src_ip = log_doc.get("source_ip") or ""
    try:
        last_octet = int(src_ip.split(".")[-1]) if src_ip and "." in src_ip else 0
    except Exception:
        last_octet = 0

    return np.array([hour, dow, severity, event_type, outcome_fail, last_octet], dtype=float)


async def update_profile(log_doc: dict) -> dict:
    """Update entity profile with new log. Returns anomaly info."""
    entity_id = _entity_key(log_doc.get("source_ip"), log_doc.get("user"))

    if entity_id not in _profiles:
        _profiles[entity_id] = {
            "entity_id": entity_id,
            "log_count": 0,
            "feature_history": [],
            "last_seen": None,
            "first_seen": None,
            "severity_counts": defaultdict(int),
            "event_type_counts": defaultdict(int),
            "hourly_activity": defaultdict(int),
            "anomaly_count": 0,
        }

    profile = _profiles[entity_id]
    features = _extract_features(log_doc)
    profile["feature_history"].append(features.tolist())
    profile["log_count"] += 1
    profile["last_seen"] = datetime.utcnow().isoformat()
    if not profile["first_seen"]:
        profile["first_seen"] = datetime.utcnow().isoformat()
    profile["severity_counts"][log_doc.get("severity", "low")] += 1
    profile["event_type_counts"][log_doc.get("event_type", "unknown")] += 1
    profile["hourly_activity"][str(datetime.utcnow().hour)] += 1

    # Keep only last 500 samples
    if len(profile["feature_history"]) > 500:
        profile["feature_history"] = profile["feature_history"][-500:]

    is_anomaly = False
    anomaly_score = 0.0

    n_samples = len(profile["feature_history"])

    if n_samples >= MIN_SAMPLES:
        X = np.array(profile["feature_history"])
        try:
            # (Re)train model periodically
            if entity_id not in _models or n_samples % 50 == 0:
                scaler = StandardScaler()
                X_scaled = scaler.fit_transform(X)
                model = IsolationForest(
                    n_estimators=100,
                    contamination=0.05,
                    random_state=42,
                    n_jobs=-1,
                )
                model.fit(X_scaled)
                _models[entity_id] = model
                _scalers[entity_id] = scaler

            scaler = _scalers[entity_id]
            model = _models[entity_id]
            x_scaled = scaler.transform(features.reshape(1, -1))
            prediction = model.predict(x_scaled)[0]  # -1 = anomaly, 1 = normal
            score = model.decision_function(x_scaled)[0]
            anomaly_score = float(-score)  # Higher = more anomalous
            is_anomaly = prediction == -1
            if is_anomaly:
                profile["anomaly_count"] += 1
        except Exception as e:
            pass

    return {
        "entity_id": entity_id,
        "is_anomaly": is_anomaly,
        "anomaly_score": round(anomaly_score, 4),
        "log_count": profile["log_count"],
    }


def get_profile(entity_id: str) -> Optional[dict]:
    return _profiles.get(entity_id)


def get_all_profiles() -> List[dict]:
    result = []
    for eid, p in _profiles.items():
        summary = {
            "entity_id": eid,
            "log_count": p["log_count"],
            "anomaly_count": p["anomaly_count"],
            "last_seen": p["last_seen"],
            "first_seen": p["first_seen"],
            "severity_counts": dict(p["severity_counts"]),
            "event_type_counts": dict(p["event_type_counts"]),
            "top_hours": dict(sorted(p["hourly_activity"].items(), key=lambda x: -x[1])[:5]),
        }
        result.append(summary)
    return result
