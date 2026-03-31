import sys
import os
sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..'))

from flask import Flask, jsonify
from flask_cors import CORS
import json
import threading

from backend.pipeline_runner import run_pipeline

app = Flask(__name__)
CORS(app)  # Allows React to talk to Flask

REPORTS_FILE = os.path.join(os.path.dirname(__file__), '..', 'data', 'reports.json')
STATUS_FILE   = os.path.join(os.path.dirname(__file__), '..', 'data', 'pipeline_status.json')

# ── Helper: save pipeline status ─────────────────────────────
def save_status(status: str, bug_type: str = None, batch_id: str = None):
    data = {
        "status":    status,
        "bug_type":  bug_type,
        "batch_id":  batch_id,
    }
    os.makedirs(os.path.dirname(STATUS_FILE), exist_ok=True)
    with open(STATUS_FILE, 'w') as f:
        json.dump(data, f)

# ── Route 1: Health check ─────────────────────────────────────
@app.route('/api/health')
def health():
    return jsonify({"status": "DataAutopsy server is running"})

# ── Route 2: Get pipeline status ──────────────────────────────
@app.route('/api/status')
def get_status():
    if os.path.exists(STATUS_FILE):
        with open(STATUS_FILE) as f:
            return jsonify(json.load(f))
    return jsonify({"status": "idle", "bug_type": None})

# ── Route 3: Get latest autopsy report ───────────────────────
@app.route('/api/report')
def get_report():
    if os.path.exists(REPORTS_FILE):
        with open(REPORTS_FILE) as f:
            reports = json.load(f)
        if reports:
            return jsonify(reports[-1])  # Return latest report
    return jsonify(None)

# ── Route 4: Run healthy pipeline ────────────────────────────
@app.route('/api/run', methods=['POST'])
def run_healthy():
    def task():
        save_status("running", None)
        run_pipeline(None)
        save_status("healthy", None)
    threading.Thread(target=task).start()
    return jsonify({"message": "Healthy pipeline started"})

# ── Route 5: Inject a bug ─────────────────────────────────────
@app.route('/api/inject/<bug_type>', methods=['POST'])
def inject_bug(bug_type: str):
    valid = ["unit_mismatch", "schema_drift", "null_flood", "distribution_drift"]
    if bug_type not in valid:
        return jsonify({"error": "Invalid bug type"}), 400

    def task():
        save_status("running", bug_type)
        run_pipeline(bug_type)
        save_status("failed", bug_type)
    threading.Thread(target=task).start()
    return jsonify({"message": f"Injecting {bug_type}..."})

# ── Route 6: Get all reports history ─────────────────────────
@app.route('/api/reports')
def get_all_reports():
    if os.path.exists(REPORTS_FILE):
        with open(REPORTS_FILE) as f:
            return jsonify(json.load(f))
    return jsonify([])

if __name__ == "__main__":
    save_status("idle")
    print("🚀 DataAutopsy server running at http://localhost:5000")
    app.run(debug=True, port=5000)