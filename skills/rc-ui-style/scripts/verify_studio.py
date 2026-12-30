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
    search.fill("月色")
    search.evaluate("el => el.setSelectionRange(0, 1)")
    for width, folded in [(360, True), (1440, False)]:
        page.set_viewport_size({"width": width, "height": 800})
        settle(page)
        assert search.evaluate("""e => [e.value, e.selectionStart, e.selectionEnd,
            document.activeElement === e, !!e.closest('dialog[open]')]""") == ["月色", 0, 1, True, folded]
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


def check_chat_list(chat):
    """Test the two-line layout, including hidden rows after filtering."""
    assert chat.locator("#conversation-list").evaluate("""list => {
      const rows = [...list.querySelectorAll('.conversation-row:not([hidden])')];
      const left = document.querySelector('.conversation-search-field').getBoundingClientRect().left;
      return rows.length && list.clientHeight >= 56 && list.scrollWidth <= list.clientWidth &&
        rows.every((row,i) => {
          const box = q => row.querySelector(q).getBoundingClientRect();
          const r = row.getBoundingClientRect(), avatar = box('.chat-avatar');
          const name = box('strong'), time = box('.conversation-time');
          const preview = box('.conversation-preview'), badge = box('.conversation-unread');
          const expectedTop = i ? rows[i-1].getBoundingClientRect().bottom + 2
                                : list.getBoundingClientRect().top - list.scrollTop;
          return r.height === 56 && Math.abs(r.top-expectedTop) < 1 &&
            avatar.height === 42 && Math.abs(avatar.left-left) < 1 &&
            Math.abs(time.top-name.top) < 1 && name.right <= time.left &&
            (badge.width ? preview.right < badge.left : Math.abs(preview.right-time.right) < 1);
        });
    }"""), "Conversation list density or text alignment changed"


def return_paths(page):
    page.set_viewport_size({"width": 1280, "height": 820})
    gallery = scene(page, "gallery")
    gallery.locator("#photo-search").fill("")
    last = gallery.locator(".photo-open").last
    last.click()
    gallery.locator("#album-grid button").last.click()
    gallery.locator("#previous-photo").click()
    gallery.locator("#next-photo").press("Enter")
    expect(gallery.locator("#previous-photo")).to_be_focused()
    page.set_viewport_size({"width": 568, "height": 320})
    settle(page)
    page.keyboard.press("Escape")
    expect(gallery.locator("#album")).to_be_visible()
    page.keyboard.press("Escape")
    expect(last).to_be_focused()
    expect(last).to_be_in_viewport()

    chat = scene(page, "chat")
    chat.locator("#chat-back").click()
    for w, h in [(568, 320), (320, 280)]:
        page.set_viewport_size({"width": w, "height": h})
        settle(page)
        check_chat_list(chat)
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


