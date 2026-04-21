from fastapi import APIRouter, Depends, HTTPException
from auth import get_current_user
from db import get_db
from models.schemas import CopilotQuery, CopilotResponse
from engines.copilot import ask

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
