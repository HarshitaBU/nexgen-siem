"""
Log Ingestor Pipeline
Orchestrates all engines for each incoming log.
"""
import asyncio
from datetime import datetime
from typing import Optional
from bson import ObjectId

from engines.ingestion import normalize_log
from engines.behavioral import update_profile
from engines.threat_intel import get_threat_context
from engines.risk_scoring import compute_risk_score, classify_risk, should_alert
from engines.explainable import explain
from engines.predictive import update_sequence, predict_next
from engines.attack_graph import update_graph
from engines.classification import classify_event
from websocket_manager import broadcast_log, broadcast_alert
from utils.email_service import trigger_alert_email


def _doc_to_dict(doc) -> dict:
    """Convert MongoDB doc to serializable dict."""
    if doc and "_id" in doc:
        doc["id"] = str(doc.pop("_id"))
    return doc


async def process_log(source: str, fmt: str, payload, source_ip: Optional[str], db) -> dict:
    """Full pipeline: parse → analyze → score → alert → store → broadcast."""

    # 0. Check if IP is blocked
    if source_ip:
        blocked_ip = await db.blocked_ips.find_one({"ip": source_ip})
        if blocked_ip and blocked_ip.get("blocked_until"):
            if datetime.utcnow() < blocked_ip["blocked_until"]:
                print(f"IP BLOCKED (Ignoring): {source_ip}")
                return {"status": "blocked", "ip": source_ip}

    # 1. Normalize
    normalized = normalize_log(source, fmt, payload, source_ip)
    log_doc = normalized.model_dump()
    log_doc["timestamp"] = normalized.timestamp

    # 2. Behavioral analysis
    behavioral = await update_profile(log_doc)
    log_doc["is_anomaly"] = behavioral.get("is_anomaly", False)

    # 3. Threat intelligence
    threat_context = await get_threat_context(log_doc)

    # 4. Classification Enrichment
    classification = await classify_event(log_doc, db)
    log_doc["severity"] = classification["severity"]
    log_doc["risk_score"] = classification["risk_score"]
    log_doc["is_anomaly"] = classification["is_anomaly"] or log_doc.get("is_anomaly", False)

    # 4.5 Historical alert count for this entity
    entity_q = {}
    if log_doc.get("source_ip"):
        entity_q["source_ip"] = log_doc["source_ip"]
    historical = await db.alerts.count_documents(entity_q) if entity_q else 0

    # 5. Risk scoring (Legacy override/refinement)
    risk_score = compute_risk_score(log_doc, behavioral, threat_context, historical)
    severity = classify_risk(risk_score)
    
    # Final check: If classification found a higher risk, we keep it
    if log_doc["risk_score"] > risk_score:
        risk_score = log_doc["risk_score"]
        severity = log_doc["severity"]
    else:
        log_doc["risk_score"] = risk_score
        log_doc["severity"] = severity

    # 6. Prediction
    prediction = predict_next(log_doc)
    update_sequence(log_doc)

    # 7. Explanation (only if risk > 30 to save resources)
    explanation = None
    confidence = 0.5
    if risk_score > 30:
        explanation, confidence = await explain(log_doc, behavioral, threat_context, risk_score)

    # 8. Store log
    result = await db.logs.insert_one(log_doc)
    log_doc["id"] = str(result.inserted_id)

    # 9. Update attack graph
    update_graph(log_doc, risk_score)

    # 10. Generate alert if warranted
    alert_doc = None
    status = "open"
    auto_blocked = False
    
    if source_ip:
        # Check if IP is permanently blocked
        blocked_entry = await db.blocked_ips.find_one({"ip": source_ip})
        if blocked_entry:
            status = "blocked"
            auto_blocked = True

        if severity in ["high", "critical"] and status != "blocked":
            status = "blocked"
            auto_blocked = True
            await db.blocked_ips.update_one(
                {"ip": source_ip},
                {"$set": {"ip": source_ip, "blocked_at": datetime.utcnow(), "reason": "High severity alert"}},
                upsert=True
            )
            print("BLOCKED IP:", source_ip)

    if should_alert(risk_score, behavioral.get("is_anomaly", False), threat_context.get("is_known_malicious", False)):
        title = _build_alert_title(log_doc, behavioral, threat_context)

        alert_doc = {
            "title": title,
            "description": explanation or f"Risk score {risk_score:.0f}/100 on {log_doc.get('event_type')} event",
            "severity": severity,
            "risk_score": risk_score,
            "status": status,
            "source_ip": source_ip,
            "user": log_doc.get("user"),
            "event_type": log_doc.get("event_type"),
            "log_ids": [log_doc["id"]],
            "explanation": explanation,
            "confidence": confidence,
            "timestamp": datetime.utcnow(),
            "auto_blocked": auto_blocked
        }
        
        alert_result = await db.alerts.insert_one(alert_doc)
        alert_doc["id"] = str(alert_result.inserted_id)
        print("ALERT CREATED:", alert_doc["title"])
        
        alert_doc.pop("_id", None)
        await broadcast_alert(alert_doc)
        
        # ONLY send email for HIGH/CRITICAL
        if severity in ["high", "critical"]:
            try:
                users_cursor = db.users.find({}, {"email": 1})
                users = await users_cursor.to_list(length=None)
                user_emails = [u["email"] for u in users if "email" in u and u["email"]]
                trigger_alert_email(alert_doc, user_emails)
            except Exception as e:
                print(f"Error fetching users for email alert: {e}")
                trigger_alert_email(alert_doc)

    # 11. Broadcast log
    broadcast_payload = {k: v for k, v in log_doc.items() if k != "_id"}
    await broadcast_log(broadcast_payload)

    return {"log": log_doc, "alert": alert_doc, "risk_score": risk_score}


def _build_alert_title(log_doc: dict, behavioral: dict, threat_context: dict) -> str:
    event_type = log_doc.get("event_type", "unknown").replace("_", " ").title()
    severity = log_doc.get("severity", "medium").upper()
    src = log_doc.get("source_ip", "unknown source")

    ip_rep = threat_context.get("ip_reputation", {})
    rep = ip_rep.get("reputation", "")

    if rep == "malicious":
        return f"[{severity}] Malicious IP Activity – {event_type} from {src}"
    if behavioral.get("is_anomaly"):
        return f"[{severity}] Behavioral Anomaly – {event_type} from {src}"
    return f"[{severity}] Security Alert – {event_type} from {src}"
