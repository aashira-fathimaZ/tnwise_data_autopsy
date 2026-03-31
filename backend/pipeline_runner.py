import os
import glob
import sys
from backend.lineage_logger import clear_logs
from backend.generator import generate_batch
from backend.ingest import run as run_ingest
from backend.normalize import run as run_normalize
from backend.aggregate import run as run_aggregate

def run_pipeline(bug_type: str = None):
    """
    Runs the full pipeline from start to finish.
    bug_type can be: None, "unit_mismatch", "schema_drift", 
                     "null_flood", "distribution_drift"
    """

    print("\n" + "="*50)
    print(f"🚀 PIPELINE STARTING — bug: {bug_type or 'none'}")
    print("="*50)

    # ── Step 1: Clear old logs ────────────────────────────────
    clear_logs()

    # ── Step 2: Clean old batch files ────────────────────────
    old_files = glob.glob(os.path.join('data', 'raw', 'batch_*.json'))
    for f in old_files:
        os.remove(f)
    print("🧹 Old batch files cleared")

    # ── Step 3: Generate sensor data ─────────────────────────
    print("\n📡 Generating sensor data...")
    batch_file = generate_batch(bug_type)

    # ── Step 4: Ingest ────────────────────────────────────────
    print("\n📥 Running ingest...")
    batch = run_ingest(batch_file)

    # ── Step 5: Normalize ─────────────────────────────────────
    print("\n🔍 Running normalize...")
    normalized = run_normalize(batch)

    # ── Step 6: Aggregate ─────────────────────────────────────
    print("\n📊 Running aggregate...")
    result = run_aggregate(normalized)

    print("\n" + "="*50)
    print("✅ PIPELINE COMPLETE")
    print("="*50 + "\n")

    return result

if __name__ == "__main__":
    bug = sys.argv[1] if len(sys.argv) > 1 else None
    run_pipeline(bug)