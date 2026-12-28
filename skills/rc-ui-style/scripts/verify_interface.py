"""Check the same interactions in Studio and in standalone examples."""

import argparse
from playwright.sync_api import expect, sync_playwright
from verify_studio import launch, scene, serve


def check(page, url, embedded):
    if embedded:
        page.goto(url)

    def visit(key, file):
        if embedded:
            return scene(page, key)
        page.goto(f"{url}assets/{file}.html?standalone=1&scene={key}")
        return page

    frame = visit("settings", "reference")
    for key, title in [("motion", "减少动效"), ("transparency", "降低透明度")]:
        control = frame.get_by_role("switch", name=title)
        initial = control.is_checked()
        frame.locator(f"#{key}-description").click()
        assert control.is_checked() != initial
        frame.locator(f"#{key}-row").click(position={"x": 3, "y": 3})
        assert control.is_checked() == initial
        control.press("Space")
        assert control.is_checked() != initial
        control.press("Space")
        assert control.is_checked() == initial

    frame = visit("gallery", "reference")
    frame.locator(".photo-open").first.click()
    image = frame.locator("#detail-image")
    image.evaluate("el => el.decode()")
    nav = frame.locator("#next-photo")
    before = nav.bounding_box()
    nav.click()
    image.evaluate("el => el.decode()")
    assert nav.bounding_box() == before
    pending = []
    page.route("**/delayed.jpg", lambda route: pending.append(route))
    image.evaluate("el => { el.src = 'delayed.jpg'; }")
    expect(image).to_have_js_property("complete", False)
    assert nav.bounding_box() == before
    assert pending
    pending.pop().abort()
    expect(frame.locator(".detail-image-error")).to_be_visible()
    assert nav.bounding_box() == before
    frame.locator("#close-detail").click()

    frame = visit("assets", "asset-manager")
    for status in ("review", "approved", "changes"):
        badge = frame.locator(f'#asset-grid .am-status[data-status="{status}"]').first
        bg = badge.evaluate("el => getComputedStyle(el).backgroundColor")
        assert (bg == "rgba(0, 0, 0, 0)") == (status != "changes"), (status, bg)

    frame = visit("tasks", "workbench")
    frame.locator("[data-task-select]").first.check()
    expect(frame.locator("dialog[open]")).to_have_count(0)
    frame.locator("#cancel-selected").click()
    expect(frame.locator("dialog[open]")).to_have_count(1)
    frame.get_by_role("button", name="保留任务").click()
    expect(frame.locator("dialog[open]")).to_have_count(0)
    expect(frame.locator("[data-task-select]").first).to_be_checked()


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--browser")
    args = parser.parse_args()
    with serve(None) as base, sync_playwright() as driver:
        browser = launch(driver, args.browser)
        for width, height in [(390, 844), (1440, 900)]:
            for embedded in (False, True):
                page = browser.new_page(viewport={"width": width, "height": height},
                                        reduced_motion="reduce", has_touch=width < 600)
                page.set_default_timeout(5000)
                check(page, base, embedded)
                print(width, "Studio" if embedded else "standalone", "passed", flush=True)
                page.close()
        browser.close()
