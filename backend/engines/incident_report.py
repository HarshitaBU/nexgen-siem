"""
Auto Incident Report Engine
Generates structured incident reports with timeline, attack chain, and NL summary.
"""
from datetime import datetime
from typing import List, Optional
from models.schemas import IncidentReport, Severity
from config import settings

try:
    import anthropic
    _anthropic_available = True
except ImportError:
    _anthropic_available = False


def _severity_from_score(score: float) -> Severity:
    if score >= 80:
        return Severity.critical
    if score >= 60:
        return Severity.high
    if score >= 35:
        return Severity.medium
    return Severity.low


def _rule_based_summary(alerts: List[dict], logs: List[dict]) -> str:
    """Generate a rule-based NL summary when LLM is unavailable."""
    if not alerts:
        return "No alerts found in the specified time range."

    high_sev = [a for a in alerts if a.get("severity") in ["critical", "high"]]
    unique_ips = set(a.get("source_ip") for a in alerts if a.get("source_ip"))
    unique_users = set(a.get("user") for a in alerts if a.get("user"))
    avg_risk = sum(a.get("risk_score", 0) for a in alerts) / len(alerts)

    summary = (
        f"Security incident report covering {len(alerts)} alert(s). "
        f"{len(high_sev)} high/critical severity alert(s) detected. "
    )
    if unique_ips:
        summary += f"Affected source IPs: {', '.join(list(unique_ips)[:5])}. "
    if unique_users:
        summary += f"Affected accounts: {', '.join(list(unique_users)[:5])}. "
    summary += f"Average risk score: {avg_risk:.1f}/100. "

    event_types = {}
    for a in alerts:
        et = a.get("event_type", "unknown")
        event_types[et] = event_types.get(et, 0) + 1
    top_event = max(event_types, key=event_types.get) if event_types else "mixed"
    summary += f"Primary activity: {top_event}. "
    summary += "Recommend immediate investigation and containment of identified threat actors."

    return summary


async def _llm_summary(alerts: List[dict], logs: List[dict]) -> Optional[str]:
    """Use Claude to generate an NL summary."""
    if not _anthropic_available or not settings.anthropic_api_key or settings.anthropic_api_key.startswith("your-"):
        return None
    try:
        client = anthropic.AsyncAnthropic(api_key=settings.anthropic_api_key)
        alert_summary = []
        for a in alerts[:5]:
            alert_summary.append(
                f"- {a.get('title','Alert')} | Severity: {a.get('severity')} | Risk: {a.get('risk_score',0):.0f}/100 | {a.get('description','')}"
            )

        prompt = f"""You are a senior SOC analyst. Generate a concise 3-4 sentence incident report summary.

Alerts detected ({len(alerts)} total):
{chr(10).join(alert_summary)}

Include: attack type, scope, severity, and recommended immediate actions. Be professional and specific."""

        message = await client.messages.create(
            model="claude-sonnet-4-5",
            max_tokens=200,
            messages=[{"role": "user", "content": prompt}],
        )
        return message.content[0].text.strip()
    except Exception:
        return None


async def generate_report(alerts: List[dict], logs: List[dict], title: Optional[str] = None) -> IncidentReport:
    """Generate a full incident report from alerts and logs."""
    if not alerts:
        return IncidentReport(
            title=title or "Empty Incident Report",
            summary="No alerts provided for report generation.",
            severity=Severity.low,
            risk_score=0.0,
        )

    # Timeline: sort by timestamp
    timeline = []
    for a in sorted(alerts, key=lambda x: x.get("timestamp", "")):
        timeline.append({
            "time": a.get("timestamp", datetime.utcnow().isoformat()),
            "event": a.get("title", "Alert"),
            "severity": a.get("severity", "low"),
            "risk_score": a.get("risk_score", 0),
            "source_ip": a.get("source_ip"),
            "user": a.get("user"),
        })

    # Attack chain from predicted stages
    attack_chain = []
    seen = set()
    for a in alerts:
        stage = a.get("predicted_next") or a.get("event_type")
        if stage and stage not in seen:
            attack_chain.append(stage)
            seen.add(stage)

    # Affected entities
    affected = set()
    for a in alerts:
        if a.get("source_ip"):
            affected.add(a["source_ip"])
        if a.get("user"):
            affected.add(a["user"])

    # Max risk
    max_risk = max((a.get("risk_score", 0) for a in alerts), default=0.0)
    severity = _severity_from_score(max_risk)

    # Recommendations
    recommendations = [
        "Isolate affected hosts from network immediately",
        "Reset credentials for all compromised user accounts",
        "Review and update firewall rules for identified threat IPs",
        "Collect forensic evidence before remediation",
        "Notify security leadership and initiate incident response plan",
    ]
    if any(a.get("event_type") == "authentication" for a in alerts):
        recommendations.append("Enable MFA for all privileged accounts")
    if any(a.get("event_type") == "exfiltration" for a in alerts):
        recommendations.append("Check DLP systems and review data access logs")

    # Summary
    llm_sum = await _llm_summary(alerts, logs)
    summary = llm_sum or _rule_based_summary(alerts, logs)

    return IncidentReport(
        title=title or f"Incident Report – {datetime.utcnow().strftime('%Y-%m-%d %H:%M')} UTC",
        summary=summary,
        timeline=timeline,
        attack_chain=attack_chain,
        affected_entities=list(affected),
        severity=severity,
        risk_score=round(max_risk, 2),
        recommendations=recommendations,
    )