def frost_quality(frame):
    """Measure subpixel deviation of a diagonal at its half-intensity crossing."""
    results = frame.evaluate("""async () => {
      const pattern = document.createElement('canvas');
      pattern.width = 1200;
      pattern.height = 600;
      const ctx = pattern.getContext('2d');
      ctx.fillRect(0,0,1200,600);
      ctx.fillStyle = 'white';
      ctx.beginPath();
      ctx.moveTo(0,78);
      ctx.lineTo(1200,522);
      ctx.lineTo(1200,600);
      ctx.lineTo(0,600);
      ctx.fill();
      const img = new Image();
      img.src = pattern.toDataURL();
      await img.decode();
      const canvas = document.createElement('canvas'), lens = RCPhotoGlass.create(canvas);
      const box = {width:600, height:300, fieldWidth:1200, fieldHeight:600, left:300, top:150, radius:32};
      const measurements = [];
      for (const frost of [0,1,2,3,4]) {
        lens.draw(img, {...box, frost});
        const {width, height} = canvas;
        const pixels = canvas.getContext('2d').getImageData(0,0,width,height).data;
        let sum = 0, squares = 0, count = 0, peak = 0;
        // Measure the center only. A constant subpixel translation is not aliasing.
        for (let x = Math.ceil(.16*width); x < .84*width; x++) {
          const red = y => pixels[4*(width*y+x)];
          let y = 1;
          while (y < height && red(y) < 127.5) y++;
          if (y === height) throw Error('Missing diagonal');
          const step = red(y) - red(y-1);
          const crossing = y - .5 + (127.5 - red(y-1)) / step;
          const error = (crossing/height - .5)*300 - ((x+.5)/width - .5)*600*.37;
          sum += error;
          squares += error*error;
          peak = Math.max(peak, step);
          count++;
        }
        measurements.push({width, height, peak, rms:Math.sqrt(squares/count - (sum/count)**2)});
      }
      const photo = lens.sample().photo;
      lens.draw(img, {...box, frost:4, left:308});
      if (lens.sample().photo !== photo) throw Error('Drag rebuilt filtered photo');
      lens.draw(img, {...box, frost:3});
      lens.draw(img, {...box, frost:4});
      if (lens.sample().photo !== photo) throw Error('A/B comparison lost cached photo');
      lens.release();
      if (lens.sample() || canvas.width !== 1) throw Error('Lens did not release');
      return measurements;
    }""")
    sizes = {(row["width"], row["height"]) for row in results}
    assert len(sizes) == 1 and results[0]["width"] >= 600, results
    assert results[0]["peak"] > 120 and results[2]["rms"] < .09 and results[4]["rms"] < .3, results
    assert all(a["peak"] > b["peak"] for a, b in zip(results, results[1:])), results
    print("Frost 0–4 diagonal deviation in CSS px", [round(row["rms"], 4) for row in results], flush=True)


def optics(page):
    frame = scene(page, "effects")
    frame.wait_for_function("() => document.querySelector('.glass-pane canvas')?.width > 1")
    frost_quality(frame)
    frame.evaluate("""() => {
      const proto = CanvasRenderingContext2D.prototype;
      const put = proto.putImageData;
      window.paints = 0;
      proto.putImageData = function(...args) {
        if (this.canvas.matches('.glass-pane > canvas:not(.rc-caustics)')) paints++;
        return put.apply(this,args);
      };
    }""")
    frame.locator("#glass-phase").press("Home")
    frame.locator("#glass-phase").press("End")
    settle(page)
    assert frame.evaluate("() => paints") == 0
    frame.locator("#glass-frost").press("End")
    frame.wait_for_function("() => paints >= 4")
    print("Scrubbing the sweep left the photo strips unchanged. Frost repainted the rim.", flush=True)


def rapid_photos(page):
    page.set_viewport_size({"width": 1440, "height": 900})
    scene(page, "overview")
    page.wait_for_function("() => document.querySelector('.photo-glass-image:not([hidden])')")
    # Predecode to exercise interruption, including the case of rapid reversals.
    page.evaluate("""async () => {
      const first = document.querySelector('#photo-background img');
      const preload = new Image();
      preload.src = first.src.replace('01-mountain','02-coast');
      await preload.decode();
    }""")
    for button, count in [("next", "02"), ("prev", "01"), ("next", "02")]:
        page.locator("#photo-" + button).evaluate("e => e.click()")
        page.wait_for_function("n => document.querySelector('#photo-counter').textContent.startsWith(n)", arg=count)
        assert page.evaluate("""() => {
          const photos = document.querySelectorAll('#photo-background img');
          const layers = document.querySelectorAll('.photo-glass-image:not([hidden])');
          return layers.length === photos.length && getComputedStyle(layers[0]).opacity === '1';
        }""")
    expect(page.locator(".photo-glass-image")).to_have_count(1)
    expect(page.locator("#photo-background img")).to_have_count(1)
    print("Rapid photo reversals retained the sampled lens", flush=True)


