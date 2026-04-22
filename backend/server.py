"""
NexGen SIEM – Main FastAPI Server
Wires all routers, WebSocket endpoint, startup/shutdown lifecycle.
"""
import uuid
import asyncio
from contextlib import asynccontextmanager
from fastapi import FastAPI, WebSocket, WebSocketDisconnect, Depends, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from config import settings
from db import connect_db, disconnect_db, get_db
from redis_client import connect_redis, disconnect_redis
from auth import seed_default_users, get_current_user
from websocket_manager import manager
from simulator import start_simulator, stop_simulator, is_running

from routers import auth_router, logs_router, alerts_router, reports_router, copilot_router, graph_router, predictive_router


# ──────────────────────────── Lifespan ────────────────────────────
@asynccontextmanager
async def lifespan(app: FastAPI):
    print("[*] NexGen SIEM Starting...")
    await connect_db()
    await connect_redis()
    await seed_default_users()

    # Start log simulator
    db = get_db()
    await start_simulator(db)

    yield

    await stop_simulator()
    await disconnect_db()
    await disconnect_redis()
    print("[*] NexGen SIEM Stopped")


# ──────────────────────────── App Init ────────────────────────────
app = FastAPI(
    title="NexGen SIEM API",
    description="AI-Powered Next-Generation Security Information & Event Management System",
    version="1.0.0",
    lifespan=lifespan,
)

# CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=[settings.frontend_url, "http://localhost:5173", "http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ──────────────────────────── Routers ────────────────────────────
app.include_router(auth_router.router)
app.include_router(logs_router.router)
app.include_router(alerts_router.router)
app.include_router(reports_router.router)
app.include_router(copilot_router.router)
app.include_router(graph_router.router)
app.include_router(predictive_router.router)


# ──────────────────────────── WebSocket ────────────────────────────
@app.websocket("/ws/{client_id}")
async def websocket_endpoint(websocket: WebSocket, client_id: str):
    await manager.connect(websocket, client_id)
    try:
        while True:
            data = await websocket.receive_text()
            # Handle subscription messages: {"subscribe": "alerts"}
            try:
                import json
                msg = json.loads(data)
                if "subscribe" in msg:
                    manager.subscribe(client_id, msg["subscribe"])
                    await manager.send_personal(client_id, {"type": "subscribed", "channel": msg["subscribe"]})
            except Exception:
                pass
    except WebSocketDisconnect:
        manager.disconnect(client_id)


@app.websocket("/ws")
async def websocket_anonymous(websocket: WebSocket):
    client_id = str(uuid.uuid4())
    await websocket_endpoint(websocket, client_id)


# ──────────────────────────── Health & Control ────────────────────────────
@app.get("/health")
async def health():
    return {
        "status": "healthy",
        "version": "1.0.0",
        "simulator_running": is_running(),
        "ws_connections": manager.connection_count,
    }


@app.post("/api/simulator/start", dependencies=[Depends(get_current_user)])
async def simulator_start():
    db = get_db()
    await start_simulator(db)
    return {"status": "started"}


@app.post("/api/simulator/stop", dependencies=[Depends(get_current_user)])
async def simulator_stop():
    await stop_simulator()
    return {"status": "stopped"}


@app.get("/api/simulator/status", dependencies=[Depends(get_current_user)])
async def simulator_status():
    return {"running": is_running(), "ws_connections": manager.connection_count}


# ──────────────────────────── Error Handlers ────────────────────────────
@app.exception_handler(Exception)
async def global_exception_handler(request, exc):
    return JSONResponse(
        status_code=500,
        content={"detail": "Internal server error", "error": str(exc)},
    )


if __name__ == "__main__":
    import uvicorn
    uvicorn.run("server:app", host="0.0.0.0", port=8000, reload=True)
