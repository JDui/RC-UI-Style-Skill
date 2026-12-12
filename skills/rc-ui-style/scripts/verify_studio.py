"""Exercise the embedded Studio, including its single-row priority contract."""

import argparse
import contextlib
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
from urllib.parse import urljoin

from playwright.sync_api import expect, sync_playwright
from reference_runtime import SKILL, launch


class Handler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


@contextlib.contextmanager
def serve(url):
    if url:
        yield url
        return
    with ThreadingHTTPServer(("127.0.0.1", 0), partial(Handler, directory=str(SKILL))) as server:
        worker = Thread(target=server.serve_forever, daemon=True)
        worker.start()
        try:
            yield f"http://127.0.0.1:{server.server_port}/"
        finally:
            server.shutdown()
            worker.join()


def settle(page):
    page.evaluate("""async () => {
      for (let i = 0; i < 4; i++) await new Promise(requestAnimationFrame);
    }""")


def scene(page, key):
    page.evaluate("key => document.getElementById('tab-' + key).click()", key)
    page.wait_for_function("""key => {
      const tab = document.getElementById('tab-' + key);
      const pane = document.getElementById(tab.getAttribute('aria-controls'));
      return tab.ariaSelected === 'true' && pane.matches(':not([inert],[hidden],[data-pending])');
    }""", arg=key)
    settle(page)
    if key != "overview":
        return page.locator('.pane:not([hidden],[inert]) iframe').element_handle().content_frame()


def priority(page):
    frame = scene(page, "components")
    result = frame.evaluate("""async () => {
      await document.fonts.ready;
      const bar = document.getElementById('resource-bar');
      const api = RCBar.mount(bar);
      const height = bar.offsetHeight, max = bar.parentNode.clientWidth;
      const primary = bar.querySelector('#list-view');
      const levels = [], edges = [];
      const original = bar.style.width;
      for (const direction of [-1,1]) {
        for (let i=0; i<=max-236; i++) {
          const w = direction < 0 ? max-i : 236+i;
          bar.style.width = w + 'px';
          api.layout();
          const level = bar.dataset.rcLevel;
          if (bar.offsetHeight !== height || bar.scrollWidth > bar.clientWidth+1 ||
              primary.parentNode !== bar || !primary.clientWidth) throw Error('Header at ' + w);
          if (direction < 0) {
            if (levels[w+1] !== level) edges.push([w,level]);
            levels[w] = level;
          } else if (levels[w] !== level) throw Error('Oscillation at ' + w);
        }
      }
      bar.style.width = original;
      api.layout();
      return {height,edges,max};
    }""")
    assert [level for _, level in result["edges"]] == ["0", "1", "2"], result
    print("Header in both directions", result, flush=True)
    frame.locator("#bar-width").press("Home")
    more = frame.locator("#resource-bar .rc-overflow-toggle")
    more.click()
    frame.locator('[data-filter="video"]').click()
    expect(frame.locator("#assets article:visible")).to_have_count(1)
    frame.locator("#bar-width").press("End")
    expect(frame.locator('#resource-bar > .rc-filters [data-filter="video"]')).to_have_attribute("aria-pressed", "true")
    for end in ("right", "left"):
        frame.locator("#reverse-motion").click()
        expect(frame.locator("#timing-tracks")).to_have_attribute("data-end", end)
        assert frame.evaluate("document.documentElement.scrollWidth <= innerWidth")


def continuity(page):
    frame = scene(page, "gallery")
    search = frame.locator("#photo-search")
    search.fill("湖畔")
    search.evaluate("el => el.setSelectionRange(0, 1)")
    for width, folded in [(360, True), (1440, False)]:
        page.set_viewport_size({"width": width, "height": 800})
        settle(page)
        assert search.evaluate("""e => [e.value, e.selectionStart, e.selectionEnd,
            document.activeElement === e, !!e.closest('dialog[open]')]""") == ["湖畔", 0, 1, True, folded]
    frame = scene(page, "chat")
    draft = frame.locator("#message-input")
    draft.fill("保留这份草稿")
    page.locator("#size-toggle").click()
    page.locator("#presets button").first.click()
    for width, height in [(390, 844), (844, 390)]:
        if width == 844:
            page.locator("#size-toggle").click()
            page.locator("#size-swap").click()
            page.locator("#size-form [type=submit]").click()
        settle(page)
        assert frame.evaluate("() => [innerWidth, innerHeight]") == [width, height]
        expect(draft).to_have_value("保留这份草稿")
    page.locator("#size-reset").click()
    expect(draft).to_have_value("保留这份草稿")
    page.set_viewport_size({"width": 812, "height": 375})
    settle(page)
    assert frame.evaluate("() => document.querySelector('#send-message').getBoundingClientRect().bottom <= innerHeight")
    page.locator("#scene-toggle").click()
    page.keyboard.press("Escape")
    expect(page.locator("#scene-toggle")).to_be_focused()
    print("Search, selection, draft, rotation and keyboard passed", flush=True)