def spectrum(page):
    page.set_viewport_size({"width": 1440, "height": 900})
    page.emulate_media(reduced_motion="no-preference")
    frame = scene(page, "effects")
    auto = frame.locator("#glass-auto")
    expect(auto).to_be_enabled()
    frame.locator('.samples button[aria-label="波段"]').click()
    frame.wait_for_function("""() => document.querySelectorAll('.glass-stage > img').length === 1 &&
        document.querySelector('.glass-stage > img').src.includes('studio-print.svg')""")
    phase = frame.locator("#glass-phase")
    phase.evaluate("""el => {
      el.value = 43;
      el.dispatchEvent(new Event('input'));
    }""")
    settle(page)
    for state in ["off", "on"]:
        page.locator("#pattern-toggle").click()
        expect(frame.locator("html")).to_have_attribute("data-print", state)
    # Read both playback times in a single turn. Time spent between test commands
    # should not be counted as a discontinuity in an actively running sweep.
    distances = frame.evaluate("""() => {
      const compare = document.querySelector('#glass-compare');
      const auto = document.querySelector('#glass-auto');
      const pane = document.querySelector('#glass-pane');
      const pos = () => RCSweep.progress(pane) * 390;
      const geometry = () => ['.glass-stage', '#glass-pane', '#tiles'].flatMap(selector => {
        const rect = document.querySelector(selector).getBoundingClientRect();
        return [rect.y, rect.height];
      });
      const ref = geometry();
      const offsets = [];
      const start = pos();
      for (let i=0; i<8; i++) {
        compare.click();
        offsets.push(...geometry().map((n,j) => n-ref[j]));
        compare.click();
        offsets.push(pos()-start);
      }
      auto.click();
      offsets.push(pos()-start);
      return offsets;
    }""")
    assert max(map(abs, distances)) < .5, distances
    frame.wait_for_function("() => +document.querySelector('#glass-phase').value > 48")
    frame.wait_for_function("""() =>
      document.querySelector('.rc-sweep-band')?.getAnimations().some(a =>
        a.effect.getTiming().direction === 'normal' && a.effect.getTiming().duration === 390) && +document.querySelector('#glass-phase').value < 85""")
    shift = frame.evaluate("""() => {
      const auto = document.querySelector('#glass-auto');
      const pane = document.querySelector('#glass-pane');
      const pos = () => RCSweep.progress(pane) * 390;
      auto.click();
      const paused = pos();
      auto.click();
      const error = Math.abs(pos()-paused);
      auto.click();
      return error;
    }""")
    assert shift < .5, shift
    # Two external selections in one frame must replace, never queue.
    assert frame.evaluate("""() => {
      const pane = document.querySelector('#glass-pane');
      const box = pane.getBoundingClientRect();
      const x = box.left - 48, y = box.top + 25;
      for (const clientX of [box.right + 35, x]) {
        RCSweep.switchFrom(pane, new MouseEvent('click', {clientX, clientY:y, detail:1}));
      }
      const check = () => {
        const rect = pane.querySelector('.rc-sweep-band').getBoundingClientRect();
        return pane.querySelectorAll('.rc-sweep-reflection[data-cover]').length === 1 &&
          Math.abs(rect.x+rect.width/2-x) < 1.1 && Math.abs(rect.y+rect.height/2-y) < 1.1;
      };
      if (!check()) return false;
      RCSweep.seek(pane, .3);
      if (!check()) return false;
      RCSweep.play(pane, .3);
      return check();
    }""")
    frame.wait_for_function("() => !document.querySelector('#glass-pane .rc-sweep-reflection')")
    frame.locator("#glass-replay").click()
    phase.press("Home")
    gain = frame.locator("#glass-dispersion")
    pane = frame.locator("#glass-pane")
    # The middle of the left rim can fall entirely in one flat stripe.
    # Sample both bevels across the color transitions, excluding the corners.
    pixels = """pane => {
      const c = pane.querySelector('canvas:not(.rc-caustics)');
      const ctx = c.getContext('2d');
      const strip = x => Array.from(ctx.getImageData(x, .2*c.height, 14, .6*c.height).data);
      return [strip(2), strip(c.width-16), strip(c.width/2)];
    }"""
    for frost in (4, 2, 0):
        frame.locator("#glass-frost").evaluate("""(el, value) => {
          el.value = value;
          el.dispatchEvent(new Event('input'));
        }""", frost)
        gain.press("Home")
        settle(page)
        left, right, center = pane.evaluate(pixels)
        gain.press("End")
        settle(page)
        split_left, split_right, after = pane.evaluate(pixels)
        assert center == after, frost
        for flat, split in ((left, split_left), (right, split_right)):
            assert flat[1::4] == split[1::4], "Green channel moved with dispersion"
            assert sum(abs(x-y) for x,y in zip(flat, split)) > len(flat) // 4, frost
    pane.evaluate("""el => {
      for (let i=0; i<3; i++) el.click();
      for (const wave of el.querySelectorAll('.rc-ripple-wave')) {
        const anim = wave.getAnimations()[0];
        anim.pause();
        anim.currentTime = 180;
      }
    }""")
    settle(page)
    assert pane.evaluate("""el => {
      const c = el.querySelector('.rc-caustics');
      return el.querySelectorAll('.rc-ripple-wave').length === 2 &&
        !c.hidden && c.width*c.height <= 54000 &&
        c.getContext('2d').getImageData(0,0,c.width,c.height).data.some((n,i) => i%4 === 3 && n>20);
    }""")
    for width in [520, 460, 390, 320]:
        page.set_viewport_size({"width": width, "height": 844})
        settle(page)
        assert frame.evaluate("""() => {
          const controls = Array.from(document.querySelectorAll('.glass-sliders input'));
          return controls.length === 4 && controls.every(el =>
            el.offsetTop === controls[0].offsetTop && el.offsetWidth >= 44 &&
            el.parentElement.scrollWidth <= el.parentElement.clientWidth + 1);
        }"""), width
    page.set_viewport_size({"width": 1440, "height": 900})
    settle(page)
    frame.locator("#low-power").check()
    expect(pane.locator(".rc-caustics")).to_be_hidden()
    assert pane.evaluate("el => [...el.querySelectorAll('canvas')].every(c => c.width === 1)")
    frame.locator("#low-power").uncheck()
    page.emulate_media(reduced_motion="reduce")
    print("Glass geometry, outward sweep resumption, RGB rim, ripple budget and pattern toggle passed", flush=True)


