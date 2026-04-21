"""
AI Security Copilot Engine
Answers natural language security questions with context-aware recommended actions.
"""
from typing import Optional, List, Dict, Any
from config import settings

try:
    import anthropic
    _anthropic_available = True
except ImportError:
    _anthropic_available = False

RULE_RESPONSES = {
    "brute force": {
        "answer": "A brute force attack is detected — multiple failed authentication attempts from the same source.",
        "actions": [
            "Block the source IP at the firewall",
            "Temporarily lock the targeted user account",
            "Enable account lockout policy after N failed attempts",
            "Enable MFA for all user accounts",
            "Review authentication logs for successful logins after failures",
        ],
        "confidence": 0.88,
    },
    "lateral movement": {
        "answer": "Lateral movement indicates the attacker has moved within the network after initial compromise.",
        "actions": [
            "Isolate compromised hosts via network segmentation",
            "Revoke active sessions and credentials of affected accounts",
            "Scan all internal hosts for indicators of compromise",
            "Review SMB, RDP, and SSH access logs across the network",
            "Deploy deception assets (honeypots) to detect further movement",
        ],
        "confidence": 0.85,
    },
    "data exfiltration": {
        "answer": "Potential data exfiltration detected — abnormal large data transfers to external destinations.",
        "actions": [
            "Block outbound connections to the suspicious destination",
            "Review DLP (Data Loss Prevention) alerts and policies",
            "Identify all data accessed by the compromised account",
            "Preserve network flow logs for forensic analysis",
            "Notify data protection officer and legal team",
        ],
        "confidence": 0.87,
    },
    "ransomware": {
        "answer": "Ransomware behavior detected — rapid file encryption activities observed.",
        "actions": [
            "IMMEDIATELY isolate affected hosts from the network",
            "Disable file sharing and mapped network drives",
            "Initiate backup restoration procedures",
            "Preserve memory dumps before system isolation",
            "Engage incident response team and notify management",
        ],
        "confidence": 0.95,
    },
    "malicious ip": {
        "answer": "Connection attempt from a known malicious IP address has been detected.",
        "actions": [
            "Block the IP at your perimeter firewall",
            "Add to threat intelligence blocklist",
            "Review all historical connections from this IP",
            "Check if any internal systems communicated with this IP recently",
        ],
        "confidence": 0.9,
    },
}


def _rule_based_response(question: str, context: Optional[Dict] = None) -> dict:
    """Return a rule-based security recommendation."""
    q_lower = question.lower()

    for keyword, response in RULE_RESPONSES.items():
        if keyword in q_lower:
            return response

    # Generic response
    actions = [
        "Review recent security logs for unusual activity",
        "Verify system configurations against your security baseline",
        "Ensure all systems are patched and up to date",
        "Run a vulnerability scan on affected systems",
        "Escalate to tier-2 SOC analyst for deeper investigation",
    ]
    if context:
        if context.get("high_risk_alerts"):
            actions.insert(0, f"Prioritize investigation of {context['high_risk_alerts']} high-risk active alerts")

    return {
        "answer": "Based on your query and current system context, here are the recommended security actions.",
        "actions": actions,
        "confidence": 0.65,
    }


async def _llm_response(question: str, context: Optional[Dict], system_stats: Dict) -> Optional[dict]:
    """Use Claude for contextual security advice."""
    if not _anthropic_available or not settings.anthropic_api_key or settings.anthropic_api_key.startswith("your-"):
        return None

    try:
        client = anthropic.AsyncAnthropic(api_key=settings.anthropic_api_key)
        ctx_str = ""
        if context:
            ctx_str = f"\nContext: {context}"
        stats_str = f"\nSystem stats: {system_stats}"

        prompt = f"""You are an expert AI Security Copilot for a SIEM system. Answer the analyst's question concisely.

Question: {question}{ctx_str}{stats_str}

Respond with:
1. A direct 2-sentence answer
2. 3-5 specific actionable steps

Format: 
ANSWER: <your answer>
ACTIONS:
- <action 1>
- <action 2>
- <action 3>"""

        message = await client.messages.create(
            model="claude-sonnet-4-5",
            max_tokens=300,
            messages=[{"role": "user", "content": prompt}],
        )
        text = message.content[0].text.strip()
        lines = text.split("\n")
        answer = ""
        actions = []
        in_actions = False
        for line in lines:
            if line.startswith("ANSWER:"):
                answer = line.replace("ANSWER:", "").strip()
            elif line.startswith("ACTIONS:"):
                in_actions = True
            elif in_actions and line.strip().startswith("-"):
                actions.append(line.strip().lstrip("- "))

        if answer:
            return {"answer": answer, "actions": actions, "confidence": 0.92}
        return None
    except Exception:
        return None


async def ask(question: str, context: Optional[Dict], db) -> dict:
    """Process a copilot question and return recommendations."""
    # Get system stats for context
    system_stats = {}
    try:
        total_logs = await db.logs.count_documents({})
        open_alerts = await db.alerts.count_documents({"status": "open"})
        critical_alerts = await db.alerts.count_documents({"severity": "critical", "status": "open"})
        system_stats = {
            "total_logs": total_logs,
            "open_alerts": open_alerts,
            "critical_alerts": critical_alerts,
        }
        if context:
            context["high_risk_alerts"] = critical_alerts
    except Exception:
        pass

    # Try LLM first
    llm_resp = await _llm_response(question, context, system_stats)
    if llm_resp:
        return llm_resp

    # Fallback to rule-based
    return _rule_based_response(question, context)
