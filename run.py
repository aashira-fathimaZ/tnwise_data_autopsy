import sys
import os

# Tell Python to look in the root folder for modules
sys.path.insert(0, os.path.dirname(__file__))

from backend.pipeline_runner import run_pipeline

if __name__ == "__main__":
    bug = sys.argv[1] if len(sys.argv) > 1 else None
    run_pipeline(bug)