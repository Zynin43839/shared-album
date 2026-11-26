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
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
RUNNER = Path(os.environ.get("USERPROFILE", "")) / ".config" / "opencode" / "skills" \
    / "qa-checklist" / "scripts" / "checklist.py"


def main():
    if not RUNNER.exists():
        raise SystemExit(f"checklist runner not found: {RUNNER}")
    env = os.environ.copy()
    env["PYTHONUTF8"] = "1"
    env["PYTHONIOENCODING"] = "utf-8"
    cmd = [sys.executable, str(RUNNER), "--config", str(ROOT / ".qa" / "checklist.json")]
    cmd += sys.argv[1:]
    res = subprocess.run(cmd, cwd=str(ROOT), env=env)
    return res.returncode


if __name__ == "__main__":
    sys.exit(main())
