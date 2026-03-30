import json
import random
import os
from datetime import datetime, timezone

# ── Configuration ────────────────────────────────────────────
NUM_SENSORS = 50
OUTPUT_DIR = os.path.join(os.path.dirname(__file__), '..', 'data', 'raw')

SENSOR_RANGES = {
    "temperature": {"min": 60.0, "max": 100.0, "unit": "fahrenheit"},
    "voltage":     {"min": 210.0, "max": 240.0, "unit": "volts"},
    "pressure":    {"min": 1.0,   "max": 5.0,   "unit": "bar"},
}

# ── Single sensor reading ─────────────────────────────────────
def generate_reading(sensor_id: int, bug_type: str = None) -> dict:
    readings = {}
    for metric, cfg in SENSOR_RANGES.items():
        value = round(random.uniform(cfg["min"], cfg["max"]), 2)
        readings[metric] = {"value": value, "unit": cfg["unit"]}

    if bug_type == "unit_mismatch":
        readings["temperature"]["unit"] = "celsius"

    elif bug_type == "schema_drift":
        readings["firmware_version"] = "v2.1-beta"

    elif bug_type == "null_flood":
        for metric in readings:
            readings[metric] = {"value": None, "unit": None}

    elif bug_type == "distribution_drift":
        readings["temperature"]["value"] = round(random.uniform(300.0, 500.0), 2)
        readings["voltage"]["value"]     = round(random.uniform(400.0, 600.0), 2)

    return {
        "sensor_id": f"sensor_{sensor_id:03d}",
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "readings":  readings,
        "location":  f"factory_floor_{(sensor_id % 5) + 1}",
        "status":    "active",
    }

# ── Generate full batch of 50 sensors ────────────────────────
def generate_batch(bug_type: str = None) -> str:
    os.makedirs(OUTPUT_DIR, exist_ok=True)

    batch = {
        "batch_id":     datetime.now(timezone.utc).strftime("%Y%m%d_%H%M%S"),
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "bug_injected": bug_type,
        "sensor_count": NUM_SENSORS,
        "readings":     [generate_reading(i, bug_type) for i in range(1, NUM_SENSORS + 1)],
    }

    filename = f"batch_{batch['batch_id']}.json"
    filepath = os.path.join(OUTPUT_DIR, filename)

    with open(filepath, 'w') as f:
        json.dump(batch, f, indent=2)

    print(f"✅ Generated {filename} — {NUM_SENSORS} sensors — bug: {bug_type or 'none'}")
    return filepath

# ── Run directly to test ──────────────────────────────────────
if __name__ == "__main__":
    generate_batch()