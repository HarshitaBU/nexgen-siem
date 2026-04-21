"""
Temporal Attack Graph Engine
Builds a graph of attack relationships using NetworkX.
Tracks time-aware connections between entities and propagates risk scores.
"""
import networkx as nx
from datetime import datetime
from typing import Dict, List, Optional, Tuple
from models.schemas import GraphNode, GraphEdge, AttackGraph

# Global directed graph
_graph: nx.DiGraph = nx.DiGraph()
_node_metadata: Dict[str, dict] = {}


def _node_id(log_doc: dict, role: str) -> Optional[str]:
    if role == "source":
        ip = log_doc.get("source_ip")
        return f"ip:{ip}" if ip else None
    if role == "user":
        u = log_doc.get("user")
        return f"user:{u}" if u else None
    if role == "dest":
        ip = log_doc.get("destination_ip")
        return f"ip:{ip}" if ip else None
    return None


def update_graph(log_doc: dict, risk_score: float, alert_id: Optional[str] = None):
    """Add log event to the attack graph."""
    ts = log_doc.get("timestamp", datetime.utcnow())
    if isinstance(ts, str):
        try:
            ts = datetime.fromisoformat(ts.replace("Z", "+00:00"))
        except Exception:
            ts = datetime.utcnow()

    event_type = log_doc.get("event_type", "unknown")
    severity = log_doc.get("severity", "low")

    # Determine nodes
    src_id = _node_id(log_doc, "source")
    user_id = _node_id(log_doc, "user")
    dst_id = _node_id(log_doc, "dest")

    def add_node(nid: str, ntype: str):
        if nid not in _graph:
            _graph.add_node(nid)
            _node_metadata[nid] = {
                "type": ntype,
                "risk_score": 0,
                "event_count": 0,
                "first_seen": ts.isoformat(),
                "last_seen": ts.isoformat(),
                "severity_max": severity,
            }
        meta = _node_metadata[nid]
        meta["event_count"] += 1
        meta["risk_score"] = max(meta.get("risk_score", 0), risk_score)
        meta["last_seen"] = ts.isoformat()
        if severity in ["critical", "high"]:
            meta["severity_max"] = severity

    if src_id:
        add_node(src_id, "ip")
    if user_id:
        add_node(user_id, "user")
    if dst_id:
        add_node(dst_id, "ip")

    # Create edges
    def add_edge(from_id: str, to_id: str, label: str):
        if _graph.has_edge(from_id, to_id):
            _graph[from_id][to_id]["weight"] += risk_score
            _graph[from_id][to_id]["count"] = _graph[from_id][to_id].get("count", 1) + 1
        else:
            _graph.add_edge(
                from_id,
                to_id,
                label=label,
                weight=risk_score,
                count=1,
                timestamp=ts.isoformat(),
                event_type=event_type,
            )

    if src_id and user_id:
        add_edge(src_id, user_id, f"{event_type}")
    if user_id and dst_id:
        add_edge(user_id, dst_id, f"accessed")
    elif src_id and dst_id:
        add_edge(src_id, dst_id, f"{event_type}")

    # Propagate risk
    _propagate_risk()


def _propagate_risk():
    """Propagate risk scores through the graph (neighbors inherit partial risk)."""
    if len(_graph.nodes) == 0:
        return
    for node in _graph.nodes:
        meta = _node_metadata.get(node, {})
        current_risk = meta.get("risk_score", 0)
        if current_risk > 60:
            for successor in _graph.successors(node):
                s_meta = _node_metadata.get(successor, {})
                inherited = current_risk * 0.3
                s_meta["risk_score"] = min(
                    max(s_meta.get("risk_score", 0), inherited), 100
                )


def get_attack_graph(limit_nodes: int = 100) -> AttackGraph:
    """Return the current attack graph as a serializable model."""
    nodes = []
    sorted_nodes = sorted(
        _node_metadata.items(),
        key=lambda x: -x[1].get("risk_score", 0)
    )[:limit_nodes]

    node_set = set(n[0] for n in sorted_nodes)

    for nid, meta in sorted_nodes:
        label = nid.split(":", 1)[1] if ":" in nid else nid
        nodes.append(GraphNode(
            id=nid,
            label=label,
            type=meta.get("type", "unknown"),
            risk_score=round(meta.get("risk_score", 0), 2),
            properties={
                "event_count": meta.get("event_count", 0),
                "first_seen": meta.get("first_seen"),
                "last_seen": meta.get("last_seen"),
                "severity_max": meta.get("severity_max", "low"),
            }
        ))

    edges = []
    for src, dst, data in _graph.edges(data=True):
        if src in node_set and dst in node_set:
            edges.append(GraphEdge(
                source=src,
                target=dst,
                label=data.get("label", ""),
                weight=round(data.get("weight", 1.0), 2),
            ))

    # Find high-risk paths
    risk_paths = []
    high_risk_nodes = [n for n, m in _node_metadata.items() if m.get("risk_score", 0) >= 70]
    for n in high_risk_nodes[:5]:
        if n in _graph:
            try:
                preds = list(nx.ancestors(_graph, n))
                if preds:
                    path = sorted(preds, key=lambda x: _node_metadata.get(x, {}).get("risk_score", 0))[-3:]
                    path.append(n)
                    risk_paths.append(path)
            except Exception:
                pass

    return AttackGraph(nodes=nodes, edges=edges, risk_paths=risk_paths)


def get_graph_stats() -> dict:
    return {
        "total_nodes": len(_graph.nodes),
        "total_edges": len(_graph.edges),
        "high_risk_nodes": sum(1 for m in _node_metadata.values() if m.get("risk_score", 0) >= 70),
    }
