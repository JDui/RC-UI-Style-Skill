#!/usr/bin/env python3
"""Capture original browser PNGs for the eight offline UI reference scenarios."""

import argparse
import json
import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path
from playwright.sync_api import sync_playwright

sys.dont_write_bytecode = True
from reference_runtime import ASSETS, ENTRIES, digest, entry_url, launch, matrix, metrics, new_context, observe, ready, source_hashes


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output-dir", type=Path, help="Defaults to assets/screenshots.")
    parser.add_argument("--browser", help="Chromium executable; otherwise use Playwright or system Chromium.")
    args = parser.parse_args()
    output = args.output_dir.resolve() if args.output_dir else ASSETS / "screenshots"
    output.mkdir(parents=True, exist_ok=True)
    manifest = {
        "captured_at": datetime.now(timezone(timedelta(hours=8))).isoformat(timespec="seconds"),
        "capture": "Original Chromium viewport PNGs, without retouching or compositing.",
        "viewport_unit": "CSS px", "device_scale_factor": 1,
        "locale": "zh-CN", "timezone": "Asia/Shanghai", "reduced_motion": "no-preference",
        "source_sha256": source_hashes(), "screenshots": [],
    }
    with sync_playwright() as playwright:
        browser = launch(playwright, args.browser)
        manifest["browser"] = f"Chromium {browser.version}"
        for case in matrix()["captures"]:
            context = new_context(browser, case, case["theme"])
            page = context.new_page()
            errors, external = observe(page)
            page.goto(entry_url(case["scene"], case["theme"]), wait_until="load")
            ready(page)
            page.mouse.move(0, 0)
            page.wait_for_function("() => document.getAnimations().every(a => a.playState !== 'running')")
            measured = metrics(page)
            if measured["documentWidth"] > case["width"] + 1:
                raise RuntimeError(f"{case['name']}: horizontal overflow: {measured}")
            if errors or external:
                raise RuntimeError(f"{case['name']}: JavaScript errors={errors}; external requests={external}")
            screenshot = output / f"{case['name']}.png"
            page.screenshot(path=str(screenshot), full_page=False)
            manifest["screenshots"].append({
                "file": screenshot.name,
                "entry": ENTRIES[case['scene']],
                "query": f"?scene={case['scene']}&theme={case['theme']}",
                "viewport": {"width": case["width"], "height": case["height"]},
                "touch_emulation": case.get("mobile", False),
                "sha256": digest(screenshot), "metrics": measured,
                "javascript_errors": errors, "external_requests": external,
            })
            print(f"Captured {screenshot.name}: {case['width']} x {case['height']}, DPR 1", flush=True)
            context.close()
        browser.close()
    (output / "capture-manifest.json").write_text(
        json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )


if __name__ == "__main__":
    main()
