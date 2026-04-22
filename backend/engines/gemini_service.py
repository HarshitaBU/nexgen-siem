"""
Gemini AI Service
Advanced cybersecurity SIEM AI assistant powered by Google Generative AI (Gemini).
"""
import json
import re
from typing import Optional, Dict, Any
from config import settings

try:
    import google.generativeai as genai
    _gemini_available = True
except ImportError:
    _gemini_available = False

SYSTEM_PROMPT = """You are a cybersecurity SIEM AI assistant.

You MUST analyze logs and predict the next attack.

STRICT RULES:
- Do NOT give generic advice
- Use actual log data
- Mention IP, user, patterns
- Predict NEXT attack (not describe current)

OUTPUT FORMAT:

Based on analysis of recent logs:

Predicted Next Attack:
<attack>

Reason:
- <pattern>
- <behavior>
- <risk trend>

Affected Entity:
User: <user>
IP: <ip>

Confidence: <0-100%>

Recommended Actions:
1. <action>
2. <action>
3. <action>

Potential Impact:
<impact>

If logs are missing or unclear, infer the most probable attack using patterns."""


def _parse_structured_response(text: str) -> dict:
    """Parse the advanced structured response from Gemini into a clean dict."""
    answer_parts = []
    actions = []
    confidence = 0.85

    lines = text.split("\n")
    section = None

    for line in lines:
        stripped = line.strip()
        low = stripped.lower()

        # Detect sections
        if low.startswith("predicted next attack:"):
            section = "attack"
            val = stripped.split(":", 1)[1].strip()
            if val:
                answer_parts.append(f"Predicted Next Attack: {val}")
            continue
        elif low.startswith("reason:"):
            section = "reason"
            continue
        elif low.startswith("affected entity:"):
            section = "entity"
            continue
        elif low.startswith("confidence:"):
            section = None
            # Extract percentage
            match = re.search(r'(\d+)', stripped)
            if match:
                confidence = int(match.group(1)) / 100.0
            continue
        elif low.startswith("recommended actions:"):
            section = "actions"
            continue
        elif low.startswith("potential impact:"):
            section = "impact"
            val = stripped.split(":", 1)[1].strip()
            if val:
                answer_parts.append(f"Potential Impact: {val}")
            continue
        elif low.startswith("based on analysis"):
            continue

        # Collect content per section
        if not stripped:
            continue

        if section == "attack":
            answer_parts.append(f"Predicted Next Attack: {stripped}")
            section = None
        elif section == "reason":
            if stripped.startswith("-") or stripped.startswith("*"):
                reason_text = stripped.lstrip("-* ").strip()
                if reason_text:
                    answer_parts.append(f"• {reason_text}")
            elif stripped:
                answer_parts.append(f"• {stripped}")
        elif section == "entity":
            answer_parts.append(stripped)
        elif section == "actions":
            # Strip leading numbers like "1." or "1)"
            action_text = re.sub(r'^[\d]+[.)]\s*', '', stripped).strip()
            if action_text.startswith("-") or action_text.startswith("*"):
                action_text = action_text.lstrip("-* ").strip()
            if action_text:
                actions.append(action_text)
        elif section == "impact":
            answer_parts.append(f"Potential Impact: {stripped}")
            section = None

    answer = "\n".join(answer_parts) if answer_parts else text[:500]

    return {
        "answer": answer,
        "actions": actions if actions else [
            "Review security logs for the identified entity",
            "Update firewall rules to block suspicious traffic",
            "Enable enhanced monitoring for the affected systems",
            "Escalate to SOC Tier-2 for deeper investigation",
        ],
        "confidence": min(max(confidence, 0.0), 1.0),
        "sources": ["Gemini AI", "SIEM Log Analysis", "MITRE ATT&CK"],
    }


async def gemini_ask(question: str, context: Optional[Any] = None, system_stats: Optional[Dict] = None) -> dict:
    """
    Send a question to Google Gemini and return a structured answer.
    Falls back to None if Gemini is not available or fails.
    """
    if not _gemini_available:
        print("⚠️  google-generativeai package not installed.")
        return None

    api_key = settings.gemini_api_key
    if not api_key or api_key.startswith("your-"):
        print("⚠️  GEMINI_API_KEY not configured.")
        return None

    try:
        genai.configure(api_key=api_key)
        model = genai.GenerativeModel("gemini-2.0-flash")

        # Build the context string from logs
        ctx_str = ""
        if context:
            try:
                ctx_str = json.dumps(context, default=str)[:4000]
            except Exception:
                ctx_str = str(context)[:4000]

        stats_str = ""
        if system_stats:
            stats_str = f"\n\nCurrent SIEM Statistics:\n- Total logs analyzed: {system_stats.get('total_logs', 'N/A')}\n- Open alerts: {system_stats.get('open_alerts', 'N/A')}\n- Critical alerts: {system_stats.get('critical_alerts', 'N/A')}"

        full_prompt = f"""{SYSTEM_PROMPT}

ANALYST QUESTION: {question}

LOG DATA:
{ctx_str if ctx_str else "No specific log data provided. Answer based on the question and general cybersecurity expertise."}
{stats_str}"""

        response = model.generate_content(full_prompt)
        text = response.text.strip()

        # Parse the structured response
        return _parse_structured_response(text)

    except Exception as e:
        print(f"❌ Gemini API error: {e}")
        return None
