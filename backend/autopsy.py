import json
import os
from datetime import datetime, timezone
from groq import Groq
from backend.lineage_logger import read_all_logs

# ── Load API key from .env manually ──────────────────────────
def load_env():
    env_path = os.path.join(os.path.dirname(__file__), '..', '.env')
    if os.path.exists(env_path):
        with open(env_path) as f:
            for line in f:
                line = line.strip()
                if line and not line.startswith('#') and '=' in line:
                    key, value = line.split('=', 1)
                    os.environ[key.strip()] = value.strip()

load_env()

# ── Output file ───────────────────────────────────────────────
REPORTS_FILE = os.path.join(os.path.dirname(__file__), '..', 'data', 'reports.json')

def build_prompt(batch: dict, failures: dict, logs: dict) -> str:
    """
    Build the prompt we send to the AI.
    The more detail we give, the better the diagnosis.
    """

    prompt = f"""
You are DataAutopsy, an expert data pipeline failure analyst.
A factory sensor data pipeline has just failed. 
Analyze the failure and produce a detailed diagnostic report.

=== PIPELINE LINEAGE LOGS ===
{json.dumps(logs, indent=2)}

=== BATCH INFORMATION ===
Batch ID: {batch.get('batch_id')}
Total Sensors: {batch.get('sensor_count')}
Bug Injected: {batch.get('bug_injected')}

=== FAILURE SUMMARY ===
Unit Mismatches: {len(failures.get('unit_mismatches', []))} sensors
Schema Drift: {len(failures.get('schema_drift_sensors', []))} sensors
Null Flood: {len(failures.get('null_sensors', []))} sensors
Distribution Drift: {len(failures.get('drift_sensors', []))} sensors

=== FAILURE DETAILS ===
{json.dumps(failures, indent=2)}

=== YOUR TASK ===
Respond ONLY with a valid JSON object. No extra text before or after.
Use exactly this structure:

{{
  "case_id": "AUTOPSY-{batch.get('batch_id')}",
  "timestamp": "{datetime.now(timezone.utc).isoformat()}",
  "severity": "CRITICAL or HIGH or MEDIUM or LOW",
  "failure_type": "the main type of failure detected",
  "executive_summary": "2-3 sentence plain English summary of what went wrong",
  "root_cause": "specific technical explanation of the root cause",
  "failure_timeline": [
    "Step 1: what happened first",
    "Step 2: what happened next",
    "Step 3: how it was detected"
  ],
  "affected_components": ["list", "of", "affected", "pipeline", "stages"],
  "affected_sensor_count": 0,
  "recommendation": "specific actionable fix in plain English",
  "prevention": "how to prevent this in future"
}}
"""
    return prompt.strip()


def run(batch: dict, failures: dict):
    """
    Main autopsy function — reads logs, calls AI, saves report.
    """
    print("\n🔬 Autopsy engine activated...")

    # ── Read all lineage logs ─────────────────────────────────
    logs = read_all_logs()

    # ── Build prompt ──────────────────────────────────────────
    prompt = build_prompt(batch, failures, logs)

    # ── Call Groq API ─────────────────────────────────────────
    print("🤖 Sending to Groq Llama 3.3 70B...")
    client = Groq(api_key=os.environ.get("GROQ_API_KEY"))

    response = client.chat.completions.create(
        model="llama-3.3-70b-versatile",
        messages=[{"role": "user", "content": prompt}],
        temperature=0.3,  # Low temperature = more consistent structured output
        max_tokens=1000
    )

    raw_response = response.choices[0].message.content.strip()

    # ── Parse the JSON response ───────────────────────────────
    try:
        # Sometimes AI adds ```json ``` around it — strip that
        if raw_response.startswith("```"):
            raw_response = raw_response.split("```")[1]
            if raw_response.startswith("json"):
                raw_response = raw_response[4:]

        report = json.loads(raw_response)
        print("✅ AI diagnosis received successfully")

    except json.JSONDecodeError:
        # If AI didn't return valid JSON, save raw response anyway
        report = {
            "case_id":          f"AUTOPSY-{batch.get('batch_id')}",
            "timestamp":        datetime.now(timezone.utc).isoformat(),
            "severity":         "UNKNOWN",
            "failure_type":     "Parse Error",
            "executive_summary": raw_response,
            "raw_response":     raw_response
        }
        print("⚠️ AI response was not valid JSON — saved raw response")

    # ── Save report ───────────────────────────────────────────
    os.makedirs(os.path.dirname(REPORTS_FILE), exist_ok=True)

    # Load existing reports
    if os.path.exists(REPORTS_FILE):
        with open(REPORTS_FILE, 'r') as f:
            all_reports = json.load(f)
    else:
        all_reports = []

    all_reports.append(report)

    with open(REPORTS_FILE, 'w') as f:
        json.dump(all_reports, f, indent=2)

    print(f"📋 Autopsy report saved — Case ID: {report.get('case_id')}")
    print(f"   Severity: {report.get('severity')}")
    print(f"   Failure: {report.get('failure_type')}")
    print(f"\n📝 Executive Summary:")
    print(f"   {report.get('executive_summary')}")

    return report