def return_paths(page):
    page.set_viewport_size({"width": 1280, "height": 820})
    gallery = scene(page, "gallery")
    gallery.locator("#photo-search").fill("")
    last = gallery.locator(".photo-open").last
    last.click()
    gallery.locator("#previous-photo").click()
    gallery.locator("#next-photo").press("Enter")
    expect(gallery.locator("#previous-photo")).to_be_focused()
    page.set_viewport_size({"width": 568, "height": 320})
    settle(page)
    page.keyboard.press("Escape")
    expect(last).to_be_focused()
    expect(last).to_be_in_viewport()

    chat = scene(page, "chat")
    chat.locator("#chat-back").click()
    for w, h in [(568, 320), (320, 280)]:
        page.set_viewport_size({"width": w, "height": h})
        settle(page)
        assert chat.locator("#conversation-list").evaluate("el => el.clientHeight >= el.firstElementChild.offsetHeight")
        chat.locator(".chat-skip").press("Enter")
        expect(chat.locator("#conversation-search")).to_be_focused()
        chat.locator("#conversation-search").fill("No matches here")
        clear = chat.locator("#clear-conversation-search")
        expect(clear).to_be_in_viewport(ratio=1)
        clear.click()
    page.set_viewport_size({"width": 360, "height": 640})
    tasks = scene(page, "tasks")
    more = tasks.locator("#tasks-scene .rc-overflow-toggle")
    more.click()
    assert tasks.locator("#task-filter").evaluate("el => el.offsetWidth >= el.closest('dialog').clientWidth - 20")
    tasks.locator("#task-filter").select_option("waiting")
    page.keyboard.press("Escape")
    tasks.locator("[data-task-action]:visible").first.press("Enter")
    expect(more).to_be_focused()
    assets = scene(page, "assets")
    top = assets.locator("#asset-grid").bounding_box()["y"]
    assets.locator("#asset-directory-toggle").click()
    expect(assets.locator("[data-asset-folder=all]")).to_be_visible()
    assert assets.locator("#asset-grid").bounding_box()["y"] == top
    page.keyboard.press("Escape")
    assets.locator("[data-asset-select]").first.check()
    assets.locator(".am-page-heading .rc-overflow-toggle").click()
    assert assets.locator("#asset-theme").evaluate("""el =>
      el.clientWidth >= el.parentNode.clientWidth - 20 && el.scrollHeight <= el.clientHeight + 1""")
    assets.locator("#asset-search").fill("no matches")
    page.keyboard.press("Tab")
    page.keyboard.press("Escape")
    assets.locator("#asset-clear-selection").click()
    expect(assets.locator("#asset-clear-filters")).to_be_focused()

    page.set_viewport_size({"width": 1280, "height": 820})
    page.locator("#tab-gallery").click()
    page.locator("#tab-settings").click()
    page.go_back()
    expect(page.locator("#tab-gallery")).to_be_focused()
    page.keyboard.press("ArrowDown")
    expect(page.locator("#tab-chat")).to_be_focused()
    print("Gallery origin, chat list, task and asset filters, history focus passed", flush=True)


def optics(page):
    frame = scene(page, "effects")
    frame.wait_for_function("() => document.querySelector('.glass-pane canvas')?.width > 1")
    frame.evaluate("""() => {
      const proto = CanvasRenderingContext2D.prototype;
      const put = proto.putImageData;
      window.paints = 0;
      proto.putImageData = function(...args) {
        if (this.canvas.closest('.glass-pane')) paints++;
        return put.apply(this,args);
      };
    }""")
    frame.locator("#glass-phase").press("Home")
    frame.locator("#glass-phase").press("End")
    settle(page)
    assert frame.evaluate("() => paints") == 0
    frame.locator("#glass-frost").press("End")
    frame.wait_for_function("() => paints >= 4")
    print("Moving the reflection left the photo strips unchanged. Frost repainted the rim.", flush=True)


