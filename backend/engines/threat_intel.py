"""
Threat Intelligence Fusion Engine
Checks IPs against mock threat intelligence database.
In production, replace mock data with real APIs (VirusTotal, AbuseIPDB, Shodan).
"""
import asyncio
import httpx
import json
import random
from typing import Dict, Optional
from datetime import datetime


# Mock threat intelligence database
MOCK_MALICIOUS_IPS = {
    "192.168.100.254": {"reputation": "malicious", "category": "C2 Server", "confidence": 0.95, "country": "RU"},
    "10.0.0.66": {"reputation": "suspicious", "category": "Tor Exit Node", "confidence": 0.75, "country": "DE"},
    "172.16.255.1": {"reputation": "malicious", "category": "Known Scanner", "confidence": 0.88, "country": "CN"},
    "192.168.50.100": {"reputation": "suspicious", "category": "Brute Force Origin", "confidence": 0.82, "country": "BR"},
    "10.10.10.10": {"reputation": "malicious", "category": "Botnet Node", "confidence": 0.91, "country": "KR"},
}

MOCK_SUSPICIOUS_PATTERNS = [
    "192.168.100.",
    "172.16.255.",
    "10.0.0.6",
]

# Simple in-memory threat cache
_threat_cache: Dict[str, dict] = {}


def _mock_lookup(ip: str) -> dict:
    """Simulate external threat intel API lookup."""
    if ip in MOCK_MALICIOUS_IPS:
        return MOCK_MALICIOUS_IPS[ip]

    # Check suspicious ranges
    for pattern in MOCK_SUSPICIOUS_PATTERNS:
        if ip.startswith(pattern):
            return {
                "reputation": "suspicious",
                "category": "Suspicious Range",
                "confidence": 0.6,
                "country": "Unknown",
            }

    # Randomly flag ~5% of unknown IPs for demo purposes
    rand = hash(ip) % 100
    if rand < 3:
        return {
            "reputation": "malicious",
            "category": "Emerging Threat",
            "confidence": 0.7,
            "country": "Unknown",
        }
    if rand < 8:
        return {
            "reputation": "suspicious",
            "category": "Watchlist",
            "confidence": 0.55,
            "country": "Unknown",
        }

    return {"reputation": "clean", "category": None, "confidence": 1.0, "country": "Unknown"}


async def check_ip_reputation(ip: str) -> dict:
    """Check IP reputation against threat intelligence sources."""
    if not ip or ip.startswith("127.") or ip.startswith("::1"):
        return {"reputation": "clean", "category": "Loopback", "confidence": 1.0}

    # Check cache first
    if ip in _threat_cache:
        cached = _threat_cache[ip]
        return cached

    # Simulate async API call latency
    await asyncio.sleep(0.01)
    result = _mock_lookup(ip)
    result["ip"] = ip
    result["checked_at"] = datetime.utcnow().isoformat()
    result["source"] = "mock_threat_intel"

    _threat_cache[ip] = result
    return result


async def get_threat_context(log_doc: dict) -> dict:
    """Get full threat context for a log entry."""
    context = {
        "ip_reputation": None,
        "is_known_malicious": False,
        "threat_score": 0.0,
        "threat_categories": [],
    }

    src_ip = log_doc.get("source_ip")
    if src_ip:
        intel = await check_ip_reputation(src_ip)
        context["ip_reputation"] = intel
        if intel.get("reputation") == "malicious":
            context["is_known_malicious"] = True
            context["threat_score"] = intel.get("confidence", 0.0) * 100
            if intel.get("category"):
                context["threat_categories"].append(intel["category"])
        elif intel.get("reputation") == "suspicious":
            context["threat_score"] = intel.get("confidence", 0.5) * 60
            if intel.get("category"):
                context["threat_categories"].append(intel["category"])

    return context


def get_cache_stats() -> dict:
    clean = sum(1 for v in _threat_cache.values() if v.get("reputation") == "clean")
    malicious = sum(1 for v in _threat_cache.values() if v.get("reputation") == "malicious")
    suspicious = sum(1 for v in _threat_cache.values() if v.get("reputation") == "suspicious")
    return {
        "total_checked": len(_threat_cache),
        "clean": clean,
        "malicious": malicious,
        "suspicious": suspicious,
    }
