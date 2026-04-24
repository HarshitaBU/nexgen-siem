"""
Intelligent Data Ingestion Engine
Parses and normalizes logs from multiple formats: JSON, Syslog, CSV, Raw text.
"""
import re
import csv
import json
import io
from datetime import datetime
from typing import Any, Dict, Optional
from models.schemas import NormalizedLog, EventType, Severity


# ── Pattern library for raw log parsing ──────────────────────────────────────
SYSLOG_RE = re.compile(
    r"(?P<month>\w{3})\s+(?P<day>\d+)\s+(?P<time>\d+:\d+:\d+)\s+"
    r"(?P<host>\S+)\s+(?P<process>\S+?)(?:\[(?P<pid>\d+)\])?:\s*(?P<msg>.*)"
)
APACHE_RE = re.compile(
    r'(?P<ip>\S+) \S+ \S+ \[(?P<time>[^\]]+)\] "(?P<method>\S+) (?P<path>\S+) \S+" '
    r"(?P<status>\d+) (?P<size>\S+)"
)
IP_RE = re.compile(r"\b(?:\d{1,3}\.){3}\d{1,3}\b")
USER_RE = re.compile(r"\b(?:user|username|uid|account)[=:\s]+(\S+)", re.IGNORECASE)

SEVERITY_KEYWORDS = {
    "critical": Severity.critical,
    "crit": Severity.critical,
    "alert": Severity.critical,
    "emergency": Severity.critical,
    "error": Severity.high,
    "err": Severity.high,
    "fail": Severity.high,
    "failed": Severity.high,
    "warning": Severity.medium,
    "warn": Severity.medium,
    "notice": Severity.low,
    "info": Severity.low,
    "debug": Severity.low,
}

EVENT_KEYWORDS = {
    EventType.authentication: ["login", "logout", "auth", "password", "ssh", "pam", "kerberos", "saml", "token"],
    EventType.network: ["connection", "tcp", "udp", "firewall", "packet", "port", "ip", "interface"],
    EventType.file_access: ["file", "read", "write", "delete", "chmod", "chown", "open", "create"],
    EventType.process: ["exec", "spawn", "process", "pid", "kill", "fork", "start", "stop"],
    EventType.dns: ["dns", "resolve", "query", "nslookup", "domain", "nxdomain"],
    EventType.web: ["http", "https", "get", "post", "request", "response", "url", "uri"],
    EventType.database: ["sql", "query", "select", "insert", "update", "delete", "db", "database"],
    EventType.system: ["cpu", "memory", "disk", "kernel", "reboot", "shutdown", "service", "cron"],
}


def _detect_event_type(text: str) -> EventType:
    text_lower = text.lower()
    scores: Dict[str, int] = {}
    for etype, keywords in EVENT_KEYWORDS.items():
        scores[etype] = sum(1 for kw in keywords if kw in text_lower)
    best = max(scores, key=scores.get)
    return best if scores[best] > 0 else EventType.unknown


def _detect_severity(text: str) -> Severity:
    text_lower = text.lower()
    for keyword, sev in SEVERITY_KEYWORDS.items():
        if keyword in text_lower:
            return sev
    return Severity.low


def resolve_system_name(ip: str) -> Optional[str]:
    """Resolves an IP address to a known system name."""
    if not ip:
        return None
    mapping = {
        "192.168.1.10": "Finance-Server-01",
        "10.0.0.5": "HR-Workstation-22",
        "172.16.255.1": "Main-Gateway",
        "10.10.10.10": "Database-Core-01"
    }
    return mapping.get(ip)


def _extract_ips(text: str):
    ips = IP_RE.findall(text)
    src = ips[0] if len(ips) > 0 else None
    dst = ips[1] if len(ips) > 1 else None
    return src, dst


def _extract_user(text: str) -> Optional[str]:
    m = USER_RE.search(text)
    return m.group(1) if m else None


def _parse_json(payload: Any) -> Dict:
    if isinstance(payload, dict):
        return payload
    if isinstance(payload, str):
        return json.loads(payload)
    return {}


def _parse_syslog(payload: str) -> Dict:
    m = SYSLOG_RE.match(payload.strip())
    if m:
        return {
            "host": m.group("host"),
            "process": m.group("process"),
            "pid": m.group("pid"),
            "message": m.group("msg"),
            "raw_time": f"{m.group('month')} {m.group('day')} {m.group('time')}",
        }
    return {"message": payload}


