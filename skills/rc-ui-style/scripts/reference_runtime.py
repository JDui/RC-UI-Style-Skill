"""Shared browser setup for the offline reference capture and verification tools."""

import hashlib
import json
import shutil
from pathlib import Path
from playwright.sync_api import Error as PlaywrightError


SKILL = Path(__file__).resolve().parents[1]
ASSETS = SKILL / "assets"
MATRIX_PATH = Path(__file__).with_name("reference_matrix.json")
ENTRIES = {
    'gallery': 'reference.html', 'settings': 'reference.html',
    'tasks': 'workbench.html', 'files': 'workbench.html', 'editor': 'workbench.html',
    'chat': 'chat.html', 'assets': 'asset-manager.html', 'viewport3d': 'viewport3d.html',
}


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def matrix():
    return json.loads(MATRIX_PATH.read_text(encoding="utf-8"))


def source_hashes():
    paths = [ASSETS / name for name in (
        "reference.html", "reference.css", "reference.js", "rc-ui.css",
        "rc-typography.css", "typography.html", "typography.css", "typography.js",
        "workbench.html", "workbench.css", "workbench.js",
        "chat.html", "chat.css", "chat.js",
        "asset-manager.html", "asset-manager.css", "asset-manager.js",
        "viewport3d.html", "viewport3d.css", "viewport3d.js", "viewport3d-software.js",
        "studio-routes.js", "studio-embed.js", "studio-scenes.css",
        "studio-bars.js", "rc-bar.js", "rc-bar.css", "studio-labs.css",
        "rc-identity.css", "rc-chevron.svg", "rc-symbols.js", "rc-focus.js", "rc-focus.css",
        "rc-effects.css", "rc-effects.js", "rc-effects-boot.js",
    )]
    paths += sorted((ASSETS / "reference-media").glob("*.jpg"))
    paths += [Path(__file__), MATRIX_PATH, Path(__file__).with_name("capture_references.py"),
              Path(__file__).with_name("verify_references.py")]
    return {path.relative_to(SKILL).as_posix(): digest(path) for path in paths if path.is_file()}


def launch(playwright, executable=None):
    if executable:
        return playwright.chromium.launch(headless=True, executable_path=executable)
    try:
        return playwright.chromium.launch(headless=True)
    except PlaywrightError:
        system = shutil.which("chromium") or shutil.which("chromium-browser")
        if not system:
            raise
        return playwright.chromium.launch(headless=True, executable_path=system)


def new_context(browser, viewport, theme="light"):
    return browser.new_context(
        viewport={"width": viewport["width"], "height": viewport["height"]},
        device_scale_factor=viewport.get("dpr", 1),
        is_mobile=viewport.get("mobile", False),
        has_touch=viewport.get("mobile", False),
        locale="zh-CN", timezone_id="Asia/Shanghai", color_scheme=theme,
        reduced_motion="no-preference",
    )


def observe(page):
    errors, external = [], []
    page.on("pageerror", lambda error: errors.append(str(error)))

    def reject(route):
        external.append(route.request.url)
        route.abort()

    page.route("http://**/*", reject)
    page.route("https://**/*", reject)
    return errors, external


def frames(page):
    page.evaluate("() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))")


def ready(page):
    page.wait_for_selector('body[data-ready="true"]')
    page.evaluate("() => document.fonts.ready")
    page.wait_for_function("""() => [...document.images]
        .filter(img => img.getAttribute('src') && img.getClientRects().length)
        .every(img => img.complete && img.naturalWidth > 0)""")
    page.evaluate("""async () => {
        await Promise.all([...document.images]
            .filter(img => img.getAttribute('src') && img.getClientRects().length).map(img => img.decode()));
    }""")
    frames(page)


def metrics(page):
    return page.evaluate("""() => ({
        documentWidth: document.documentElement.scrollWidth,
        viewportWidth: innerWidth, viewportHeight: innerHeight,
        dpr: devicePixelRatio,
        visualViewport: window.visualViewport ? {
            width: visualViewport.width, height: visualViewport.height, scale: visualViewport.scale
        } : null,
        declaredFontFamily: getComputedStyle(document.body).fontFamily,
        domImageCount: [...document.images].filter(img => img.getAttribute('src')).length,
        visibleImageCount: [...document.images]
            .filter(img => img.getAttribute('src') && img.getClientRects().length).length
    })""")


def entry_url(scene, theme="light"):
    return (ASSETS / ENTRIES[scene]).as_uri() + f"?standalone=1&scene={scene}&theme={theme}"
