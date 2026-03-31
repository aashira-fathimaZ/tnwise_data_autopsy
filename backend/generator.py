import json
import random
import os
from datetime import datetime, timezone

# ── Configuration ────────────────────────────────────────────
NUM_SENSORS = 50
OUTPUT_DIR = os.path.join(os.path.dirname(__file__), '..', 'data', 'raw')

# ── Real industrial sensor names ──────────────────────────────
SENSOR_CATALOG = [
    {"id": "HVAC-{:02d}",    "location": "Assembly Line A",  "floor": "Ground Floor"},
    {"id": "BOILER-{:02d}",  "location": "Assembly Line B",  "floor": "Ground Floor"},
    {"id": "GRID-{:02d}",    "location": "Power Substation", "floor": "Utility Block"},
    {"id": "COOL-{:02d}",    "location": "Cooling Tower",    "floor": "Rooftop"},
    {"id": "PRESS-{:02d}",   "location": "Press Unit C",     "floor": "First Floor"},
]

PLANT_NAME = "Tamil Nadu Smart Manufacturing Plant — Unit 3"
PLANT_CODE = "TNSMP-U3"

SENSOR_RANGES = {
    "temperature": {"min": 60.0,  "max": 100.0, "unit": "fahrenheit"},
    "voltage":     {"min": 210.0, "max": 240.0, "unit": "volts"},
    "pressure":    {"min": 1.0,   "max": 5.0,   "unit": "bar"},
}

# ── Single sensor reading ─────────────────────────────────────
def generate_reading(sensor_index: int, bug_type: str = None) -> dict:
    # Pick sensor type from catalog
    catalog      = SENSOR_CATALOG[sensor_index % len(SENSOR_CATALOG)]
    sensor_id    = catalog["id"].format(sensor_index + 1)
    location     = catalog["location"]
    floor        = catalog["floor"]

    readings = {}
    for metric, cfg in SENSOR_RANGES.items():
        value = round(random.uniform(cfg["min"], cfg["max"]), 2)
        readings[metric] = {"value": value, "unit": cfg["unit"]}

    # ── Bug injections ────────────────────────────────────────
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
        "sensor_id":   sensor_id,
        "plant":       PLANT_NAME,
        "plant_code":  PLANT_CODE,
        "timestamp":   datetime.now(timezone.utc).isoformat(),
        "readings":    readings,
        "location":    location,
        "floor":       floor,
        "status":      "active",
    }

# ── Generate full batch ───────────────────────────────────────
def generate_batch(bug_type: str = None) -> str:
    os.makedirs(OUTPUT_DIR, exist_ok=True)

    batch = {
        "batch_id":     datetime.now(timezone.utc).strftime("%Y%m%d_%H%M%S"),
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "plant":        PLANT_NAME,
        "plant_code":   PLANT_CODE,
        "bug_injected": bug_type,
        "sensor_count": NUM_SENSORS,
        "readings":     [generate_reading(i, bug_type) for i in range(NUM_SENSORS)],
    }

    filename = f"batch_{batch['batch_id']}.json"
    filepath = os.path.join(OUTPUT_DIR, filename)

    with open(filepath, 'w') as f:
        json.dump(batch, f, indent=2)

    print(f"✅ Generated {filename} — {NUM_SENSORS} sensors — bug: {bug_type or 'none'}")
    return filepath

if __name__ == "__main__":
    generate_batch()