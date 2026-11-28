#!/usr/bin/env python3
"""Capture the local reference UI at documented viewports without external requests."""

import argparse
import hashlib
import json
import shutil
from datetime import datetime, timedelta, timezone
from pathlib import Path
from playwright.sync_api import Error as PlaywrightError, sync_playwright


CASES = (
    ("gallery-light", "gallery", "light", 1440, 960, False),
    ("settings-dark", "settings", "dark", 1440, 960, False),
    ("gallery-mobile", "gallery", "light", 390, 844, True),
)


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output-dir", type=Path, help="Defaults to assets/screenshots.")
    parser.add_argument("--browser", help="Chromium executable; otherwise use system or Playwright Chromium.")
    args = parser.parse_args()
    skill = Path(__file__).resolve().parents[1]
    assets = skill / "assets"
    output = args.output_dir.resolve() if args.output_dir else assets / "screenshots"
    output.mkdir(parents=True, exist_ok=True)
    source = assets / "reference.html"
    if not source.is_file():
        raise SystemExit(f"Reference HTML is missing: {source}")

    manifest = {
        "captured_at": datetime.now(timezone(timedelta(hours=8))).isoformat(timespec="seconds"),
        "capture": "Original Chromium viewport PNGs, without retouching or compositing.",
        "device_scale_factor": 1,
        "locale": "zh-CN",
        "timezone": "Asia/Shanghai",
        "reduced_motion": "no-preference",
        "source_sha256": {},
        "screenshots": [],
    }
    sources = [assets / name for name in ("reference.html", "reference.css", "reference.js", "rc-ui.css")]
    sources += sorted((assets / "reference-media").glob("*.jpg"))
    for path in sources:
        if path.is_file():
            manifest["source_sha256"][path.relative_to(skill).as_posix()] = digest(path)

    with sync_playwright() as playwright:
        if args.browser:
            browser = playwright.chromium.launch(headless=True, executable_path=args.browser)
        else:
            try:
                browser = playwright.chromium.launch(headless=True)
            except PlaywrightError:
                executable = shutil.which("chromium") or shutil.which("chromium-browser")
                if not executable:
                    raise
                browser = playwright.chromium.launch(headless=True, executable_path=executable)
        manifest["browser"] = f"Chromium {browser.version}"
        for name, scene, theme, width, height, mobile in CASES:
            context = browser.new_context(
                viewport={"width": width, "height": height},
                device_scale_factor=1,
                is_mobile=mobile,
                has_touch=mobile,
                locale="zh-CN",
                timezone_id="Asia/Shanghai",
                color_scheme=theme,
                reduced_motion="no-preference",
            )
            page = context.new_page()
            errors = []
            external = []
            page.on("pageerror", lambda error: errors.append(str(error)))

            def reject_external(route):
                external.append(route.request.url)
                route.abort()

            page.route("http://**/*", reject_external)
            page.route("https://**/*", reject_external)
            query = f"?scene={scene}&theme={theme}"
            page.goto(source.as_uri() + query, wait_until="load")
            page.wait_for_selector(".reference-app")
            page.evaluate("() => document.fonts.ready")
            page.wait_for_function("""() => [...document.images]
                .filter(img => img.getAttribute('src') && img.getClientRects().length)
                .every(img => img.complete && img.naturalWidth > 0)""")
            page.evaluate("""async () => {
                await Promise.all([...document.images]
                    .filter(img => img.getAttribute('src') && img.getClientRects().length).map(img => img.decode()));
                await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
            }""")
            # Capture a stable normal state; this is not an animation performance test.
            page.mouse.move(0, 0)
            page.wait_for_function("() => document.getAnimations().every(a => a.playState !== 'running')")
            metrics = page.evaluate("""() => ({
                documentWidth: document.documentElement.scrollWidth,
                viewportWidth: innerWidth,
                declaredFontFamily: getComputedStyle(document.body).fontFamily,
                domImageCount: [...document.images].filter(img => img.getAttribute('src')).length,
                visibleImageCount: [...document.images]
                    .filter(img => img.getAttribute('src') && img.getClientRects().length).length
            })""")
            if metrics["documentWidth"] > width:
                raise RuntimeError(f"{name}: horizontal overflow: {metrics}")
            if errors or external:
                raise RuntimeError(f"{name}: JavaScript errors={errors}; external requests={external}")
            screenshot = output / f"{name}.png"
            page.screenshot(path=str(screenshot), full_page=False)
            manifest["screenshots"].append({
                "file": screenshot.name,
                "query": query,
                "viewport": {"width": width, "height": height},
                "touch_emulation": mobile,
                "sha256": digest(screenshot),
                "metrics": metrics,
                "javascript_errors": errors,
                "external_requests": external,
            })
            print(f"Captured {screenshot.name}: {width} x {height}, DPR 1")
            context.close()
        browser.close()
    (output / "capture-manifest.json").write_text(
        json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )


if __name__ == "__main__":
    main()
