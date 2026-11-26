# -*- coding: utf-8 -*-
"""Static checks for the Wrangler configs.

Runs without Cloudflare credentials so CI can fail fast on a broken or unsafe config:

  * both configs parse as TOML
  * the CI config deploys to the same Worker name as the manual config
  * the CI config keeps dashboard variables (keep_vars = true)
  * the CI config carries no [vars] table, so no event value can leak into Git
  * the cron trigger and the two Durable Objects survive in the CI config
"""
import sys
import tomllib
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def load(name):
    with (ROOT / name).open("rb") as fh:
        return tomllib.load(fh)


def main():
    problems = []
    base = load("wrangler.toml")
    ci = load("wrangler.ci.toml")

    if ci.get("name") != base.get("name"):
        problems.append(f"name differs: {ci.get('name')!r} vs {base.get('name')!r}")
    if ci.get("keep_vars") is not True:
        problems.append("keep_vars is not true in wrangler.ci.toml")
    if "vars" in ci:
        problems.append("wrangler.ci.toml carries a [vars] table; event values must stay in the dashboard")

    base_dos = {b["name"] for b in base.get("durable_objects", {}).get("bindings", [])}
    ci_dos = {b["name"] for b in ci.get("durable_objects", {}).get("bindings", [])}
    if base_dos != ci_dos:
        problems.append(f"Durable Object bindings differ: {sorted(ci_dos)} vs {sorted(base_dos)}")

    if ci.get("triggers", {}).get("crons") != base.get("triggers", {}).get("crons"):
        problems.append("cron triggers differ")
    if ci.get("assets", {}).get("directory") != base.get("assets", {}).get("directory"):
        problems.append("assets directory differs")

    for p in problems:
        print("FAIL ", p)
    print(f"\nRESULT: {'PASS' if not problems else 'FAIL'}")
    return 0 if not problems else 1


if __name__ == "__main__":
    sys.exit(main())