def _parse_csv(payload: str) -> Dict:
    reader = csv.DictReader(io.StringIO(payload))
    rows = list(reader)
    return rows[0] if rows else {"message": payload}


def _parse_apache(payload: str) -> Dict:
    m = APACHE_RE.match(payload.strip())
    if m:
        return {
            "source_ip": m.group("ip"),
            "method": m.group("method"),
            "path": m.group("path"),
            "status": m.group("status"),
            "size": m.group("size"),
            "message": f"{m.group('method')} {m.group('path')} → {m.group('status')}",
        }
    return {"message": payload}


def normalize_log(source: str, fmt: str, payload: Any, source_ip: Optional[str] = None) -> NormalizedLog:
    """Parse and normalize a raw log into unified NormalizedLog."""
    raw: Dict = {}

    try:
        fmt = fmt.lower()
        if fmt == "json":
            raw = _parse_json(payload)
        elif fmt == "syslog":
            raw = _parse_syslog(str(payload))
        elif fmt == "csv":
            raw = _parse_csv(str(payload))
        elif fmt == "apache":
            raw = _parse_apache(str(payload))
        else:
            raw = {"message": str(payload)}
    except Exception as e:
        raw = {"message": str(payload), "parse_error": str(e)}

    # Build unified text for analysis
    text = " ".join(str(v) for v in raw.values())

    # Extract fields with fallbacks
    message = str(raw.get("message") or raw.get("msg") or text[:200])
    src_ip = (
        raw.get("source_ip")
        or raw.get("src_ip")
        or raw.get("ip")
        or source_ip
        or (_extract_ips(text)[0])
    )
    dst_ip = raw.get("destination_ip") or raw.get("dst_ip") or _extract_ips(text)[1]
    src_system = raw.get("source_system_name") or raw.get("host") or raw.get("hostname")
    if not src_system and src_ip:
        src_system = resolve_system_name(str(src_ip))

    dst_system = raw.get("destination_system_name") or raw.get("dest_host") or raw.get("dest_hostname")
    if not dst_system and dst_ip:
        dst_system = resolve_system_name(str(dst_ip))
    user = raw.get("user") or raw.get("username") or raw.get("uid") or _extract_user(text)
    username = raw.get("username") or user
    action = raw.get("action") or raw.get("method") or raw.get("event") or raw.get("type")
    outcome = raw.get("outcome") or raw.get("status") or raw.get("result")
    status = str(raw.get("status") or "")
    data_transfer = float(raw.get("data_transfer") or raw.get("size") or 0)
    geo_info = raw.get("geolocation") or raw.get("geo")

    # Timestamp
    ts_raw = raw.get("timestamp") or raw.get("time") or raw.get("@timestamp")
    try:
        timestamp = datetime.fromisoformat(str(ts_raw).replace("Z", "+00:00")) if ts_raw else datetime.utcnow()
    except Exception:
        timestamp = datetime.utcnow()

    # Severity
    raw_sev = str(raw.get("severity") or "").lower()
    if raw_sev in SEVERITY_KEYWORDS:
        severity = SEVERITY_KEYWORDS[raw_sev]
    else:
        severity = _detect_severity(text)
        
    event_type = _detect_event_type(text)

    # Tags
    tags = []
    if src_ip:
        tags.append(f"ip:{src_ip}")
    if user:
        tags.append(f"user:{user}")
    tags.append(f"source:{source}")

    return NormalizedLog(
        timestamp=timestamp,
        source=source,
        source_ip=str(src_ip) if src_ip else None,
        destination_ip=str(dst_ip) if dst_ip else None,
        source_system_name=str(src_system) if src_system else None,
        destination_system_name=str(dst_system) if dst_system else None,
        user=str(user) if user else None,
        username=str(username) if username else None,
        event_type=str(event_type),
        status=status if status else None,
        data_transfer=data_transfer,
        action=str(action) if action else None,
        outcome=str(outcome) if outcome else None,
        severity=str(severity),
        message=message[:500],
        raw=raw,
        tags=tags,
        geolocation=geo_info if isinstance(geo_info, dict) else None
    )
