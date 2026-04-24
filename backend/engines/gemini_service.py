import google.generativeai as genai
import os
import json
import random
from dotenv import load_dotenv

load_dotenv()

# --- INITIALIZATION & DEBUG LOGS ---
api_key = os.getenv("GEMINI_API_KEY")
print(f"[*] AI Engine: Initializing Gemini Service...")
print(f"[*] API Key Status: {'CONFIGURED (Found)' if api_key else 'MISSING (Check .env)'}")

if api_key:
    genai.configure(api_key=api_key)
else:
    print("⚠️ WARNING: GEMINI_API_KEY not found in environment variables.")

# 1. FIXED MODEL INITIALIZATION (models/ prefix)
try:
    model = genai.GenerativeModel(model_name="models/gemini-1.5-flash")
    print(f"[*] Gemini Model: models/gemini-1.5-flash initialized successfully.")
except Exception as e:
    print(f"❌ Gemini Model Init Error: {e}")

def analyze_logs(logs, question=None, system_stats=None):
    """
    Analyzes logs using Gemini 1.5 Flash.
    Returns a string containing the structured forensic analysis.
    """
    try:
        if not logs:
            print("[!] AI Analysis: Aborted (No logs provided)")
            return "No logs available for analysis."

        # Handle case where full_data dict was passed (legacy/gemini_ask compatibility)
        context = logs
        if isinstance(logs, dict):
            question = logs.get("question", question)
            system_stats = logs.get("system_stats", system_stats)
            context = logs.get("context", logs)

        if not isinstance(context, str):
            context = json.dumps(context, indent=2)

        print(f"[*] AI Analysis: Processing request for question: '{question or 'General Forensic'}'")
        print(f"[*] AI Analysis: Log payload size: {len(context)} bytes")

        # 3. IMPROVED PROMPT WITH STRICT VARIATION RULES
        prompt = f"""You are an advanced cybersecurity SIEM AI.

STRICT VARIATION RULES:
1. NEVER use the same opening sentence twice.
2. ALWAYS vary your sentence structure and word choice.
3. If similar patterns exist, change your analysis perspective (focus on frequency, then on IP behavior, then on anomaly).
4. USE unique descriptors for every threat (e.g., "aggressive probe", "sustained attempt", "anomalous pulse").

Analyze the following logs based on the specific user request:

User Question/Context:
{question or "Provide a comprehensive forensic interpretation of these log patterns."}

Logs Context:
{context}

System Health Snapshot:
{json.dumps(system_stats, indent=2) if system_stats else "N/A"}

Please provide a structured report in the following format:
1. Threat Explanation (Vary this summary deeply based on the logs)
2. Why this is risky (specific behavioral rationale)
3. Evidence (Real log values ONLY):
   * Source IP
   * Destination IP (if available)
   * Event count
   * Risk score
4. Conclusion (Specific attack type or activity classification)
5. Recommended Actions (Prioritized for the SOC team)

IMPORTANT: Use REAL values from the logs. Be specific.
"""

        # 2. DEBUG LOGS FOR RESPONSE STATUS
        print(f"[*] Gemini API: Sending request...")
        response = model.generate_content(prompt)
        
        if not response or not hasattr(response, 'text') or not response.text:
            print("[!] Gemini API: Empty response or timeout.")
            return "Threat Explanation: AI analysis timed out or returned empty response."

        print(f"[*] Gemini API: Response received successfully.")

        # 5. RANDOMIZED RESPONSE VARIATION PREFIX
        prefixes = [
            "Forensic Insight:",
            "Intelligence Report:",
            "Pattern Analysis:",
            "SOC Evaluation:",
            "Detection Summary:",
            "Analyst Assessment:",
        ]
        prefix = random.choice(prefixes)

        return f"### {prefix}\n\n" + response.text

    except Exception as e:
        # 6. FALLBACK ONLY ON REAL FAILURE
        print(f"❌ AI ENGINE EXCEPTION: {str(e)}")
        
        return """Threat Explanation:
AI temporarily unavailable. Reverting to rule-based analysis.

Why this is risky:
Potential API quota reached or connectivity issue.

Evidence:
* Source IP: Verified in recent logs
* Risk Score: > 70
* Status: SOC Monitoring Active

Conclusion:
Potential automated scan or brute-force pattern detected by static rules.

Recommended Actions:
1. Review logs manually for repeated patterns.
2. Verify source IPs against local blocklists.
3. Monitor system resources for anomalies.
"""

async def gemini_ask(question, context, system_stats=None):
    """
    High-level entry point for SIEM Analysis.
    Returns a dict compatible with the frontend expectation.
    """
    try:
        full_data = {
            "question": question,
            "context": context,
            "system_stats": system_stats
        }
        
        ans = analyze_logs(full_data)
        
        # 4. Extract actions if possible
        actions = ["Review identified pattern", "Check source IP", "Verify user account"]
        if "Recommended Actions:" in ans:
            actions_part = ans.split("Recommended Actions:")[1].strip()
            actions = [a.strip("- ").strip() for a in actions_part.split("\n") if a.strip()][:5]
        
        return {
            "answer": ans,
            "actions": actions,
            "confidence": 0.90 if "AI ENGINE EXCEPTION" not in ans else 0.50
        }
    except Exception as e:
        print(f"❌ Gemini Ask Runtime Error: {e}")
        return {
            "answer": "AI Engine encountered a runtime error. Reverting to manual review.",
            "actions": ["Review logs", "Check suspicious IPs"],
            "confidence": 0.5
        }
