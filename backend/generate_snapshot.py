import asyncio
from motor.motor_asyncio import AsyncIOMotorClient
import json
import os
from datetime import datetime
from dotenv import load_dotenv

load_dotenv()

async def export_snapshot():
    # Use the same logic as the server to get the DB
    from db import connect_db, get_db
    await connect_db()
    db = get_db()
    
    snapshot = {
        "export_time": datetime.utcnow().isoformat(),
        "platform": "AegisCore SIEM",
        "collections": {}
    }
    
    # Export Users
    users = await db.users.find({}, {"password": 0}).to_list(100)
    for u in users: u["_id"] = str(u["_id"])
    snapshot["collections"]["users"] = users
    
    # Export Logs
    logs = await db.logs.find().sort("timestamp", -1).limit(50).to_list(50)
    for l in logs: 
        l["_id"] = str(l["_id"])
        if isinstance(l.get("timestamp"), datetime):
            l["timestamp"] = l["timestamp"].isoformat()
    snapshot["collections"]["logs"] = logs
    
    # Export Alerts
    alerts = await db.alerts.find().sort("timestamp", -1).limit(20).to_list(20)
    for a in alerts:
        a["_id"] = str(a["_id"])
        if isinstance(a.get("timestamp"), datetime):
            a["timestamp"] = a["timestamp"].isoformat()
    snapshot["collections"]["alerts"] = alerts
    
    output_path = "database_snapshot.json"
    with open(output_path, "w") as f:
        json.dump(snapshot, f, indent=2)
    
    print(f"[+] Snapshot successfully created at: {output_path}")

if __name__ == "__main__":
    asyncio.run(export_snapshot())