def identity_and_focus(page):
    page.set_viewport_size({"width": 1280, "height": 800})
    page.emulate_media(reduced_motion="no-preference")
    scene(page, "overview")
    field = page.locator(".rc-focus-field")
    texture = """el => {
        const s = getComputedStyle(el).backgroundImage;
        return [(s.match(/radial-gradient/g)||[]).length,(s.match(/linear-gradient/g)||[]).length];
    }"""
    paper = page.locator(".overview")
    assert paper.evaluate(texture) == [1, 0]
    page.locator("#shell-theme").click()
    assert paper.evaluate(texture) == [0, 2]
    top = page.locator("#scene-index").evaluate("el => el.offsetTop")
    page.locator("#pattern-toggle").click()
    assert paper.evaluate(texture) == [0, 0]
    assert top == page.locator("#scene-index").evaluate("el => el.offsetTop")
    page.locator("#pattern-toggle").click()
    page.locator("#shell-theme").click()
    # Sample the actual CSS transitions, independent of the host frame rate.
    page.locator("#size-toggle").focus()
    progress = page.evaluate("""async () => {
      document.getElementById('size-toggle').click();
      await Promise.resolve();
      const field = document.querySelector('.rc-focus-field');
      const d = document.getElementById('size-picker');
      const box = d.getBoundingClientRect();
      const travel = field.getAnimations().find(a => a.transitionProperty === '--rc-reach');
      const entry = d.getAnimations().find(a => a.transitionProperty === 'opacity');
      if (!travel || !entry) throw new Error('Missing first-open transition');
      const at = t => {
        travel.pause();
        travel.currentTime = travel.effect.getTiming().duration*t;
        return Number(getComputedStyle(field).getPropertyValue('--rc-reach'));
      };
      const samples = [at(0),at(.25),at(.6),at(1)];
      travel.play();
      return [parseFloat(field.style.getPropertyValue('--rc-x'))-box.x-box.width/2,
        parseFloat(field.style.getPropertyValue('--rc-y'))-box.y-box.height/2, ...samples];
    }""")
    x, y, start, quarter, later, end = progress
    assert max(abs(x), abs(y)) < 1 and start == 0 and .35 < quarter < later < end == 1, progress
    # Close, reopen before the old exit finishes, and verify its cleanup cannot
    # hide the new field. Native Escape must still restore the original focus.
    page.evaluate("""async () => {
      const d = document.getElementById('size-picker');
      d.close();
      await new Promise(requestAnimationFrame);
      document.getElementById('size-toggle').click();
    }""")
    page.wait_for_timeout(425)
    expect(field).to_have_css("opacity", "1")
    page.keyboard.press("Escape")
    expect(field).to_be_hidden()
    expect(page.locator("#size-toggle")).to_be_focused()

    frame = scene(page, "components")
    local = frame.locator(".rc-focus-field")
    frame.locator("#symbol-open").click()
    expect(local).to_have_css("opacity", "1")
    expect(field).to_have_css("opacity", "1")
    assert field.evaluate("el => getComputedStyle(el).clipPath.startsWith('polygon')")
    assert frame.locator("[data-rc-tone=light]").evaluate(texture) == [1, 0]
    assert frame.locator("[data-rc-tone=dark]").evaluate(texture) == [0, 2]
    for key in ["favorite", "like", "pin", "bookmark", "filter", "share", "download", "more"]:
        frame.locator(f"#symbol-options [data-key={key}]").click()
        expect(frame.locator(f"figure [data-symbol={key}] path")).to_have_count(2)
    page.keyboard.press("Escape")
    expect(frame.locator("#symbol-open")).to_be_focused()
    expect(local).to_be_hidden()
    expect(field).to_be_hidden()
    frame.locator("#performance").check()
    frame.locator("#symbol-open").click()
    expect(local).to_have_css("backdrop-filter", "none")
    expect(local).to_have_attribute("data-static", "")
    page.keyboard.press("Escape")
    frame.locator("#performance").uncheck()

    page.emulate_media(reduced_motion="reduce")
    gallery = scene(page, "gallery")
    star = gallery.locator(".favorite-button").first
    svg = star.locator("svg")
    expect(svg).to_have_attribute("data-symbol", "favorite")
    shape = svg.locator("path").get_attribute("d")
    assert gallery.locator('[data-symbol="favorite"] path').evaluate_all(
        "paths => paths.length >= 4 && paths.every(p=>p.getAttribute('d')===paths[0].getAttribute('d'))")
    assert shape != frame.locator('[data-symbol="like"] path').first.get_attribute("d")
    node = star.element_handle()
    initial = star.get_attribute("aria-pressed")
    star.click()
    assert node.evaluate('e=>e.isConnected') and star.get_attribute("aria-pressed") != initial
    star.click()
    expect(star).to_have_attribute("aria-pressed", initial)
    gallery.locator(".photo-open").first.click()
    expect(gallery.locator(".rc-focus-field")).to_have_attribute("data-static", "")
    page.keyboard.press("Escape")
    expect(field).to_be_hidden()
    print("Surface tones, symbol identity, radial reveal, rapid reversal and fallbacks passed", flush=True)


