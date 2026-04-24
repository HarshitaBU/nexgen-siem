"""
Log Stream Simulator
Generates realistic security log events for live demo and testing.
"""
import asyncio
import random
from datetime import datetime, timezone
from faker import Faker
from typing import Optional

fake = Faker()

# Threat actor IPs (will generate more alerts)
THREAT_IPS = [
    "192.168.100.254", "10.0.0.66", "172.16.255.1",
    "192.168.50.100", "10.10.10.10",
]

INTERNAL_IPS = [f"10.0.{random.randint(0,5)}.{random.randint(1,254)}" for _ in range(20)]
ALL_IPS = THREAT_IPS + INTERNAL_IPS

USERS = ["alice", "bob", "charlie", "dave", "admin", "svc_backup", "svc_deploy", "root", "analyst"]

SERVICE_ACCOUNTS = ["svc_backup", "svc_deploy"]

EVENT_TEMPLATES = [
    # Authentication events
    {
        "event_type": "authentication",
        "format": "json",
        "source": "auth-server",
        "templates": [
            lambda ip, user: {
                "event_type": "authentication",
                "action": "login",
                "outcome": random.choice(["success", "failure", "failure", "failure"]),
                "user": user,
                "source_ip": ip,
                "message": f"User {user} authentication {'succeeded' if random.random() > 0.3 else 'failed'} from {ip}",
                "timestamp": datetime.now(timezone.utc).isoformat(),
            }
        ],
    },
    # Network events
    {
        "event_type": "network",
        "format": "json",
        "source": "firewall-001",
        "templates": [
            lambda ip, user: {
                "event_type": "network",
                "action": random.choice(["connect", "scan", "block", "allow"]),
                "outcome": random.choice(["allowed", "blocked", "denied"]),
                "source_ip": ip,
                "destination_ip": f"10.0.0.{random.randint(1,50)}",
                "port": random.choice([22, 80, 443, 3389, 3306, 8080, 445]),
                "protocol": random.choice(["TCP", "UDP"]),
                "message": f"Network connection from {ip}",
                "timestamp": datetime.now(timezone.utc).isoformat(),
            }
        ],
    },
    # File access events
    {
        "event_type": "file_access",
        "format": "syslog",
        "source": "endpoint-agent",
        "templates": [
            lambda ip, user: f"Apr 20 {datetime.utcnow().strftime('%H:%M:%S')} endpoint-host auditd[1234]: "
            f"type=SYSCALL user={user} src={ip} "
            f"action={'read' if random.random() > 0.3 else 'write'} "
            f"file=/etc/{random.choice(['passwd','shadow','crontab','ssh/authorized_keys'])} "
            f"outcome={'success' if random.random() > 0.2 else 'failure'}"
        ],
    },
    # Web access events
    {
        "event_type": "web",
        "format": "apache",
        "source": "web-proxy",
        "templates": [
            lambda ip, user: (
                f"{ip} - {user} [{datetime.utcnow().strftime('%d/%b/%Y:%H:%M:%S +0000')}] "
                f'"GET /api/{random.choice(["users","admin","config","secrets","backup"])} HTTP/1.1" '
                f"{random.choice([200, 200, 301, 403, 404, 500])} {random.randint(100, 50000)}"
            )
        ],
    },
    # DNS events
    {
        "event_type": "dns",
        "format": "json",
        "source": "dns-resolver",
        "templates": [
            lambda ip, user: {
                "event_type": "dns",
                "action": "query",
                "source_ip": ip,
                "query": random.choice([
                    f"cdn.{fake.domain_name()}",
                    f"api.{fake.domain_name()}",
                    "c2.malware-c2-server.ru",
                    f"update.{fake.domain_name()}",
                    f"{fake.domain_name()}",
                ]),
                "outcome": random.choice(["resolved", "nxdomain", "blocked"]),
                "timestamp": datetime.now(timezone.utc).isoformat(),
            }
        ],
    },
    # Database events
    {
        "event_type": "database",
        "format": "json",
        "source": "db-audit",
        "templates": [
            lambda ip, user: {
                "event_type": "database",
                "action": random.choice(["SELECT", "INSERT", "UPDATE", "DELETE", "DROP", "EXEC"]),
                "user": user,
                "source_ip": ip,
                "table": random.choice(["users", "transactions", "credentials", "sessions", "audit_log"]),
                "rows_affected": random.randint(0, 100000),
                "outcome": random.choice(["success", "success", "denied"]),
                "timestamp": datetime.now(timezone.utc).isoformat(),
            }
        ],
    },
]

_simulator_running = False
_simulator_task: Optional[asyncio.Task] = None


async def _simulate_loop(db):
    """Generate and process log events in a loop."""
    from utils.pipeline import process_log

    event_count = 0
    while _simulator_running:
        try:
            event_count += 1
            
            # --- FLOOD SIMULATION (Every 15 events, flood from one IP) ---
            if event_count % 15 == 0:
                flood_ip = "192.168.1.50"
                print(f"[!] Simulating flood from {flood_ip} to trigger Temporary Block...")
                for _ in range(12):
                    await process_log(
                        source="auth", fmt="json",
                        payload={"message": "Rapid login attempt", "user": "admin", "status": "failure"},
                        source_ip=flood_ip, db=db
                    )
                    await asyncio.sleep(0.1)
                continue

            # MIX of normal and threat logs (30% threats)
            use_threat = random.random() < 0.30 
            ip = random.choice(THREAT_IPS if use_threat else ALL_IPS)
            user = random.choice(USERS)

            # Pick a random event template
            template_config = random.choice(EVENT_TEMPLATES)
            template_fn = random.choice(template_config["templates"])
            payload = template_fn(ip, user)

            # Force high severity for threat IPs to test the engine
            if use_threat and isinstance(payload, dict):
                payload["severity"] = "high"
                payload["risk_score_hint"] = random.randint(75, 95)

            await process_log(
                source=template_config["source"],
                fmt=template_config["format"],
                payload=payload,
                source_ip=ip if isinstance(payload, dict) else None,
                db=db,
            )
        except Exception as e:
            pass  # Silently skip errors in simulation

        # Random delay between events (0.5 – 3 seconds)
        await asyncio.sleep(random.uniform(0.5, 3.0))


async def start_simulator(db):
    global _simulator_running, _simulator_task
    if _simulator_running:
        return
    _simulator_running = True
    _simulator_task = asyncio.create_task(_simulate_loop(db))
    print("✅ Log simulator started")


async def stop_simulator():
    global _simulator_running, _simulator_task
    _simulator_running = False
    if _simulator_task:
        _simulator_task.cancel()
        try:
            await _simulator_task
        except asyncio.CancelledError:
            pass
    print("🛑 Log simulator stopped")


def is_running() -> bool:
    return _simulator_running
