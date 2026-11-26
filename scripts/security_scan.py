"""Security hygiene scan: dependencies, secrets, headers.

Basis (local references):
- OWASP ASVS 5.0 V13 (configuration) and V3.4 (browser security headers).
- OWASP WSTG configuration review: no secrets in the tree.
- Cloudflare docs: `_headers` applies to static assets; Worker responses carry
  their own headers.

Usage: python scripts/security_scan.py --base http://127.0.0.1:8789
"""
import argparse
import json
import re
import subprocess
import sys
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SKIP = {"node_modules", ".wrangler", ".git", "output", "_backup", ".venv"}

PATTERNS = {
    "Google API key": r"AIza[0-9A-Za-z_-]{30,}",
    "OpenAI key": r"sk-[A-Za-z0-9]{20,}",
    "GitHub token": r"gh[pousr]_[A-Za-z0-9]{30,}",
    "Private key block": r"-----BEGIN (RSA |EC |OPENSSH )?PRIVATE KEY-----",
    "Supabase JWT": r"eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9\.[A-Za-z0-9_-]{20,}",
}


def scan_secrets():
    hits = []
    for p in ROOT.rglob("*"):
        if not p.is_file() or any(part in SKIP for part in p.parts):
            continue
        if p.stat().st_size > 1_000_000:
            continue
        try:
            text = p.read_text(encoding="utf-8")
        except (UnicodeDecodeError, OSError):
            continue
        for name, pattern in PATTERNS.items():
            if re.search(pattern, text):
                hits.append((str(p.relative_to(ROOT)), name))
    return hits


def fetch_headers(base):
    out = {}
    for path in ("/", "/app.js", "/fonts/fonts.css", "/api/config?e=demo-code"):
        req = urllib.request.Request(base.rstrip("/") + path)
        with urllib.request.urlopen(req, timeout=10) as r:
            out[path] = {k.lower(): v for k, v in r.headers.items()}
    return out


def audit():
    try:
        r = subprocess.run(["npm", "audit", "--json"], cwd=ROOT, capture_output=True,
                           text=True, timeout=120, shell=True)
        data = json.loads(r.stdout or "{}")
        return data.get("metadata", {}).get("vulnerabilities", {"raw": "no metadata"})
    except Exception as exc:
        return {"error": str(exc)[:120]}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--base", default="http://127.0.0.1:8789")
    args = ap.parse_args()
    fails = 0

    print("== secrets in the tree ==")
    hits = scan_secrets()
    dev_vars = (ROOT / ".dev.vars").exists()
    print("secret findings:", hits or "none")
    print(".dev.vars present:", dev_vars)
    if hits or dev_vars:
        fails += 1

    print("== dependencies ==")
    print("npm audit:", audit())

    print("== headers ==")
    h = fetch_headers(args.base)
    doc = h["/"]
    csp = doc.get("content-security-policy", "")
    checks = [
        ("HSTS present", "strict-transport-security" in doc),
        ("nosniff present", doc.get("x-content-type-options") == "nosniff"),
        ("referrer policy present", "referrer-policy" in doc),
        ("CSP base-uri none", "base-uri 'none'" in csp),
        ("CSP has no Google font origin", "fonts.googleapis" not in csp),
        ("CSP frame-ancestors none", "frame-ancestors 'none'" in csp),
        ("app.js revalidates", "must-revalidate" in h["/app.js"].get("cache-control", "")),
        ("fonts immutable", "immutable" in h["/fonts/fonts.css"].get("cache-control", "")),
    ]
    for name, ok in checks:
        print(f"{'PASS' if ok else 'FAIL'}  {name}")
        if not ok:
            fails += 1

    print()
    print("RESULT:", "PASS" if fails == 0 else f"FAIL ({fails})")
    sys.exit(0 if fails == 0 else 1)


if __name__ == "__main__":
    main()
