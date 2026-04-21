"""
Predictive Threat Engine
Uses Markov Chain logic to predict the next attack step based on observed sequences.
"""
from typing import Dict, List, Optional, Tuple
from collections import defaultdict
import json

# Markov transition matrix: {current_state -> {next_state -> count}}
_transitions: Dict[str, Dict[str, int]] = defaultdict(lambda: defaultdict(int))
_entity_sequences: Dict[str, List[str]] = defaultdict(list)

# MITRE ATT&CK-inspired attack chain templates
MITRE_CHAINS = {
    "reconnaissance": {
        "next": ["initial_access", "weaponization"],
        "description": "Adversary is gathering information",
        "tactics": ["TA0043"],
    },
    "initial_access": {
        "next": ["execution", "persistence", "defense_evasion"],
        "description": "Adversary gained foothold in network",
        "tactics": ["TA0001"],
    },
    "execution": {
        "next": ["persistence", "privilege_escalation", "lateral_movement"],
        "description": "Adversary is running malicious code",
        "tactics": ["TA0002"],
    },
    "persistence": {
        "next": ["privilege_escalation", "credential_access"],
        "description": "Adversary is maintaining access",
        "tactics": ["TA0003"],
    },
    "privilege_escalation": {
        "next": ["lateral_movement", "credential_access", "exfiltration"],
        "description": "Adversary gaining higher privileges",
        "tactics": ["TA0004"],
    },
    "credential_access": {
        "next": ["lateral_movement", "exfiltration", "impact"],
        "description": "Adversary stealing credentials",
        "tactics": ["TA0006"],
    },
    "lateral_movement": {
        "next": ["exfiltration", "impact", "collection"],
        "description": "Adversary moving through network",
        "tactics": ["TA0008"],
    },
    "exfiltration": {
        "next": ["impact"],
        "description": "Adversary stealing data",
        "tactics": ["TA0010"],
    },
    "impact": {
        "next": [],
        "description": "Adversary causing damage",
        "tactics": ["TA0040"],
    },
}

EVENT_TO_STAGE = {
    "authentication": {
        "fail": "initial_access",
        "success": "execution",
        "default": "reconnaissance",
    },
    "network": {"default": "reconnaissance"},
    "file_access": {"default": "collection"},
    "process": {"default": "execution"},
    "dns": {"default": "reconnaissance"},
    "database": {"default": "exfiltration"},
    "system": {"default": "persistence"},
}


def _classify_stage(log_doc: dict) -> str:
    event_type = log_doc.get("event_type", "unknown")
    outcome = str(log_doc.get("outcome") or "").lower()
    mapping = EVENT_TO_STAGE.get(event_type, {})
    for key in mapping:
        if key != "default" and key in outcome:
            return mapping[key]
    return mapping.get("default", "reconnaissance")


def update_sequence(log_doc: dict):
    """Update Markov chain with new log event."""
    entity = log_doc.get("source_ip") or log_doc.get("user") or "unknown"
    stage = _classify_stage(log_doc)
    seq = _entity_sequences[entity]

    if seq:
        prev = seq[-1]
        _transitions[prev][stage] += 1

    seq.append(stage)
    if len(seq) > 20:
        _entity_sequences[entity] = seq[-20:]


def predict_next(log_doc: dict) -> dict:
    """Predict the next attack stage using Markov chain + MITRE templates."""
    current_stage = _classify_stage(log_doc)
    entity = log_doc.get("source_ip") or log_doc.get("user") or "unknown"

    # Markov-based prediction
    markov_next = None
    markov_prob = 0.0
    if current_stage in _transitions:
        trans = _transitions[current_stage]
        total = sum(trans.values())
        if total > 0:
            best = max(trans, key=trans.get)
            markov_next = best
            markov_prob = trans[best] / total

    # MITRE template fallback
    mitre_next = None
    mitre_info = MITRE_CHAINS.get(current_stage, {})
    if mitre_info.get("next"):
        mitre_next = mitre_info["next"][0]

    predicted = markov_next or mitre_next or "impact"
    predicted_info = MITRE_CHAINS.get(predicted, {})

    return {
        "current_stage": current_stage,
        "predicted_next_stage": predicted,
        "predicted_description": predicted_info.get("description", "Unknown next step"),
        "predicted_tactics": predicted_info.get("tactics", []),
        "confidence": round(markov_prob if markov_next else 0.5, 2),
        "method": "markov" if markov_next else "mitre_template",
        "entity": entity,
    }


def get_attack_stages() -> List[str]:
    return list(MITRE_CHAINS.keys())


def get_entity_sequence(entity: str) -> List[str]:
    return _entity_sequences.get(entity, [])
