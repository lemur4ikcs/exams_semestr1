#!/usr/bin/env python3
"""Run the original Bug Hunter tastegate script with a local Chromium executable.
Usage: CHROMIUM_PATH=/path/to/chromium python verify-tastegate.py /path/to/skill/scripts/gate.py
The supplied skill is not modified; a temporary directory contains the screenshots.
"""
from collections import Counter
import os
from pathlib import Path
import re
import runpy
import sys
import tempfile

from playwright.sync_api import Browser, BrowserType

original_launch = BrowserType.launch
original_context = Browser.new_context

def local_launch(self, *args, **kw):
    if os.environ.get("CHROMIUM_PATH"):
        kw.setdefault("executable_path", os.environ["CHROMIUM_PATH"])
    kw.setdefault("args", ["--disable-gpu", "--disable-webgl"])
    return original_launch(self, *args, **kw)

def local_context(self, *args, **kw):
    ctx = original_context(self, *args, **kw)
    ctx.route(re.compile(r"^https?://"), lambda route: route.abort("blockedbyclient"))
    return ctx

BrowserType.launch = local_launch
Browser.new_context = local_context
plugin = runpy.run_path(sys.argv[1])
root = Path(__file__).resolve().parents[1]
print("Bug Hunter tastegate: original skill gate.py; fallback Chromium; no external traffic.", flush=True)
cases = {
    "catalog": root / "index.html",
    # The outer selector is in the host, not replicated inside each iframe.
    "viewer": (root / "index.html").as_uri() + "#physics",
}
strict_failed = False
with tempfile.TemporaryDirectory(prefix="atlas-v5-bug-hunter-") as temp:
    for label, target in cases.items():
        report = plugin["run"](str(target), Path(temp) / label)
        print(f"{label}: {report['fail']} fail, {report['warn']} warn; 390px / 1440px", flush=True)
        for (severity, rule, viewport), count in sorted(Counter((f["severity"], f["rule"], f["viewport"]) for f in report["findings"]).items()):
            print(f"  {severity} {rule} {viewport}: {count}", flush=True)
        for f in report["findings"]:
            if f["severity"] == "fail":
                print(f"  detail {f['viewport']}: {f['el']} {f['detail']}", flush=True)
        for err in report["console_errors"]:
            print(f"  console {err['viewport']}: {err['error']}", flush=True)
        strict_failed |= report["fail"] > 0 or bool(report["console_errors"])
sys.exit(1 if strict_failed else 0)
