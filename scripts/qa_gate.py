# -*- coding: utf-8 -*-
"""One quality gate for this project: run the shared checklist and print its verdict.

The shared runner reads child-process output with the Windows locale codec, which
crashes on Thai text written by scripts/*.mjs. Running it in Python UTF-8 mode fixes
that without changing the shared skill.

    python scripts/qa_gate.py            # full gate (needs `npx wrangler dev` on 8787)
    python scripts/qa_gate.py --update   # accept the current benchmark as baseline
"""
import os
import subprocess
import sys
import urllib.error
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
RUNNER = Path(os.environ.get("USERPROFILE", "")) / ".config" / "opencode" / "skills" \
    / "qa-checklist" / "scripts" / "checklist.py"
LOCAL = os.environ.get("BASE_URL", "http://127.0.0.1:8787").rstrip("/")


def server_up() -> bool:
    """Five of the checks drive a browser against the local Worker.

    Without it they fail with a wall of Playwright timeouts, which reads like a
    code defect. Say what is actually missing and stop.
    """
    try:
        with urllib.request.urlopen(LOCAL + "/", timeout=5) as res:
            return res.status < 500
    except (urllib.error.URLError, OSError, ValueError):
        return False


def main():
    if not RUNNER.exists():
        raise SystemExit(f"checklist runner not found: {RUNNER}")
    if not server_up():
        print(f"RESULT: NOT RUN — no server answering at {LOCAL}")
        print("start one first:  npx wrangler dev --port 8787")
        print("or point BASE_URL at a host that is up.")
        return 2
    env = os.environ.copy()
    env["PYTHONUTF8"] = "1"
    env["PYTHONIOENCODING"] = "utf-8"
    cmd = [sys.executable, str(RUNNER), "--config", str(ROOT / ".qa" / "checklist.json")]
    cmd += sys.argv[1:]
    res = subprocess.run(cmd, cwd=str(ROOT), env=env)
    return res.returncode


if __name__ == "__main__":
    sys.exit(main())