def matrix(page, sizes):
    keys = page.locator(".tab").evaluate_all("tabs => tabs.map(t => t.hash.slice(1))")
    for key in keys:
        scene(page, key)
        for w, h in sizes:
            page.set_viewport_size({"width": w, "height": h})
            settle(page)
            problems = page.evaluate("""() => {
              const errors = [];
              const frame = document.querySelector('.pane:not([hidden],[inert]) iframe');
              for (const doc of [document, frame?.contentDocument].filter(Boolean)) {
                const root = doc.documentElement;
                if (root.scrollWidth > root.clientWidth+1) errors.push('root overflow');
                for (const bar of doc.querySelectorAll('.rc-bar,.conversation-header,.studio-viewport-footer,.index-head,.lab-toolbar,.proof-header')) {
                  if (!bar.clientWidth) continue;
                  if (bar.scrollWidth > bar.clientWidth+1 || bar.scrollHeight > bar.clientHeight+1)
                    errors.push('clipped ' + (bar.id || bar.className));
                  if (bar.matches('.rc-bar') && bar.offsetHeight > 68)
                    errors.push('tall ' + bar.className);
                }
                for (const el of doc.querySelectorAll('#send-message,.studio-statusbar,.scene-frame')) {
                  if (el.getBoundingClientRect().bottom > root.clientHeight + 1)
                    errors.push('below viewport ' + (el.id || el.className));
                }
              }
              return errors;
            }""")
            assert not problems, (key, w, h, problems)
    print(f"{len(keys)} scenes × {len(sizes)} viewport sizes passed", flush=True)


def interruption(page):
    page.emulate_media(reduced_motion="no-preference")
    # Start several cold loads in the same task and reverse a warm transition.
    page.evaluate("""() => {
      for (const key of ['assets','tasks','chat','gallery','overview','chat'])
        document.getElementById('tab-'+key).click();
    }""")
    page.wait_for_function("""() => document.querySelectorAll('.scene-frame[data-ready]').length === 4""")
    page.wait_for_function("""() => document.querySelectorAll('.pane:not([hidden])').length === 1""")
    expect(page.locator('.pane:not([hidden],[inert]) iframe')).to_have_attribute("data-file", "chat.html")
    page.evaluate("""async () => {
      document.getElementById('tab-gallery').click();
      await new Promise(requestAnimationFrame);
      document.getElementById('tab-chat').click();
    }""")
    expect(page.locator('.pane:not([hidden])')).to_have_count(1)
    expect(page.locator('.pane:not([hidden],[inert]) iframe')).to_have_attribute("data-file", "chat.html")


def benchmark(browser, url):
    """Measure synchronous JS/canvas draw time only, excluding the page compositor."""
    for dpr in (1, 2):
        page = browser.new_page(viewport={"width": 1600, "height": 960},
                                device_scale_factor=dpr, reduced_motion="reduce")
        page.goto(urljoin(url, "assets/components.html?standalone=1"))
        result = page.evaluate("""async () => {
          const img = document.querySelector('.glass-stage img');
          await img.decode();
          const canvas = document.createElement('canvas'), lens = RCPhotoGlass.create(canvas);
          const data = {width:580, height:226, fieldWidth:1180, fieldHeight:440, top:107, radius:32};
          const times = [];
          for (let i=0; i<115; i++) {
            data.left = 120 + 3*i;
            const start = performance.now();
            lens.draw(img,data);
            if (i >= 15) times.push(performance.now() - start);
          }
          times.sort((a,b) => a-b);
          return {canvas:[canvas.width,canvas.height], median_ms:(times[49]+times[50])/2, p95_ms:times[94]};
        }""")
        print(f"PhotoGlass.draw DPR {dpr}", {k: round(v, 2) if isinstance(v, float) else v
                                             for k, v in result.items()}, flush=True)
        page.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--browser", help="Optional Chromium executable")
    parser.add_argument("--url", help="Optional already-served Pages root")
    parser.add_argument("--benchmark", action="store_true", help="Only measure photo glass draw time")
    args = parser.parse_args()
    with serve(args.url) as url, sync_playwright() as driver:
        browser = launch(driver, args.browser)
        print("Chromium", browser.version, flush=True)
        if args.benchmark:
            benchmark(browser, url)
            browser.close()
            return
        for touch in [False, True]:
            page = browser.new_page(viewport={"width": 1440, "height": 900}, has_touch=touch, locale="zh-CN")
            errors = []
            page.on("pageerror", lambda exc: errors.append(str(exc)))
            page.goto(url)
            interruption(page)
            page.emulate_media(reduced_motion="reduce")
            priority(page)
            continuity(page)
            optics(page)
            return_paths(page)
            matrix(page, [(320, 280), (390, 844), (812, 375), (900, 900), (1280, 720),
                          (2560, 1440), (3440, 1440)])
            assert not errors, errors
            page.close()
        browser.close()


if __name__ == "__main__":
    main()
