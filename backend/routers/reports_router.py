from datetime import datetime, timedelta
from typing import Optional, List
from fastapi import APIRouter, Depends, HTTPException, Query
from bson import ObjectId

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
    return _serialize(doc)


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
