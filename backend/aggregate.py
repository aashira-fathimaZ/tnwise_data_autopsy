import json
import os
from backend.lineage_logger import log_event

OUTPUT_DIR = os.path.join(os.path.dirname(__file__), '..', 'data')

def run(normalized: dict) -> dict:
    """
    Aggregate stage — summarizes clean sensor data.
    Only runs on sensors that passed normalization.
    """

    batch_id      = normalized.get("batch_id")
    clean         = normalized.get("clean_readings", [])
    status        = normalized.get("status")

    log_event("aggregate", "started", {
        "batch_id":      batch_id,
        "clean_sensors": len(clean),
        "pipeline_status": status
    })

    # If pipeline already failed, still log but don't pretend it's fine
    if status == "failed":
        log_event("aggregate", "skipped", {
            "reason": "Pipeline failed at normalize stage — aggregate skipped"
        })
        print("⚠️ Aggregate skipped — pipeline failed upstream")
        return {"status": "skipped", "reason": "upstream failure"}

    # ── Calculate averages per metric ─────────────────────────
    totals = {"temperature": 0, "voltage": 0, "pressure": 0}
    counts = {"temperature": 0, "voltage": 0, "pressure": 0}

    # ── Count sensors per floor ───────────────────────────────
    floor_counts = {}

    for reading in clean:
        # Metrics
        for metric in totals:
            value = reading["readings"].get(metric, {}).get("value")
            if value is not None:
                totals[metric] += value
                counts[metric] += 1

        # Floor distribution
        floor = reading.get("location", "unknown")
        floor_counts[floor] = floor_counts.get(floor, 0) + 1

    # ── Build summary ─────────────────────────────────────────
    averages = {
        metric: round(totals[metric] / counts[metric], 2)
        if counts[metric] > 0 else None
        for metric in totals
    }

    summary = {
        "batch_id":       batch_id,
        "total_sensors":  len(clean),
        "averages":       averages,
        "floor_counts":   floor_counts,
        "status":         "healthy"
    }

    # ── Save summary to data folder ───────────────────────────
    summary_file = os.path.join(OUTPUT_DIR, "latest_summary.json")
    with open(summary_file, 'w') as f:
        json.dump(summary, f, indent=2)

    log_event("aggregate", "completed", {
        "total_clean_sensors": len(clean),
        "averages":            averages,
        "floor_counts":        floor_counts
    })

    print(f"✅ Aggregate complete — {len(clean)} sensors summarized")
    print(f"   Avg temp: {averages['temperature']}°F | Avg voltage: {averages['voltage']}V | Avg pressure: {averages['pressure']} bar")

    return summary