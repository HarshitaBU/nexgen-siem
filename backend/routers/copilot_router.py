from fastapi import APIRouter, Depends, HTTPException
from auth import get_current_user
from db import get_db
from models.schemas import CopilotQuery, CopilotResponse
from engines.copilot import ask
from engines.gemini_service import gemini_ask
import json

router = APIRouter(prefix="/api/copilot", tags=["copilot"])


@router.post("/ask", response_model=CopilotResponse)
async def copilot_ask(body: CopilotQuery, current_user=Depends(get_current_user)):
    """Ask the AI Security Copilot a question."""
    db = get_db()
    result = await ask(question=body.question, context=body.context, db=db)
    return CopilotResponse(
        answer=result.get("answer", ""),
        actions=result.get("actions", []),
        confidence=result.get("confidence", 0.65),
        sources=result.get("sources", ["SIEM Rule Engine", "MITRE ATT&CK"]),
    )


@router.post("/analyze")
async def copilot_analyze(current_user=Depends(get_current_user)):
    """
    Real-time intelligence endpoint.
    Gathers full SIEM context (logs, alerts, risk summary, top entities)
    and sends it to Gemini for deep analysis.
    """
    db = get_db()

    # 1. Gather logs
    logs_cursor = db.logs.find({}).sort("timestamp", -1).limit(50)
    logs = []
    async for doc in logs_cursor:
        doc["_id"] = str(doc["_id"])
        logs.append(doc)

    # 2. Gather active alerts
    alerts_cursor = db.alerts.find({"status": "open"}).sort("timestamp", -1).limit(20)
    alerts = []
    async for doc in alerts_cursor:
        doc["_id"] = str(doc["_id"])
        alerts.append(doc)

    # 3. Compute risk summary
    risk_scores = [l.get("risk_score", 0) for l in logs if l.get("risk_score")]
    avg_risk = sum(risk_scores) / len(risk_scores) if risk_scores else 0
    recent_20 = risk_scores[:20]
    prev_20 = risk_scores[20:40]
    recent_avg = sum(recent_20) / len(recent_20) if recent_20 else 0
    prev_avg = sum(prev_20) / len(prev_20) if prev_20 else 0
    trend = "increasing" if recent_avg >= prev_avg else "decreasing"

    # 4. Top entities by risk
    entity_scores = {}
    for l in logs:
        ip = l.get("source_ip")
        if ip:
            entity_scores[ip] = max(entity_scores.get(ip, 0), l.get("risk_score", 0))
    top_entities = sorted(entity_scores.items(), key=lambda x: x[1], reverse=True)[:5]
    top_entities_list = [{"ip": ip, "max_risk": score} for ip, score in top_entities]

    # 5. Alert stats
    total_open = await db.alerts.count_documents({"status": "open"})
    critical_open = await db.alerts.count_documents({"severity": "critical", "status": "open"})
    high_open = await db.alerts.count_documents({"severity": "high", "status": "open"})

    # 6. Build full context
    context = {
        "logs_analyzed": len(logs),
        "sample_logs": [
            {
                "source_ip": l.get("source_ip"),
                "event_type": l.get("event_type"),
                "risk_score": l.get("risk_score"),
                "severity": l.get("severity"),
                "user": l.get("user"),
                "timestamp": str(l.get("timestamp", "")),
            }
            for l in logs[:30]
        ],
        "active_alerts": [
            {
                "title": a.get("title"),
                "severity": a.get("severity"),
                "risk_score": a.get("risk_score"),
                "source_ip": a.get("source_ip"),
                "event_type": a.get("event_type"),
            }
            for a in alerts[:10]
        ],
        "risk_summary": {
            "average_risk": round(avg_risk, 2),
            "trend": trend,
            "total_open_alerts": total_open,
            "critical_alerts": critical_open,
            "high_alerts": high_open,
        },
        "top_entities": top_entities_list,
    }

    system_stats = {
        "total_logs": await db.logs.count_documents({}),
        "open_alerts": total_open,
        "critical_alerts": critical_open,
    }

    # 7. Send to Gemini
    question = (
        "Analyze the full SIEM context below. Provide:\n"
        "1. Overall risk assessment\n"
        "2. The most likely next attack\n"
        "3. Top 4 recommended mitigation actions with priority (high/medium/low)\n"
        "4. Immediate actions for the SOC team\n"
        "5. Explanation of the current threat landscape in simple terms"
    )

    result = await gemini_ask(question, context, system_stats)

    if not result:
        # Fallback
        result = {
            "answer": f"System has {total_open} open alerts ({critical_open} critical). Average risk score: {avg_risk:.1f}/100, trend: {trend}.",
            "actions": [
                "Investigate critical alerts immediately",
                "Block top risky IPs at the firewall",
                "Enable enhanced monitoring on high-risk entities",
                "Review authentication logs for anomalies",
            ],
            "confidence": 0.70,
            "sources": ["SIEM Metrics"],
        }

    return {
        "answer": result.get("answer", ""),
        "actions": result.get("actions", []),
        "confidence": result.get("confidence", 0.65),
        "sources": result.get("sources", ["Gemini AI"]),
        "context_summary": {
            "logs_analyzed": len(logs),
            "open_alerts": total_open,
            "critical_alerts": critical_open,
            "avg_risk": round(avg_risk, 2),
            "trend": trend,
            "top_entities": top_entities_list,
        },
    }


@router.get("/suggested-queries")
async def suggested_queries(_=Depends(get_current_user)):
    """Return a list of suggested queries for the copilot UI."""
    return {
        "queries": [
            "What should I do about brute force attacks?",
            "How do I respond to lateral movement?",
            "What are my top threats right now?",
            "How do I stop data exfiltration?",
            "What does this alert mean?",
            "Is my network safe?",
            "What should I prioritize today?",
            "How do I investigate a ransomware alert?",
            "Which IPs are most dangerous?",
            "What are the MITRE TTPs in my alerts?",
        ]
    }
