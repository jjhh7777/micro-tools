#!/usr/bin/env python3
"""Run the Turo host earnings & fee calculator's calculation-core tests with QuickJS.

Extracts the "pure calculation core" block from turo-host-earnings-calculator.html,
so the tests exercise exactly the code that ships, then runs
tests/turo-host-earnings-core.test.js with a `window` global. Exits non-zero on any
failed assertion.

    python3 tests/run_turo_tests.py
"""
import json
import pathlib
import sys

try:
    import quickjs
except ImportError:  # pragma: no cover
    sys.exit("quickjs is not installed: pip install quickjs")

ROOT = pathlib.Path(__file__).resolve().parent.parent
PAGE = ROOT / "turo-host-earnings-calculator.html"
TESTS = ROOT / "tests" / "turo-host-earnings-core.test.js"

START = "/* ---- pure calculation core (unit-testable, no DOM) ---- */"
END = "/* ---- end core ---- */"


def main() -> int:
    html = PAGE.read_text(encoding="utf-8")
    if START not in html or END not in html:
        print("FAIL: core markers missing from " + PAGE.name)
        return 2
    core = html.split(START, 1)[1].split(END, 1)[0]
    tests = TESTS.read_text(encoding="utf-8")

    ctx = quickjs.Context()
    ctx.eval("var window = {};")
    ctx.eval(core)
    if ctx.eval("typeof window.MTTURO") != "object":
        print("FAIL: window.MTTURO was not exported by the core")
        return 2

    result = ctx.eval(tests)
    try:
        summary = json.loads(result)
    except (TypeError, ValueError):
        print("FAIL: tests did not return a JSON summary (got %r)" % (result,))
        return 2

    print("%d assertions passed, %d failed" % (summary["pass"], len(summary["fails"])))
    for failure in summary["fails"]:
        print("  FAIL: " + failure)
    return 0 if not summary["fails"] else 1


if __name__ == "__main__":
    raise SystemExit(main())
