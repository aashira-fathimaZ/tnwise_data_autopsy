import os
from backend.lineage_logger import log_event

# ── What we expect from healthy data ─────────────────────────
EXPECTED_UNITS = {
    "temperature": "fahrenheit",
    "voltage":     "volts",
    "pressure":    "bar"
}

VALID_RANGES = {
    "temperature": (60.0, 100.0),
    "voltage":     (210.0, 240.0),
    "pressure":    (1.0, 5.0)
}

ALLOWED_FIELDS = {"temperature", "voltage", "pressure"}

def run(batch: dict) -> dict:
    """
    Normalize stage — deep validation of sensor data.
    Detects bugs and triggers autopsy if something is wrong.
    """

    log_event("normalize", "started", {
        "batch_id":     batch.get("batch_id"),
        "sensor_count": len(batch.get("readings", []))
    })

    # ── Counters ──────────────────────────────────────────────
    unit_mismatches      = []
    schema_drift_sensors = []
    null_sensors         = []
    drift_sensors        = []
    clean_readings       = []

    # ── Check every sensor ────────────────────────────────────
    for reading in batch["readings"]:
        sensor_id = reading["sensor_id"]
        readings  = reading["readings"]
        is_clean  = True

        # 1. Check for schema drift — unexpected fields
        unexpected = set(readings.keys()) - ALLOWED_FIELDS
        if unexpected:
            schema_drift_sensors.append({
                "sensor_id":        sensor_id,
                "unexpected_fields": list(unexpected)
            })
            is_clean = False

        # 2. Check each metric
        for metric, expected_unit in EXPECTED_UNITS.items():
            if metric not in readings:
                continue

            value = readings[metric].get("value")
            unit  = readings[metric].get("unit")

            # Check for null flood
            if value is None and unit is None:
                null_sensors.append(sensor_id)
                is_clean = False
                break

            # Check for unit mismatch
            if unit != expected_unit:
                unit_mismatches.append({
                    "sensor_id": sensor_id,
                    "metric":    metric,
                    "expected":  expected_unit,
                    "got":       unit
                })
                is_clean = False

            # Check for distribution drift
            if value is not None:
                min_val, max_val = VALID_RANGES[metric]
                if value < min_val or value > max_val:
                    drift_sensors.append({
                        "sensor_id": sensor_id,
                        "metric":    metric,
                        "value":     value,
                        "expected":  f"{min_val} to {max_val}"
                    })
                    is_clean = False

        if is_clean:
            clean_readings.append(reading)

    # ── Build failure summary ─────────────────────────────────
    failures = {
        "unit_mismatches":      unit_mismatches,
        "schema_drift_sensors": schema_drift_sensors,
        "null_sensors":         null_sensors,
        "drift_sensors":        drift_sensors
    }

    total_failures = (
        len(unit_mismatches) +
        len(schema_drift_sensors) +
        len(null_sensors) +
        len(drift_sensors)
    )

    # ── Log what we found ─────────────────────────────────────
    if total_failures > 0:
        log_event("normalize", "failed", {
            "total_failures":    total_failures,
            "clean_sensors":     len(clean_readings),
            "unit_mismatches":   len(unit_mismatches),
            "schema_drift":      len(schema_drift_sensors),
            "null_flood":        len(null_sensors),
            "distribution_drift": len(drift_sensors),
            "samples":           {
                "unit_mismatches":   unit_mismatches[:3],
                "schema_drift":      schema_drift_sensors[:3],
                "null_sensors":      null_sensors[:3],
                "drift_sensors":     drift_sensors[:3]
            }
        })

        print(f"❌ Normalize failed — {total_failures} issues across {len(batch['readings'])} sensors")

        # ── Trigger autopsy ───────────────────────────────────
        from backend.autopsy import run as run_autopsy
        run_autopsy(batch, failures)

    else:
        log_event("normalize", "passed", {
            "message": f"All {len(clean_readings)} sensors passed normalization"
        })
        print(f"✅ Normalize passed — all {len(clean_readings)} sensors clean")

    return {
        "batch_id":       batch.get("batch_id"),
        "clean_readings": clean_readings,
        "failures":       failures,
        "status":         "failed" if total_failures > 0 else "passed"
    }