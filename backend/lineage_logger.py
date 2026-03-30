import json
import os
from datetime import datetime, timezone

# Where we save the logs
LOG_DIR = os.path.join(os.path.dirname(__file__), '..', 'data', 'lineage')

def log_event(stage: str, event_type: str, details: dict):
    """
    Write one event to the lineage log.
    
    stage      = which pipeline stage wrote this (ingest, normalize, aggregate)
    event_type = what happened (started, passed, failed, completed)
    details    = any extra info as a dictionary
    """
    os.makedirs(LOG_DIR, exist_ok=True)

    event = {
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "stage":     stage,
        "event_type": event_type,
        "details":   details
    }

    # Each stage has its own log file
    log_file = os.path.join(LOG_DIR, f"{stage}_lineage.json")

    # Read existing logs if file exists, else start fresh
    if os.path.exists(log_file):
        with open(log_file, 'r') as f:
            logs = json.load(f)
    else:
        logs = []

    # Add new event and save
    logs.append(event)
    with open(log_file, 'w') as f:
        json.dump(logs, f, indent=2)

def clear_logs():
    """Wipe all logs before a fresh pipeline run."""
    for stage in ["ingest", "normalize", "aggregate"]:
        log_file = os.path.join(LOG_DIR, f"{stage}_lineage.json")
        if os.path.exists(log_file):
            os.remove(log_file)
    print("🧹 Logs cleared")

def read_all_logs() -> dict:
    """
    Read every stage's log and return them together.
    This is what the autopsy engine will call.
    """
    all_logs = {}
    for stage in ["ingest", "normalize", "aggregate"]:
        log_file = os.path.join(LOG_DIR, f"{stage}_lineage.json")
        if os.path.exists(log_file):
            with open(log_file, 'r') as f:
                all_logs[stage] = json.load(f)
        else:
            all_logs[stage] = []
    return all_logs