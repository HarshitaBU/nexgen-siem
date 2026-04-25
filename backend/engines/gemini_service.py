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

try:
    # Using stable 1.5 models for maximum reliability
    primary_model = genai.GenerativeModel("models/gemini-1.5-flash")
    fallback_model = genai.GenerativeModel("models/gemini-1.5-flash-8b")
    print(f"[*] Gemini Models initialized successfully (1.5-Flash & 1.5-Flash-8b).")
except Exception as e:
    print(f"❌ Gemini Model Init Error: {e}")

def analyze_logs(logs, question=None, system_stats=None):
    """
    Analyzes logs using Gemini.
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

CRITICAL ENFORCEMENT RULES:
- NEVER repeat the same explanation twice.
- NEVER reuse the same sentences.
- MUST vary sentence structure and word choice.
- MUST use actual log values (IP, risk score, events).
- MUST adapt output based on the user's question.
- MUST follow length constraints STRICTLY.

INTENT DETECTION (MUST FOLLOW):
Analyze the User Question/Context to determine the mode. Only execute ONE mode:
- If question contains "predict" or "next attack" -> Execute 🟦 PREDICTION MODE
- If question contains "summary", "short", or "5 lines" -> Execute 🟩 SUMMARY MODE
- If question contains "risk assessment" -> Execute 🟨 RISK ASSESSMENT MODE
- Otherwise -> Execute 🟥 ANALYSIS MODE

User Question/Context:
{question or "Provide a comprehensive forensic interpretation of these log patterns."}

Logs Context:
{context}

System Health Snapshot:
{json.dumps(system_stats, indent=2) if system_stats else "N/A"}

RESPONSE MODES (Follow formatting exactly):

🟥 ANALYSIS MODE:
1. Threat Explanation
2. Why this is risky
3. Evidence (IPs, risk score, count)
4. Conclusion
5. Recommended Actions (MUST use this exact heading)

🟦 PREDICTION MODE:
1. Next attack vector (MANDATORY future focus)
2. Why it will happen
3. Future risk
4. Recommended Actions (MUST use this exact heading for preventive steps)

🟩 SUMMARY MODE:
- MAX 5 lines ONLY.
- Exact number of lines requested if specified (e.g., 5 lines).
- No headings. No long explanations.
- End with a single bullet point titled "Recommended Actions:" containing 1 short step.

🟨 RISK ASSESSMENT MODE:
1. Overall system risk level
2. Key threats
3. Impact summary
4. Recommended Actions (MUST use this exact heading for priority actions)

IMPORTANT: Use REAL values from the logs. Change behavior strictly based on the question intent. If PREDICTION, focus solely on the FUTURE. If SUMMARY, keep it strictly to the length limit.
"""

        # 2. DEBUG LOGS FOR RESPONSE STATUS
        print(f"[*] Gemini API: Sending request to primary model...")
        try:
            response = primary_model.generate_content(prompt)
            if not response or not hasattr(response, 'text') or not response.text:
                raise Exception("Empty response from primary model")
        except Exception as e:
            print(f"[!] Primary model failed ({e}). Attempting fallback...")
            response = fallback_model.generate_content(prompt)
            if not response or not hasattr(response, 'text') or not response.text:
                print("[!] Gemini API: Empty response from fallback model.")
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
        # 6. DYNAMIC FALLBACK (Rule-based but varied)
        print(f"❌ AI ENGINE EXCEPTION: {str(e)}")
        
        # Extract some data from context to make fallback dynamic
        try:
            sample = context[:1000]
            import re
            ips = list(set(re.findall(r'\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}', sample)))
            severity = "High" if "critical" in sample.lower() or "high" in sample.lower() else "Medium"
            event_type = "Brute Force" if "auth" in sample.lower() else "Network Anomaly"
            target_ip = ips[0] if ips else "Unknown Node"
        except:
            ips, severity, event_type, target_ip = [], "Medium", "Suspicious Activity", "Internal Network"

        variations = [
            f"Heuristic detection flagged {event_type} originating from {target_ip}.",
            f"Static rules identified a possible {event_type} pattern targeting {target_ip}.",
            f"Pattern matching suggests a {severity} severity {event_type} event on the network.",
            f"Automated forensic baseline detected {event_type} indicators involving {target_ip}."
        ]
        
        selected_variation = random.choice(variations)

        return f"""### Rule-Based Analysis (AI Copilot Offline)

Threat Explanation:
{selected_variation} The AI service is currently at capacity or encountering connectivity issues, so we have reverted to our high-fidelity rule engine.

Why this is risky:
The detected {event_type} could indicate an attempt to bypass security controls or persistent reconnaissance against {target_ip}.

Evidence:
* Target/Source IP: {target_ip}
* Heuristic Severity: {severity}
* Detection Source: AegisCore Rule Engine
* Log Density: {len(context) // 100} signals analyzed

Conclusion:
Immediate monitoring of {target_ip} is recommended. The signature matches known {event_type.lower()} behaviors.

Recommended Actions:
1. Isolate the source IP {target_ip} if it is external.
2. Review related logs for {target_ip} from the last 60 minutes.
3. Validate user credentials associated with these events.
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
