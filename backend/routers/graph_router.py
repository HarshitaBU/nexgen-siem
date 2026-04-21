from fastapi import APIRouter, Depends
from auth import get_current_user
from engines.attack_graph import get_attack_graph, get_graph_stats
from engines.behavioral import get_all_profiles
from engines.threat_intel import get_cache_stats

router = APIRouter(prefix="/api/graph", tags=["graph"])


@router.get("/")
async def attack_graph(_=Depends(get_current_user)):
    """Return current attack graph (nodes + edges + risk paths)."""
    graph = get_attack_graph(limit_nodes=150)
    return graph.model_dump()


@router.get("/stats")
async def graph_stats(_=Depends(get_current_user)):
    """Return graph + behavioral + threat intel statistics."""
    g_stats = get_graph_stats()
    profiles = get_all_profiles()
    threat_stats = get_cache_stats()
    return {
        "graph": g_stats,
        "behavioral_profiles": len(profiles),
        "threat_intel": threat_stats,
        "top_risky_entities": sorted(profiles, key=lambda x: -x.get("anomaly_count", 0))[:10],
    }


@router.get("/profiles")
async def behavioral_profiles(_=Depends(get_current_user)):
    """Return all behavioral profiles."""
    profiles = get_all_profiles()
    return {"total": len(profiles), "profiles": profiles}
