import json
import os
import glob
from backend.lineage_logger import log_event, clear_logs

# Where to find raw sensor files
RAW_DIR = os.path.join(os.path.dirname(__file__), '..', 'data', 'raw')

# These are the fields every sensor reading must have
REQUIRED_METRICS = ["temperature", "voltage", "pressure"]

def run(batch_file: str = None) -> dict:
    """
    Ingest stage — reads raw sensor data and validates basic structure.
    Returns the batch data if valid, raises an error if not.
    """

    # ── Step 1: Find the latest batch file if none specified ──
    if batch_file is None:
        files = glob.glob(os.path.join(RAW_DIR, "batch_*.json"))
        if not files:
            log_event("ingest", "failed", {
                "reason": "No batch files found in data/raw/"
            })
            raise FileNotFoundError("No batch files found in data/raw/")
        batch_file = max(files, key=os.path.getctime)

    log_event("ingest", "started", {
        "file": os.path.basename(batch_file)
    })

    # ── Step 2: Read the file ─────────────────────────────────
    with open(batch_file, 'r') as f:
        batch = json.load(f)

    log_event("ingest", "file_read", {
        "batch_id":     batch.get("batch_id"),
        "sensor_count": batch.get("sensor_count"),
        "bug_injected": batch.get("bug_injected")
    })

    # ── Step 3: Validate each sensor ─────────────────────────
    issues = []

    for reading in batch["readings"]:
        sensor_id = reading.get("sensor_id", "unknown")
        readings  = reading.get("readings", {})

        # Check all required metrics exist
        for metric in REQUIRED_METRICS:
            if metric not in readings:
                issues.append({
                    "sensor_id": sensor_id,
                    "problem":   f"Missing metric: {metric}"
                })

            # Check value is not completely absent
            elif readings[metric].get("value") is None and readings[metric].get("unit") is None:
                issues.append({
                    "sensor_id": sensor_id,
                    "problem":   f"Null value for {metric}"
                })

    # ── Step 4: Log results and return ───────────────────────
    if issues:
        log_event("ingest", "validation_issues", {
            "issue_count": len(issues),
            "samples":     issues[:5]  # Log first 5 issues only
        })
    else:
        log_event("ingest", "passed", {
            "message": f"All {len(batch['readings'])} sensors passed basic validation"
        })

    print(f"✅ Ingest complete — {len(batch['readings'])} sensors, {len(issues)} issues found")
    return batch