def compact_controls(page, touch):
    """Compare the actual control faces and anchors after a layout change."""
    height = 44 if touch else 28
    page.emulate_media(reduced_motion="reduce")
    page.set_viewport_size({"width": 2346, "height": 1265})
    tasks = scene(page, "tasks")
    expect(page.locator("#size-toggle")).to_have_css("height", f"{height}px")
    for w, h in [(2560, 1440), (1440, 900), (890, 900), (890, 1440), (2346, 1265)]:
        page.set_viewport_size({"width": w, "height": h})
        settle(page)
        assert page.evaluate("""() => {
          const box = el => el.getBoundingClientRect();
          const rail = document.querySelector('.rail');
          const [overview, apps, tools] = rail.querySelectorAll('.tab-group');
          const icons = document.documentElement.dataset.compact === 'true';
          const spacing = (previous, group) => {
            const first = group.querySelector('.tab');
            const title = group.querySelector('.group-title');
            return box(group).top - box(previous).bottom === (icons ? 6 : 12) &&
              (icons ? box(first).top - box(group).top === 7 :
                box(first).top - box(title).bottom === 6 && box(title).top === box(group).top) &&
              box(first.nextElementSibling).top - box(first).bottom === 2;
          };
          return box(overview).top - box(rail.querySelector('.brand')).bottom === 8 &&
            spacing(overview, apps) && spacing(apps, tools) &&
            getComputedStyle(rail,'::after').backgroundImage === 'none';
        }"""), ("Sidebar alignment or group spacing changed", w, h)
    assert tasks.evaluate("""height => {
      const rects = ['pause-running','task-search','task-filter','wb-theme','start-waiting']
        .map(id => document.getElementById(id).getBoundingClientRect());
      const select = getComputedStyle(document.getElementById('task-filter'));
      return rects.every((r,i) => r.height === height && r.top === rects[0].top &&
        (!i || Math.abs(r.left - rects[i-1].right - 6) < 1)) &&
        select.paddingLeft === '10px' && parseFloat(select.paddingRight) >= 27 &&
        select.backgroundImage.includes('rc-chevron.svg') &&
        select.backgroundPositionX.includes('10px');
    }""", height), "Mismatched toolbar or unbalanced select"
    for w, h in [(1280, 720), (890, 521), (320, 480), (1440, 900)]:
        page.set_viewport_size({"width": w, "height": h})
        settle(page)
        expect(tasks.locator("#tasks-scene .rc-bar")).to_have_css("height", f"{height}px")
        if h > 520:
            assert page.evaluate("""() => {
              const active = document.querySelector('.tab[aria-selected=true]').getBoundingClientRect();
              const marker = document.querySelector('.nav-indicator').getBoundingClientRect();
              return Math.abs(active.y - marker.y) < 1 && active.bottom <= innerHeight + 1;
            }"""), (w, h)
    editor = scene(page, "editor")
    body = editor.locator("#draft-body")
    text = body.input_value()
    geometry = """() => ['#editor-form-panel','#editor-preview-panel','#restore-draft'].map(q => {
        const r = document.querySelector(q).getBoundingClientRect();
        return [r.top, r.bottom];
    })"""
    original = editor.evaluate(geometry)
    assert original[0] == original[1], original
    assert editor.locator("#draft-title").bounding_box()["y"] == editor.locator("#draft-category").bounding_box()["y"]
    body.fill("这是一段较长的预览文字。\n\n" * 100)
    settle(page)
    assert editor.locator(".wb-article").evaluate("el => el.scrollHeight > el.clientHeight")
    assert editor.evaluate(geometry) == original, "Preview expanded the page"
    body.fill(text)
    gallery = scene(page, "gallery")
    expect(gallery.locator("#photo-sort")).to_have_css("height", f"{height}px")
    page.emulate_media(forced_colors="active")
    assert gallery.locator("#photo-sort").evaluate(
        "el => getComputedStyle(el).appearance !== 'none' && getComputedStyle(el).backgroundImage === 'none'")
    page.emulate_media(forced_colors="none")
    scene(page, "font-comparison")
    page.set_viewport_size({"width": 1200, "height": 521})
    settle(page)
    expect(page.locator("#tab-font-comparison")).to_be_in_viewport(ratio=0.99)
    page.set_viewport_size({"width": 1440, "height": 900})
    chat = scene(page, "chat")
    check_chat_list(chat)
    chat.locator("#conversation-search").fill("周末")
    expect(chat.locator(".conversation-row:visible")).to_have_count(1)
    check_chat_list(chat)
    chat.locator("#conversation-search").fill("")
    message = chat.get_by_role("textbox", name="消息", exact=True)
    expect(message).to_be_visible()
    assert chat.evaluate("""touch => {
      const center = el => el.y + el.height/2;
      const box = selector => document.querySelector(selector).getBoundingClientRect();
      const bar = box('.composer-bar'), main = box('#chat-main'), attach = box('#attach-message');
      const send = box('#send-message'), field = box('#message-input');
      return bar.height === (touch ? 48 : 40) && main.bottom - bar.bottom === 8 &&
        Math.abs(bar.left - main.left - (main.right - bar.right)) < 1 &&
        attach.right < field.left && field.right < send.left &&
        [attach,field,send,box('.account-avatar')].every(r => Math.abs(center(r)-center(bar)) < 1) &&
        !!document.querySelector('#attach-message [data-symbol=attach] path') &&
        !!document.querySelector('#send-message [data-symbol=send] path') &&
        !document.querySelector('#send-message').textContent.trim();
    }""", touch), "Floating composer height, alignment or icon order changed"
    before = chat.locator("#message-form").bounding_box()
    message.fill("确认收件时间")
    message.press("Enter")
    expect(chat.locator("#chat-send-status")).to_contain_text("本地消息")
    assert chat.locator("#message-form").bounding_box() == before, "Send feedback moved the input"
    for w,h in [(390,844), (320,280), (812,375)]:
        page.set_viewport_size({"width": w, "height": h})
        settle(page)
        message.fill("长消息换行。\n" * 60)
        settle(page)
        assert chat.evaluate("""() => {
          const box = q => document.querySelector(q).getBoundingClientRect();
          const input = document.getElementById('message-input');
          return input.scrollHeight > input.clientHeight &&
            box('.message-thread:not([hidden]) .chat-message:last-child').bottom <= box('#message-form').top &&
            box('#message-form').top > box('.conversation-header').bottom &&
            box('#send-message').bottom <= innerHeight;
        }"""), (w,h)
    message.fill("")
    page.set_viewport_size({"width": 1440, "height": 900})
    settle(page)
    lab = scene(page, "effects")
    assert lab.evaluate("""height => {
      const a = document.querySelector('.glass-header').getBoundingClientRect();
      const b = document.querySelector('.bench-heading').getBoundingClientRect();
      return a.top < 32 && a.height === height && b.height === height &&
        Math.abs(a.top - b.top) < 1 && !document.querySelector('.lab-header');
    }""", height), "Duplicate or uneven effects headings"
    # Cross the sample-grid threshold in both directions. Only the glass
    # stage can request additional height, never the thumbnails beside it.
    assert lab.evaluate("""() => {
      const stage = document.querySelector('.glass-stage');
      const bench = document.querySelector('.optics-bench');
      const samples = [...document.querySelectorAll('.samples button')];
      const original = stage.style.minHeight;
      const rows = new Set();
      let last = null;
      try {
        for (const delta of [1,-1]) {
          for (let i = 0; i <= 230; i++) {
            stage.style.minHeight = (delta === 1 ? 180 + i : 410 - i) + 'px';
            const h = bench.offsetHeight;
            if (last !== null && Math.abs(h - last) > 1) return false;
            if (samples.some(e => e.offsetHeight < 44)) return false;
            rows.add(new Set(samples.map(e => e.offsetTop)).size);
            last = h;
          }
        }
        return rows.has(1) && rows.has(2);
      } finally { stage.style.minHeight = original; }
    }"""), "Sample grid changed bench height or shrank its touch targets"
    theme = lab.locator(".bench-heading [data-rc-theme-toggle]")
    theme.click()
    expect(theme).to_have_attribute("aria-pressed", "true")
    theme.click()
    expect(theme).to_have_attribute("aria-pressed", "false")
    print("Sidebar spacing, toolbar metrics, editor columns, compact chat list, receipt and lab headings passed", flush=True)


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
                const canvas = doc.querySelector('.wb-main,.reference-app .main-content,.am-main,.lab,.type-shell,body:has(.demo-wrap)');
                if (doc !== document && canvas && canvas.clientWidth >= root.clientWidth - 1) {
                  const sceneStyle = getComputedStyle(canvas);
                  const chrome = getComputedStyle(document.querySelector('.chrome'));
                  for (const edge of ['paddingLeft','paddingRight']) {
                    const scrollbar = edge === 'paddingRight' ? frame.clientWidth - root.clientWidth : 0;
                    if (Math.abs(parseFloat(sceneStyle[edge]) + scrollbar - parseFloat(chrome[edge])) > 1)
                      errors.push('scene inset ' + edge + ' ' + sceneStyle[edge] + ' + ' + scrollbar + ' vs ' + chrome[edge]);
                  }
                }
                if (root.scrollWidth > root.clientWidth+1) errors.push('root overflow');
                for (const bar of doc.querySelectorAll('.rc-bar,.conversation-header,.studio-viewport-footer,.index-head,.lab-toolbar,.proof-header,.symbol-strip')) {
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


def alignment(browser, url):
    """Measure the live shell in both directions, including fractional device pixels."""
    probe = (SKILL / "scripts/check_alignment.js").read_text(encoding="utf-8")
    cases = [
        (2560, 1440, 16), (1440, 900, 16), (1100, 720, 16), (1099, 720, 16),
        (761, 521, 16), (760, 521, 16), (571, 520, 16), (570, 520, 16),
        (390, 844, 16), (320, 280, 16), (320, 568, 20), (320, 640, 32),
        (540, 650, 24), (844, 390, 16), (900, 900, 16), (1280, 720, 20), (3440, 1440, 16),
    ]
    for touch in [False, True]:
        errors = []
        page = browser.new_page(has_touch=touch, device_scale_factor=1.25 if touch else 1,
                                reduced_motion="reduce", locale="zh-CN")
        page.on("pageerror", lambda exc: errors.append(str(exc)))
        page.goto(url)
        page.evaluate("() => document.fonts.ready.then(() => true)")

        def check(state):
            settle(page)
            issues = page.evaluate(probe)
            assert not issues, (touch, width, height, rem, state, issues)

        for width, height, rem in cases:
            page.set_viewport_size({"width": width, "height": height})
            page.evaluate("""n => {
                document.documentElement.style.fontSize = n + 'px';
                document.documentElement.dataset.theme = n === 20 ? 'dark' : 'light';
            }""", rem)
            page.mouse.move(0, 0)
            check("shell")
            for selector in ["#scene-toggle", ".chrome > .rc-overflow-toggle", "#size-toggle"]:
                button = page.locator(selector)
                if button.is_visible():
                    button.press("Enter")
                    expect(page.locator("dialog[open]")).to_have_count(1)
                    check(selector)
                    page.keyboard.press("Escape")
                    expect(button).to_be_focused()
            if width in (320, 1280, 2560):
                page.locator("#size-toggle").click()
                page.locator("#presets button").nth(6).click()
                page.locator("#size-toggle").click()
                expect(page.locator("#size-width")).to_have_value("2560")
                expect(page.locator("#size-height")).to_have_value("1440")
                check("desktop preview")
                page.locator("#size-auto").click()
                check("reset")
            if width in (390, 1100):
                page.evaluate("""() => {
                    for (const el of document.querySelectorAll('#current-label,#scene-label,.card-caption strong')) {
                        el.dataset.original = el.textContent;
                        el.textContent += ' · Studio 長いタイトル'.repeat(8);
                    }
                }""")
                check("long labels")
                page.evaluate("""() => {
                    for (const el of document.querySelectorAll('[data-original]')) {
                        el.textContent = el.dataset.original;
                        delete el.dataset.original;
                    }
                }""")
        assert not errors, errors
        page.close()
        print(f"Shell alignment passed: {len(cases)} cases, {touch=}", flush=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--browser", help="Optional Chromium executable")
    parser.add_argument("--url", help="Optional already-served Pages root")
    parser.add_argument("--alignment", action="store_true", help="Only check shell and popup alignment")
    parser.add_argument("--benchmark", action="store_true", help="Only measure photo glass draw time")
    args = parser.parse_args()
    with serve(args.url) as url, sync_playwright() as driver:
        browser = launch(driver, args.browser)
        print("Chromium", browser.version, flush=True)
        if args.benchmark:
            benchmark(browser, url)
            browser.close()
            return
        alignment(browser, url)
        if args.alignment:
            browser.close()
            return
        for touch in [False, True]:
            page = browser.new_page(viewport={"width": 1440, "height": 900}, has_touch=touch, locale="zh-CN")
            errors = []
            page.on("pageerror", lambda exc: errors.append(str(exc)))
            page.goto(url)
            rapid_photos(page)
            interruption(page)
            page.emulate_media(reduced_motion="reduce")
            priority(page)
            continuity(page)
            optics(page)
            spectrum(page)
            return_paths(page)
            matrix(page, [(320, 280), (390, 844), (812, 375), (900, 900), (1280, 720),
                          (2560, 1440), (3440, 1440)])
            identity_and_focus(page)
            compact_controls(page, touch)
            assert not errors, errors
            page.close()
        browser.close()


if __name__ == "__main__":
    main()
