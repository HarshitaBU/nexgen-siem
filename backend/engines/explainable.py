"""
Explainable AI Engine
Generates human-readable explanations for why a log/alert is risky.
Uses rule-based templates + optional LLM (Anthropic Claude) enhancement.
"""
from typing import Optional
from config import settings

try:
    import anthropic
    _anthropic_available = True
except ImportError:
    _anthropic_available = False


def _build_rule_explanation(log_doc: dict, behavioral: dict, threat_context: dict, risk_score: float) -> tuple[str, float]:
    """Generate rule-based explanation with confidence score."""
    reasons = []
    confidence = 0.5

    severity = log_doc.get("severity", "low")
    outcome = str(log_doc.get("outcome") or "").lower()
    event_type = log_doc.get("event_type", "unknown")
    src_ip = log_doc.get("source_ip", "unknown IP")
    user = log_doc.get("user")

    # Severity rules
    if severity == "critical":
        reasons.append("critical severity event detected")
        confidence += 0.2
    elif severity == "high":
        reasons.append("high severity event")
        confidence += 0.1

    # Outcome rules
    if "fail" in outcome or "denied" in outcome or "rejected" in outcome:
        reasons.append(f"action was {outcome}")
        confidence += 0.1

    # Behavioral rules
    if behavioral.get("is_anomaly"):
        reasons.append(f"unusual behavior detected for entity (anomaly score: {behavioral.get('anomaly_score', 0):.2f})")
        confidence += 0.15
        log_count = behavioral.get("log_count", 0)
        if log_count > 5:
            reasons.append(f"entity has {log_count} total events on record")

    # Threat intel rules
    ip_rep = threat_context.get("ip_reputation", {})
    if ip_rep:
        rep = ip_rep.get("reputation", "clean")
        if rep == "malicious":
            reasons.append(f"source IP {src_ip} is in malicious threat intel database ({ip_rep.get('category', 'threat')})")
            confidence += 0.25
        elif rep == "suspicious":
            reasons.append(f"source IP {src_ip} is flagged as suspicious ({ip_rep.get('category', '')})")
            confidence += 0.15

    # Event type specific
    if event_type == "authentication":
        if "fail" in outcome:
            reasons.append("authentication failure — possible brute force or credential stuffing")
            confidence += 0.1
        if user:
            reasons.append(f"target account: {user}")

    if event_type == "database":
        reasons.append("database access event — potential data exfiltration risk")
        confidence += 0.05

    if not reasons:
        reasons.append(f"event classified as {severity} severity {event_type} activity")

    explanation = " | ".join(r.capitalize() for r in reasons)
    explanation = f"[Risk Score: {risk_score:.0f}/100] {explanation}."

    return explanation, round(min(confidence, 0.99), 2)


async def _llm_explanation(log_doc: dict, behavioral: dict, threat_context: dict, risk_score: float, rule_explanation: str) -> Optional[str]:
    """Use Anthropic Claude to generate a detailed explanation (optional)."""
    if not _anthropic_available or not settings.anthropic_api_key or settings.anthropic_api_key.startswith("your-"):
        return None

    try:
        client = anthropic.AsyncAnthropic(api_key=settings.anthropic_api_key)
        prompt = f"""You are a cybersecurity analyst. Analyze this security event and explain in 2-3 sentences why it is risky.
Be concise, specific, and actionable.

Event:
- Type: {log_doc.get('event_type')}
- Severity: {log_doc.get('severity')}
- Source IP: {log_doc.get('source_ip')}
- User: {log_doc.get('user')}
- Action: {log_doc.get('action')}
- Outcome: {log_doc.get('outcome')}
- Message: {log_doc.get('message', '')[:200]}
- Anomaly Detected: {behavioral.get('is_anomaly')}
- IP Reputation: {threat_context.get('ip_reputation', {}).get('reputation')}
- Risk Score: {risk_score}/100

Rule-based explanation: {rule_explanation}

Provide an improved explanation:"""

        message = await client.messages.create(
            model="claude-sonnet-4-5",
            max_tokens=150,
            messages=[{"role": "user", "content": prompt}],
        )
        return message.content[0].text.strip()
    except Exception:
        return None


async def explain(log_doc: dict, behavioral: dict, threat_context: dict, risk_score: float) -> tuple[str, float]:
    """Generate explanation for a security event. Returns (explanation, confidence)."""
    rule_exp, confidence = _build_rule_explanation(log_doc, behavioral, threat_context, risk_score)

    # Try LLM enhancement
    llm_exp = await _llm_explanation(log_doc, behavioral, threat_context, risk_score, rule_exp)
    if llm_exp:
        return llm_exp, min(confidence + 0.05, 0.99)

    return rule_exp, confidence
