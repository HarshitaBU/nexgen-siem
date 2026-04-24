from pydantic import BaseModel, Field, EmailStr
from typing import Optional, List, Dict, Any
from datetime import datetime
from enum import Enum


# ──────────────────────────── Enums ────────────────────────────
class Severity(str, Enum):
    low = "low"
    medium = "medium"
    high = "high"
    critical = "critical"


class EventType(str, Enum):
    authentication = "authentication"
    network = "network"
    file_access = "file_access"
    process = "process"
    dns = "dns"
    web = "web"
    database = "database"
    system = "system"
    unknown = "unknown"


class AlertStatus(str, Enum):
    open = "open"
    acknowledged = "acknowledged"
    resolved = "resolved"
    false_positive = "false_positive"


class UserRole(str, Enum):
    admin = "admin"
    analyst = "analyst"


# ──────────────────────────── Auth Models ────────────────────────────
class UserCreate(BaseModel):
    email: EmailStr
    password: str = Field(min_length=6)
    name: str
    role: UserRole = UserRole.analyst


class UserLogin(BaseModel):
    email: EmailStr
    password: str


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: Dict[str, Any]


# ──────────────────────────── Log Models ────────────────────────────
class RawLogIngest(BaseModel):
    source: str = Field(description="Source name, e.g. 'firewall-1'")
    format: str = Field(default="json", description="json | syslog | csv | raw")
    payload: Any = Field(description="Raw log payload")
    source_ip: Optional[str] = None


class NormalizedLog(BaseModel):
    id: Optional[str] = None
    timestamp: datetime
    source: str
    source_ip: Optional[str] = None
    destination_ip: Optional[str] = None
    source_system_name: Optional[str] = None
    destination_system_name: Optional[str] = None
    user: Optional[str] = None
    username: Optional[str] = None
    event_type: Optional[str] = "unknown"
    status: Optional[str] = None
    data_transfer: Optional[float] = None
    action: Optional[str] = None
    outcome: Optional[str] = None
    severity: Optional[str] = "low"
    message: str
    raw: Dict[str, Any] = {}
    tags: List[str] = []
    risk_score: float = 0.0
    is_anomaly: bool = False
    geo: Optional[Dict[str, Any]] = None
    geolocation: Optional[Dict[str, Any]] = None


class LogQueryParams(BaseModel):
    page: int = 1
    limit: int = 50
    severity: Optional[Severity] = None
    event_type: Optional[EventType] = None
    source_ip: Optional[str] = None
    search: Optional[str] = None
    from_time: Optional[datetime] = None
    to_time: Optional[datetime] = None


# ──────────────────────────── Alert Models ────────────────────────────
class Alert(BaseModel):
    id: Optional[str] = None
    title: str
    description: str
    severity: Severity
    risk_score: float
    status: AlertStatus = AlertStatus.open
    source_ip: Optional[str] = None
    user: Optional[str] = None
    event_type: EventType = EventType.unknown
    log_ids: List[str] = []
    explanation: Optional[str] = None
    confidence: float = 0.0
    predicted_next: Optional[str] = None
    mitre_tactics: List[str] = []
    timestamp: datetime = Field(default_factory=datetime.utcnow)
    acknowledged_at: Optional[datetime] = None
    resolved_at: Optional[datetime] = None


class AlertAck(BaseModel):
    status: AlertStatus
    note: Optional[str] = None


# ──────────────────────────── Report Models ────────────────────────────
class ReportRequest(BaseModel):
    title: Optional[str] = None
    from_time: Optional[datetime] = None
    to_time: Optional[datetime] = None
    alert_ids: Optional[List[str]] = None


class IncidentReport(BaseModel):
    id: Optional[str] = None
    title: str
    summary: str
    timeline: List[Dict[str, Any]] = []
    attack_chain: List[str] = []
    affected_entities: List[str] = []
    severity: Severity
    risk_score: float
    recommendations: List[str] = []
    created_at: datetime = Field(default_factory=datetime.utcnow)


# ──────────────────────────── Copilot Models ────────────────────────────
class CopilotQuery(BaseModel):
    question: str
    context: Optional[Dict[str, Any]] = None


class CopilotResponse(BaseModel):
    answer: str
    actions: List[str] = []
    confidence: float
    sources: List[str] = []


# ──────────────────────────── Graph Models ────────────────────────────
class GraphNode(BaseModel):
    id: str
    label: str
    type: str
    risk_score: float = 0.0
    properties: Dict[str, Any] = {}


class GraphEdge(BaseModel):
    source: str
    target: str
    label: str
    weight: float = 1.0
    timestamp: Optional[datetime] = None


class AttackGraph(BaseModel):
    nodes: List[GraphNode] = []
    edges: List[GraphEdge] = []
    risk_paths: List[List[str]] = []
