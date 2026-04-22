from datetime import datetime, timedelta
from typing import Optional, List
import io
from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import StreamingResponse
from bson import ObjectId
from docx import Document

from auth import get_current_user
from db import get_db
from models.schemas import ReportRequest
from engines.incident_report import generate_report

router = APIRouter(prefix="/api/reports", tags=["reports"])


def _serialize(doc: dict) -> dict:
    doc = dict(doc)
    if "_id" in doc:
        doc["id"] = str(doc.pop("_id"))
    if "created_at" in doc and isinstance(doc["created_at"], datetime):
        doc["created_at"] = doc["created_at"].isoformat()
    return doc


def format_human_readable_report(report_data: dict) -> str:
    """Converts a JSON report dictionary into a human-readable structured format."""
    title = report_data.get("title", "Incident Report")
    summary = report_data.get("summary", "No summary available.")
    
    timeline_items = report_data.get("timeline", [])
    if timeline_items:
        timeline_str = "\n".join([
            f"  * {t.get('time', 'Unknown Time')} | {t.get('event', 'Unknown Event')} "
            f"(Severity: {t.get('severity', 'N/A').upper()})"
            for t in timeline_items
        ])
    else:
        timeline_str = "  * No timeline events recorded."

    severity = str(report_data.get("severity", "Unknown")).upper()
    risk_score = report_data.get("risk_score", 0.0)
    risk_explanation = (
        f"This incident poses a {severity} severity risk with a score of {risk_score}/100. "
        f"Immediate mitigation efforts and attention should be scaled according to this risk level."
    )

    affected_entities = report_data.get("affected_entities", [])
    if affected_entities:
        affected_str = "\n".join([f"  * {entity}" for entity in affected_entities])
    else:
        affected_str = "  * No specific users or IPs identified."

    recommendations = report_data.get("recommendations", [])
    if recommendations:
        recs_str = "\n".join([f"  * {rec}" for rec in recommendations])
    else:
        recs_str = "  * No specific recommendations available."

    return f"""# {title}

## SUMMARY
{summary}

## TIMELINE
{timeline_str}

## SEVERITY ANALYSIS
* Overall Severity: {severity}
* Peak Risk Score: {risk_score}

## RISK EXPLANATION
{risk_explanation}

## AFFECTED USERS / IPs
{affected_str}

## RECOMMENDATIONS
{recs_str}
"""


@router.post("/generate", status_code=201)
async def generate_incident_report(body: ReportRequest, _=Depends(get_current_user)):
    """Generate a new incident report from recent alerts."""
    db = get_db()

    # Build query
    query = {}
    if body.alert_ids:
        try:
            query["_id"] = {"$in": [ObjectId(aid) for aid in body.alert_ids]}
        except Exception:
            raise HTTPException(status_code=400, detail="Invalid alert IDs")
    else:
        from_time = body.from_time or (datetime.utcnow() - timedelta(hours=24))
        to_time = body.to_time or datetime.utcnow()
        query["timestamp"] = {"$gte": from_time, "$lte": to_time}

    alerts = await db.alerts.find(query).sort("timestamp", -1).limit(50).to_list(50)
    logs = await db.logs.find(query).sort("timestamp", -1).limit(100).to_list(100) if not body.alert_ids else []

    # Serialize for engine
    alert_dicts = []
    for a in alerts:
        d = dict(a)
        d["id"] = str(d.pop("_id"))
        if isinstance(d.get("timestamp"), datetime):
            d["timestamp"] = d["timestamp"].isoformat()
        alert_dicts.append(d)

    report = await generate_report(alert_dicts, logs, body.title)
    report_doc = report.model_dump()
    report_doc["created_at"] = datetime.utcnow()

    result = await db.reports.insert_one(report_doc)
    report_doc["id"] = str(result.inserted_id)
    report_doc.pop("_id", None)
    return report_doc


@router.get("/")
async def list_reports(
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=100),
    _=Depends(get_current_user),
):
    db = get_db()
    skip = (page - 1) * limit
    total = await db.reports.count_documents({})
    docs = await db.reports.find({}).sort("created_at", -1).skip(skip).limit(limit).to_list(limit)
    return {
        "total": total,
        "page": page,
        "data": [_serialize(d) for d in docs],
    }


@router.get("/{report_id}")
async def get_report(report_id: str, _=Depends(get_current_user)):
    db = get_db()
    try:
        doc = await db.reports.find_one({"_id": ObjectId(report_id)})
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid report ID")
    if not doc:
        raise HTTPException(status_code=404, detail="Report not found")
    
    serialized_doc = _serialize(doc)
    # Inject formatted text into the response while keeping the original JSON structure
    serialized_doc["formatted_report"] = format_human_readable_report(serialized_doc)
    return serialized_doc


@router.get("/download/{report_id}")
async def download_report_docx(report_id: str, _=Depends(get_current_user)):
    db = get_db()
    try:
        doc_data = await db.reports.find_one({"_id": ObjectId(report_id)})
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid report ID")
    if not doc_data:
        raise HTTPException(status_code=404, detail="Report not found")
        
    report = _serialize(doc_data)
    
    document = Document()
    
    # Heading
    title = report.get("title", "Incident Report")
    created_at = report.get("created_at", datetime.utcnow().isoformat())
    document.add_heading(f"{title} – {created_at}", level=0)
    
    # Executive Summary
    document.add_heading("Executive Summary", level=1)
    document.add_paragraph(report.get("summary", "No summary available."))
    
    # Attack Narrative
    document.add_heading("Attack Narrative", level=1)
    attack_chain = report.get("attack_chain", [])
    if attack_chain:
        document.add_paragraph("The attacker potentially executed the following sequence: " + " → ".join(attack_chain) + ".")
    else:
        document.add_paragraph("No specific attack narrative available.")
        
    # Risk Assessment
    document.add_heading("Risk Assessment", level=1)
    severity = str(report.get("severity", "Unknown")).lower()
    risk_score = report.get("risk_score", 0.0)
    document.add_paragraph(
        f"The risk score of {risk_score} indicates a {severity} risk. "
        "The potential impact of this attack could be significant, and immediate review is advised."
    )
    
    # Recommended Actions
    document.add_heading("Recommended Actions", level=1)
    recs = report.get("recommendations", [])
    if recs:
        for i, rec in enumerate(recs, 1):
            document.add_paragraph(f"{i}. {rec}")
    else:
        document.add_paragraph("No specific recommendations available.")
        
    # Estimated Impact
    document.add_heading("Estimated Impact", level=1)
    entities = report.get("affected_entities", [])
    if entities:
        for entity in entities:
            document.add_paragraph(entity, style='List Bullet')
    else:
        document.add_paragraph("No specific entities affected.")
        
    file_stream = io.BytesIO()
    document.save(file_stream)
    file_stream.seek(0)
    
    filename = f"Incident_Report_{report_id}.docx"
    
    return StreamingResponse(
        file_stream,
        media_type="application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        headers={"Content-Disposition": f"attachment; filename={filename}"}
    )


@router.delete("/{report_id}", dependencies=[Depends(get_current_user)])
async def delete_report(report_id: str):
    db = get_db()
    try:
        result = await db.reports.delete_one({"_id": ObjectId(report_id)})
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid report ID")
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Report not found")
    return {"message": "Report deleted"}
