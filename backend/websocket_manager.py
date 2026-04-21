"""
WebSocket Manager for real-time log and alert broadcasting.
"""
import json
import asyncio
from datetime import datetime
from typing import Dict, Set
from fastapi import WebSocket


class ConnectionManager:
    def __init__(self):
        self.active_connections: Dict[str, WebSocket] = {}
        self.subscriptions: Dict[str, Set[str]] = {}  # channel -> set of client_ids

    async def connect(self, websocket: WebSocket, client_id: str):
        await websocket.accept()
        self.active_connections[client_id] = websocket

    def disconnect(self, client_id: str):
        self.active_connections.pop(client_id, None)
        for channel_clients in self.subscriptions.values():
            channel_clients.discard(client_id)

    def subscribe(self, client_id: str, channel: str):
        if channel not in self.subscriptions:
            self.subscriptions[channel] = set()
        self.subscriptions[channel].add(client_id)

    async def broadcast(self, message: dict, channel: str = "all"):
        """Broadcast a message to all subscribers of a channel."""
        payload = json.dumps(message, default=str)
        disconnected = []

        if channel == "all":
            targets = list(self.active_connections.keys())
        else:
            targets = list(self.subscriptions.get(channel, set()))

        for client_id in targets:
            ws = self.active_connections.get(client_id)
            if ws:
                try:
                    await ws.send_text(payload)
                except Exception:
                    disconnected.append(client_id)

        for cid in disconnected:
            self.disconnect(cid)

    async def send_personal(self, client_id: str, message: dict):
        ws = self.active_connections.get(client_id)
        if ws:
            try:
                await ws.send_text(json.dumps(message, default=str))
            except Exception:
                self.disconnect(client_id)

    @property
    def connection_count(self) -> int:
        return len(self.active_connections)


# Global singleton
manager = ConnectionManager()


async def broadcast_log(log_doc: dict):
    await manager.broadcast({"type": "log", "data": log_doc}, channel="all")


async def broadcast_alert(alert_doc: dict):
    await manager.broadcast({"type": "alert", "data": alert_doc}, channel="all")


async def broadcast_stats(stats: dict):
    await manager.broadcast({"type": "stats", "data": stats}, channel="all")
