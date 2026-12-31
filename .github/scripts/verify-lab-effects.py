"""Gate Pages on shell alignment and the reduced-transparency exhibit."""
import sys
from io import BytesIO
from pathlib import Path

from PIL import Image, ImageChops, ImageStat
from playwright.sync_api import expect, sync_playwright

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "skills/rc-ui-style/scripts"))
from verify_studio import alignment


def snapshot(element):
    return Image.open(BytesIO(element.screenshot(scale="css"))).convert("L")


def changed(a, b):
    assert a.size == b.size, "Compared regions changed size"
    histogram = ImageChops.difference(a, b).histogram()
    return sum(histogram[18:]) / sum(histogram)


def set_phase(slider, value):
    slider.evaluate("""async (input, value) => {
        input.value = value;
        input.dispatchEvent(new Event('input', {bubbles: true}));
        // The sampled crest follows the CSS band on the next animation frame.
        await new Promise(requestAnimationFrame);
        await new Promise(requestAnimationFrame);
    }""", value)


def check_ripple(target):
    # Extend only the capture window. Freeze the production animation at one-third
    # of its progress and compare identical button/focus states with the wave hidden.
    target.evaluate("el => el.style.setProperty('--rc-ripple-duration', '60000ms')")
    target.click()
    wave = target.locator(":scope > .rc-ripple-wave")
    expect(wave).to_be_visible()
    wave.evaluate("""el => {
        const animation = el.getAnimations().find(a => a.animationName === (el.parentElement.id === 'feedback' ? 'rc-dot-feedback' : 'rc-ripple'));
        animation.pause();
        animation.currentTime = animation.effect.getTiming().duration / 3;
    }""")
    if target.get_attribute("id") == "feedback":
        assert wave.evaluate("""el => {
          const s = getComputedStyle(el);
          return s.transform === 'none' && s.maskImage.includes('radial-gradient') &&
            s.backgroundSize.includes('12px') && parseFloat(s.getPropertyValue('--rc-dot-front')) > 0;
        }""")
    painted = snapshot(target)
    wave.evaluate("el => el.style.visibility = 'hidden'")
    assert changed(painted, snapshot(target)) > .01, "Ripple did not paint visible rings"
    target.evaluate("el => el.style.removeProperty('--rc-ripple-duration')")


def verify(page, site):
    cdp = page.context.new_cdp_session(page)
    cdp.send("Emulation.setEmulatedMedia", {"features": [
        {"name": "prefers-reduced-transparency", "value": "reduce"},
        {"name": "prefers-reduced-motion", "value": "no-preference"},
    ]})
    page.goto(site.rstrip("/") + "/#effects")
    lab = page.locator('iframe[data-file="effects.html"]').element_handle().content_frame()
    assert lab is not None
    expect(lab.locator("#profile")).to_be_enabled()
    assert lab.evaluate("matchMedia('(prefers-reduced-transparency: reduce)').matches")
    lab.locator("#profile").select_option("showcase")
    lab.locator("#surface").select_option("glass")
    lab.locator("#accent").select_option("blue")

    pane = lab.locator("#glass-pane")
    stage = lab.locator(".glass-stage")
    phase = lab.locator("#glass-phase")
    replay = lab.locator("#glass-replay")
    expect(replay).to_be_enabled()
    expect(phase).to_be_enabled()
    lab.wait_for_function("""() => {
        const canvas = document.querySelector('#glass-pane canvas');
        const photo = document.querySelector('.glass-stage img');
        return photo.complete && photo.naturalWidth && canvas && !canvas.hidden &&
            canvas.getContext('2d').getImageData(canvas.width / 2, canvas.height / 2, 1, 1)
                  .data.slice(0, 3).some(v => v > 0);
    }""")
    replay.click()
    expect(pane.locator(".rc-sweep-band")).to_be_visible()
    set_phase(phase, 0)
    base = snapshot(pane)
    assert ImageStat.Stat(base).stddev[0] > 18, "Glass is a flat block"

    # Hide only the lens for a reference crop with identical geometry.
    scene = snapshot(stage)
    raw = Image.open(BytesIO(stage.screenshot(scale="css", style="#glass-pane { visibility: hidden !important }"))).convert("L")
    box, field = pane.bounding_box(), stage.bounding_box()
    x, y = box["x"] - field["x"], box["y"] - field["y"]
    w, h = box["width"], box["height"]

    def difference(region):
        roi = tuple(round(n) for n in region)
        return ImageStat.Stat(ImageChops.difference(scene.crop(roi), raw.crop(roi))).mean[0]

    center = difference((x + .42*w, y + .42*h, x + .58*w, y + .58*h))
    # Sample inside both vertical bevels, away from the CSS silhouette and corners.
    edge = min(14, w * .06)
    left = difference((x + 2, y + .2*h, x + edge, y + .8*h))
    right = difference((x+w-edge, y + .2*h, x+w-2, y + .8*h))
    rim = (left + right) / 2
    assert rim > 12 and rim > center * 1.35, f"Expected a clear center and refracting rim: {center=:.1f}, {rim=:.1f}"
    compare = lab.locator("#glass-compare")
    compare.click()
    expect(pane).to_be_hidden()
    compare.click()
    # Visibility returns at the start of the fade. A partial fade would register
    # as a change in both halves, even when the sweep is on the correct side.
    expect(pane).to_be_visible()
    expect(pane).to_have_css("opacity", "1")
    restored = snapshot(pane)
    assert changed(base, restored) < .02, "The lens changed after returning from original view"

    # Measure radial variation in texture space, independent of outward scale.
    spread = []
    for value in (10, 45, 78):
        set_phase(phase, value)
        spread.append(pane.evaluate("""el => {
            const c = el.querySelector('.rc-sweep-band').shadowRoot.querySelector('canvas');
            const n = c.width, mid = n / 2;
            const rgba = c.getContext('2d').getImageData(0, 0, n, n).data;
            const radii = Array.from({length: 96}, (_, i) => {
                const a = i * Math.PI / 48;
                let sum = 0, weight = 0;
                for (let r = 1; r < mid; r++) {
                    const x = Math.floor(mid + r * Math.cos(a));
                    const y = Math.floor(mid + r * Math.sin(a));
                    const alpha = rgba[4 * (y * n + x) + 3];
                    sum += alpha * r;
                    weight += alpha;
                }
                return sum / weight;
            });
            return Math.max(...radii) - Math.min(...radii);
        }"""))
    assert spread[0] < 2 and 4 < spread[1] < spread[2] * .8, spread
    print("Crest spread at 10%, 45%, 78%:", spread)
    # A single crest expands outwards, with a clear wake behind it.
    radii = []
    for value in (30, 55):
        set_phase(phase, value)
        lit = snapshot(pane)
        assert changed(base, lit) > .025
        radii.append(pane.evaluate("""el => {
            const band = el.querySelector('.rc-sweep-band');
            const b = band.getBoundingClientRect(), p = el.getBoundingClientRect();
            if (Math.abs(b.x + b.width/2 - p.x) > 1) throw Error('Origin moved');
            return b.width / 2;
        }"""))
    assert radii[1] > radii[0] * 1.5, radii
    # Isolate the halftone from the crest. A ring alone must not pass.
    dots = pane.locator(".rc-sweep-halftone")
    expect(dots).to_be_visible()
    dots.evaluate("el => el.style.visibility = 'hidden'")
    bare = snapshot(pane)
    dots.evaluate("el => el.style.removeProperty('visibility')")
    assert changed(lit, bare) > .008, "Missing visible halftone trail"
    set_phase(phase, 18)
    set_phase(phase, 55)
    assert changed(lit, snapshot(pane)) < .002, "Seeking changed dot ages"
    assert dots.evaluate("""el => {
        const c = el.shadowRoot.querySelector('canvas');
        const ctx = c.getContext('2d');
        const center = ctx.getImageData(0,c.height/2-6,12,12).data;
        return !center.some((v,i) => i%4 === 3 && v);
    }"""), "Expired dots remained at the origin"
    set_phase(phase, 0)
    check_ripple(pane)
    pad = lab.locator("#feedback")
    check_ripple(pad)
    lab.locator("#reduce-motion").check()
    expect(replay).to_be_disabled()
    expect(phase).to_be_enabled()
    pad.click()
    expect(pad.locator(".rc-ripple-wave")).to_have_count(0)
    lab.locator("#reduce-motion").uncheck()
    for mode in ("flat", "solid", "outline"):
        lab.locator("#surface").select_option(mode)
        expect(replay).to_be_enabled()
        expect(phase).to_be_enabled()
        set_phase(phase, 45)
        expect(pane.locator(".rc-sweep-band")).to_be_visible()
        if mode == "flat":
            expect(pane.locator(".flat-backdrop")).to_be_visible()
            assert pane.locator(".flat-backdrop").evaluate("""c => c.width < c.clientWidth / 4 &&
                c.getContext('2d').getImageData(0,0,c.width,c.height).data.some(v => v)""")
    lab.locator("#low-power").check()
    expect(pane).to_have_attribute("data-material", "solid")
    expect(phase).to_be_disabled()
    expect(replay).to_be_disabled()


def film(browser,base):
    """Capture compositor frames, including interrupted and stalled transitions."""
    import base64
    p=browser.new_page(viewport={"width":1200,"height":800},reduced_motion="no-preference",locale="zh-CN")
    p.set_default_timeout(5000)
    errors=[]
    p.on("pageerror",lambda e: errors.append(str(e)))
    p.on("console",lambda msg: print(msg.text) if msg.text.startswith("missing-control") else None)
    c=p.context.new_cdp_session(p)
    frames=[]
    def collect(e):
        frames.append((e["metadata"]["timestamp"],e["data"]))
        c.send("Page.screencastFrameAck",{"sessionId":e["sessionId"]})
    c.on("Page.screencastFrame",collect)
    def begin():
        frames.clear()
        c.send("Page.startScreencast",{"format":"jpeg","quality":78,"maxWidth":600,"maxHeight":400,"everyNthFrame":1})
        p.wait_for_timeout(100)
    def finish(label):
        p.wait_for_timeout(450)
        c.send("Page.stopScreencast")
        prev=None
        stats=[]
        for start in range(0,len(frames),48):
            batch=frames[start:start+48]
            strip=Image.new("RGB",(8*120,80*((len(batch)+7)//8)))
            for j,(stamp,data) in enumerate(batch):
                im=Image.open(BytesIO(base64.b64decode(data))).convert("RGB")
                if prev is not None:
                    diff=ImageStat.Stat(ImageChops.difference(im,prev)).mean
                    stats.append((round(sum(diff)/3,1),round(1000*(stamp-frames[start+j-1][0]))))
                prev=im
                strip.paste(im.resize((120,80)),(j%8*120,j//8*80))
            buf=BytesIO()
            strip.save(buf,"JPEG",quality=76)
            print("FILM",label,start,base64.b64encode(buf.getvalue()).decode(),flush=True)
        print("DELTA",label,len(frames),stats,flush=True)
    def burst(scene,label,steps):
        begin()
        for step in steps:
            if isinstance(step,int):p.wait_for_timeout(step)
            elif step=="Esc":p.keyboard.press("Escape")
            else:
                sel,_,val=step.partition("=")
                scene.evaluate("""([sel,val])=>{
                  const e=document.querySelector(sel);
                  if(!e){console.warn('missing-control',sel);return}
                  if(val){e.value=val;for(const t of ['input','change']) e.dispatchEvent(new Event(t,{bubbles:true}))}
                  else e.click()
                }""",[sel,val])
                p.wait_for_timeout(65)
        finish(label)
    p.goto(base.rstrip("/")+"/#overview")
    p.wait_for_timeout(550)
    burst(p,"home",["#photo-next","#photo-next","#photo-prev","#photo-next",400,"#size-toggle","Esc"])
    held=[]
    p.route("**/reference.html*",lambda r:held.append(r))
    begin()
    p.locator("#tab-gallery").click()
    p.wait_for_timeout(950)
    assert held, "Slow frame was not intercepted"
    for r in held:r.continue_()
    p.unroute("**/reference.html*")
    p.wait_for_timeout(600)
    finish("delay")
    burst(p,"interrupt",["#tab-chat","#tab-tasks","#tab-effects","#tab-overview",400])
    routes=p.evaluate("RCStudioRoutes.scenes.map(s=>[s.id,s.file])")
    for name,file in routes[1:]:
        begin()
        p.evaluate("id=>document.querySelector('#tab-'+id).click()",name)
        el=p.locator(f'iframe[data-file="{file}"]')
        expect(el).to_have_attribute("data-ready","true")
        sc=el.element_handle().content_frame()
        sc.wait_for_function("id=>document.documentElement.dataset.studioRoute===id",arg=name)
        finish("page-"+name)
        cases={
          "gallery":[".photo-open",120,"#album-grid button",100,"#next-photo","#next-photo","#previous-photo","#detail-zoom","#detail-zoom","#close-detail",430,"#album-close",430,".rc-trash",".rc-trash",500,".rc-delete-back button"],
          "chat":["#show-unread-conversations","#show-all-conversations","#chat-info-toggle","Esc"],
          "agentlink":["#run",180,"#run","#refresh"],
          "assets":["#asset-sort=name","#asset-sort=size","[data-asset-open]",100,"Esc",240,"[data-asset-open]","Esc"],
          "viewport3d":["#view-top","#view-front","#view-right","#reset-view","#object-torus","#focus-selected",240,"#reset-view"],
          "clist":["#in","#in","#out","#fit",".device","Esc"],
          "analytics":["nav button:nth-child(2)","nav button:nth-child(3)","nav button:nth-child(4)","nav button:nth-child(5)","#period=2025","#clear"],
          "composer":["#connections","nav button:nth-child(2)","nav button:nth-child(1)","#save","Esc","#connections"],
          "tasks":["#pause-running","[data-task-open]","Esc",240,"[data-task-cancel]","Esc"],
          "files":["#file-select-all","#file-select-all","[data-file-open]","Esc"],
          "editor":["#draft-title=Review","#restore-draft","Esc"],
          "settings":["#cover-setting","#reset-settings","#cancel-settings"],
          "effects":[".samples button:nth-child(2)",320,".samples button:nth-child(3)",".samples button:nth-child(4)",".samples button:nth-child(1)","#glass-compare","#glass-compare","#glass-replay"],
          "components":["#symbol-open","Esc",200,"#list-view","#list-view","#bar-width=42"],
          "typography":["#type-guides","#type-size=21","#reset-type",".handbook summary",".handbook details summary"],
          "font-comparison":["input=对齐测试 123"]
        }
        burst(sc,name,cases[name])
        if name=="agentlink":
            expect(sc.locator("#refresh")).to_be_enabled()
            sc.locator("#draft").fill("保留草稿")
            sc.locator("#refresh").click()
            expect(sc.locator("#refresh")).to_have_text("恢复草稿")
            sc.locator("#refresh").click()
            expect(sc.locator("#draft")).to_have_value("保留草稿")
            expect(sc.locator('article[data-label="Agent 接管"]')).to_have_count(1)
        extras={
          "chat":[".conversation-row:nth-child(2)",".conversation-row:nth-child(3)","#message-input=预览消息","#send-message","#chat-info-toggle","#mute-conversation","Esc"],
          "assets":["#asset-select-all","#asset-clear-selection","#asset-search=木","#asset-clear-filters"],
          "viewport3d":["#projection-mode=orthographic","#grid-toggle","#axes-toggle","#axes-toggle","#grid-toggle","#projection-mode=perspective","#object-sphere","#position-x=1.5","#reset-transform","#zoom-in","#zoom-out"],
          "composer":["#codec=AV1","#res=720p","#crf=18","#connections","#connections","#overwrite","#cancel"],
          "tasks":["#task-select-all","#clear-task-selection","#task-search=索引","#clear-task-filters"],
          "files":["#file-search=README","#file-search=png","#clear-file-filters"],
          "settings":["#transparency-setting","#transparency-setting","#cover-setting","#cancel-settings"],
          "components":["#show-meta","#list-view","#reverse-motion","#theme","#theme"]
        }
        if name in extras:
            burst(sc,"extra-"+name,extras[name])
        if name=="effects":
            sc.locator("[data-rc-next]").first.scroll_into_view_if_needed()
            p.wait_for_timeout(400)
            burst(sc,"carousel",["[data-rc-next]",420,"[data-rc-prev]",120,"[data-rc-next]","[data-rc-next]","[data-rc-prev]"])
            expect(sc.locator(".rc-slide-out")).to_have_count(0)
            expect(sc.locator("[data-rc-slide][aria-current=true]")).to_have_count(1)
            sc.locator(".samples").scroll_into_view_if_needed()
            burst(sc,"material",["#surface=flat","#surface=outline","#surface=solid","#surface=glass","#accent=blue","#accent=copper"])
            burst(sc,"flat",["#surface=flat",".samples button:nth-child(2)",".samples button:nth-child(3)",300,"#surface=glass"])
            sc.locator("[data-rc-option]").first.scroll_into_view_if_needed()
            burst(sc,"filter",["[data-rc-option]:nth-of-type(2)","[data-rc-option]:nth-of-type(3)","[data-rc-option]:nth-of-type(1)"])
            sc.locator("#feedback").scroll_into_view_if_needed()
            burst(sc,"feedback",["#feedback","#feedback","#feedback","#inspect-card"])
        if name=="gallery":
            expect(sc.locator("dialog[open]")).to_have_count(0)
            begin()
            card=sc.locator(".photo-open").first
            card.hover()
            p.wait_for_timeout(240)
            p.mouse.move(1,1)
            p.wait_for_timeout(75)
            card.hover()
            expect(card.locator("img")).to_have_count(4)
            p.wait_for_timeout(95)
            p.mouse.move(2,2)
            p.wait_for_timeout(60)
            card.hover()
            expect(card.locator("img")).to_have_count(4)
            p.wait_for_timeout(340)
            p.mouse.move(2,2)
            finish("cover")
            burst(sc,"gallery-sort",["#photo-sort=name","#photo-sort=default","#photo-search=晴","#photo-search=xxx","#clear-search","#selection-toggle","#select-all","#selection-toggle"])
            burst(sc,"viewer-reverse",[".photo-open",410,"#album-grid button",300,"#next-photo","#previous-photo",300,"#close-detail",370,"#album-close"])
        if name=="components":
            burst(sc,"rails",[".free input=160",".bound input=130",".signed input=-80",".signed button",".free button"])
        if name=="typography":
            expect(sc.locator(".alignment-grid article")).to_have_count(32)
            burst(sc,"guides",[".alignment-atlas input",".alignment-atlas input",".alignment-atlas input"])
            sc.locator(".alignment-atlas input").check()
            for i in range(0,32,4):
                loc=sc.locator(".alignment-grid article")
                for j in range(i,i+4):
                    frame=loc.nth(j).screenshot(type="jpeg",quality=78)
                    print("RULEIMG",j,base64.b64encode(frame).decode(),flush=True)
    # Stall the shared preview resource before any thumbnail can populate the cache.
    late=[]
    p.route("**/02-coast.jpg*",lambda r:late.append(r))
    p.goto(base.rstrip("/")+"/assets/effects.html?standalone=1",wait_until="domcontentloaded")
    p.locator(".glass-stage > img").first.evaluate("e=>e.decode()")
    p.wait_for_timeout(400)
    begin()
    p.locator(".samples button").nth(2).click()
    p.wait_for_timeout(640)
    assert late and p.locator(".glass-stage > img").last.evaluate("e=>e.src.includes('03-forest')")
    p.locator(".samples button").nth(3).click()
    p.wait_for_timeout(400)
    for req in late:req.continue_()
    p.unroute("**/02-coast.jpg*")
    finish("late-image")
    expect(p.locator(".glass-stage > img")).to_have_count(1)
    assert p.locator(".glass-stage > img").last.evaluate("e=>e.src.includes('04-architecture')")
    print("FILM_ERRORS",errors,flush=True)
    assert not errors,errors
    p.close()


def visual_review(browser, base):
    import base64
    for width,height in [(1366,900),(390,844),(812,375)]:
        p=browser.new_page(viewport=dict(width=width,height=height), reduced_motion="reduce")
        p.goto(base.rstrip("/")+"/#overview")
        p.set_default_timeout(4000)
        def shot(label):
            p.wait_for_timeout(180)
            im=Image.open(BytesIO(p.screenshot()))
            im.thumbnail((480,510))
            buf=BytesIO()
            im.convert("RGB").save(buf,"JPEG",quality=66)
            print("RCIMG",width,label,base64.b64encode(buf.getvalue()).decode(),flush=True)
        def click(scene,selector):
            scene.locator(selector).first.evaluate("e=>e.click()")
        for name,file in p.evaluate("RCStudioRoutes.scenes.map(s=>[s.id,s.file])"):
            p.evaluate("n=>location.hash=n",name)
            expect(p.locator("#tab-"+name)).to_have_attribute("aria-selected","true")
            scene=p
            if file:
                el=p.locator(f'iframe[data-file="{file}"]')
                expect(el).to_have_attribute("data-ready","true")
                scene=el.element_handle().content_frame()
                scene.wait_for_function("id=>document.documentElement.dataset.studioRoute===id",arg=name)
            shot(name)
            if name=="viewport3d":
                expect(scene.locator("#axis-nav button")).to_have_count(6)
                click(scene,"#view-right")
                expect(scene.locator("#view-right")).to_have_attribute("aria-pressed","true")
                shot("axisX")
                click(scene,"#view-top")
                expect(scene.locator("#view-top")).to_have_attribute("aria-pressed","true")
                shot("axisY")
                click(scene,"#reset-view")
            if name=="typography":
                scene.evaluate("document.fonts.ready")
                assert scene.evaluate("""() => {
                    const ctx=document.createElement('canvas').getContext('2d');
                    const labels=[...document.querySelectorAll('.alignment-grid text[data-center]')];
                    return labels.length>=60 && labels.every(el=>{
                        const s=getComputedStyle(el);
                        ctx.font=s.fontWeight+' '+s.fontSize+' '+s.fontFamily;
                        const m=ctx.measureText(el.textContent);
                        const center=+el.getAttribute('y')+(m.actualBoundingBoxDescent-m.actualBoundingBoxAscent)/2;
                        return Math.abs(center-Number(el.dataset.center))<=0.5;
                    });
                }""")
                shot("atlas")
                scene.locator(".handbook summary").first.scroll_into_view_if_needed()
                click(scene,".handbook summary")
                click(scene,".handbook details summary")
                shot("rules")
            if name=="components":
                for kind,n,target in [("free",170,170),("bound",170,100),("signed",-42,-42)]:
                    field=scene.locator(".rail-row."+kind+" input").first
                    field.fill(str(n))
                    field.press("Tab")
                    expect(field).to_have_value(str(target))
                shot("rails")
            if name=="analytics":
                for i in range(1,scene.locator("nav button").count()):
                    scene.locator("nav button").nth(i).evaluate("e=>e.click()")
                    shot("chart"+str(i))
            if name=="editor":
                scene.locator("#draft-body").fill("Review")
            if name=="composer":
                scene.locator("#crf").press("ArrowUp")
            for sel in dict(overview=["#scene-toggle","#size-toggle"],gallery=[".photo-open"],assets=["[data-asset-open]"],chat=["#chat-info-toggle"],clist=[".device"],composer=["#save","#overwrite"],tasks=["[data-task-open]","[data-task-cancel]"],files=["[data-file-open]"],editor=["#restore-draft"],components=["#symbol-open"]).get(name,[]):
                click(scene,sel)
                shot(name+sel)
                if name=="gallery":
                    click(scene,"#album-grid button")
                    shot("viewer")
                    p.keyboard.press("Escape")
                    p.wait_for_timeout(200)
                if scene.locator("dialog[open]").count():
                    p.keyboard.press("Escape")
                    p.wait_for_timeout(200)
        p.close()


def verify_photo_motion(browser, base):
    for transparency in ("no-preference", "reduce"):
        page = browser.new_page(viewport={"width": 1366, "height": 900})
        cdp = page.context.new_cdp_session(page)
        cdp.send("Emulation.setEmulatedMedia", {"features": [
            {"name":"prefers-reduced-transparency", "value":transparency},
            {"name":"prefers-reduced-motion", "value":"no-preference"},
        ]})
        page.goto(base)
        lens = page.locator("#overview-photo-glass")
        canvas = lens.locator(".photo-glass-image")
        expect(canvas).to_be_visible()
        assert canvas.evaluate("""c => c.width > 1 && c.getContext('2d')
            .getImageData(0,0,c.width,c.height).data.some((v,i) => i%4 !== 3 && v > 40)""")
        page.wait_for_timeout(500)
        painted = snapshot(lens)
        canvas.evaluate("c => c.style.visibility='hidden'")
        assert changed(painted, snapshot(lens)) > .08, "Photo glass obscured"
        canvas.evaluate("c => c.style.removeProperty('visibility')")
        page.locator("#photo-next").click()
        expect(lens.locator(".rc-sweep-band")).to_be_visible(timeout=1200)
        expect(lens.locator(".rc-sweep-halftone")).to_be_visible(timeout=1200)
        page.locator("#tab-gallery").click()
        expect(page.locator("#scene-wave .rc-sweep-band")).to_be_visible(timeout=1200)
        expect(page.locator(".scene-curtain")).to_be_hidden()
        gallery = page.frame_locator('iframe[data-file="reference.html"]')
        expect(gallery.locator("#gallery-scene")).not_to_contain_text("null")
        card = gallery.locator(".photo-card").first
        trash = card.locator(".rc-trash")
        trash.click()
        trash.click()
        back = card.locator(".rc-delete-back")
        art = back.locator("img")
        expect(art).to_be_visible()
        page.wait_for_timeout(450)
        def sample(ms):
            return art.evaluate("""async (el, ms) => {
              const anim = el.getAnimations().find(a => a.animationName === 'rc-retreat');
              if (!anim || anim.effect.getTiming().duration !== 10000) throw Error('No retreat');
              anim.pause(); anim.currentTime = ms;
              await new Promise(requestAnimationFrame);
              const s = getComputedStyle(el);
              return [Number(s.opacity), parseFloat(s.filter.slice(5))];
            }""", ms)
        first = sample(500)
        early = snapshot(back)
        middle = sample(5500)
        last = sample(9500)
        assert first[0] > middle[0] > last[0] and first[1] < middle[1] < last[1]
        assert changed(early, snapshot(back)) > .08, "Cover did not visibly fade"
        print("Photo motion", transparency, first, middle, last)
        back.locator("button").click()
        expect(back).to_have_count(0)
        page.close()


def verify_examples(browser, base):
    page = browser.new_page(viewport={"width":1366,"height":900}, reduced_motion="reduce")
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    def visit(name):
        page.goto(base.rstrip("/") + "/assets/" + name + ".html?standalone=1")
    visit("clist")
    expect(page.locator(".device")).to_have_count(12)
    page.locator("#fit").click()
    size = page.locator("#scale").inner_text()
    page.locator("#in").click()
    assert page.locator("#scale").inner_text() != size
    page.locator("#fit").click()
    page.locator(".device").first.click()
    expect(page.locator("dialog")).to_be_visible()
    page.keyboard.press("Escape")
    visit("analytics")
    tabs = page.locator("nav button")
    assert page.evaluate("shooting.length > 0 && shooting.filter(x=>x.raw).length+shooting.filter(x=>x.jpg).length > shooting.length")
    page.locator("#period").select_option("2026")
    tabs.nth(1).click()
    page.locator("td button:enabled").first.click()
    expect(page.locator("[data-remove]")).to_have_count(3)
    page.locator("#clear").click()
    tabs.nth(2).click()
    expect(page.locator(".curve")).to_have_count(2)
    tabs.nth(3).click()
    expect(page.locator(".calendar button")).to_have_count(1096)
    page.locator(".calendar button:enabled").first.click()
    expect(page.locator("[data-remove]")).to_have_count(2)
    tabs.nth(4).click()
    expect(page.locator(".donut")).to_be_visible()
    visit("composer")
    output = page.locator('#wires [data-side="out"]')
    expect(output).to_have_count(2)
    page.locator("#crf").focus()
    page.keyboard.press("ArrowUp")
    expect(output).to_have_count(1)
    expect(page.locator(".clip small").nth(2)).to_contain_text("23")
    page.locator("#overwrite").click()
    page.locator("#cancel").click()
    expect(output).to_have_count(1)
    page.locator("#overwrite").click()
    page.locator("form .link").click()
    expect(output).to_have_count(2)
    page.locator("#save").click()
    page.locator("#name").fill("示例 24")
    page.locator("form .link").click()
    page.reload()
    expect(page.locator(".preset")).to_have_count(5)
    page.locator(".preset").first.press("Alt+Shift+ArrowDown")
    page.locator("#search").fill("原画")
    expect(page.locator(".preset")).to_have_count(1)
    page.locator("#reset").click()
    page.set_viewport_size({"width":390,"height":844})
    page.locator("#connections").click()
    expect(output).to_have_count(2)
    for name in ["composer","clist","analytics"]:
        visit(name)
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth + 1"), name
    assert not errors, errors
    page.close()


def verify_transitions(browser, base):
    page = browser.new_page(viewport={"width":1440,"height":900}, reduced_motion="no-preference")
    page.goto(base.rstrip("/") + "/#overview")
    page.wait_for_function("!!window.RCSweep && !!document.querySelector('#scene-wave')")
    routes = page.evaluate("RCStudioRoutes.scenes.map(s => s.id)")
    for name in routes[1:] + routes[:1]:
        print("Sweep", name, flush=True)
        page.locator("#tab-" + name).click()
        expect(page.locator("#scene-wave .rc-sweep-band")).to_have_count(1, timeout=1500)
        expect(page.locator("#tab-" + name)).to_have_attribute("aria-selected","true")
        expect(page.locator(".scene-curtain")).to_be_hidden(timeout=10000)
        expect(page.locator("#scene-wave .rc-sweep-band")).to_have_count(0)
    page.goto(base.rstrip("/") + "/assets/asset-manager.html?standalone=1")
    page.locator("[data-asset-open]").first.click()
    dlg = page.locator("#asset-detail-dialog")
    expect(dlg).to_be_visible()
    expect(page.locator(".rc-focus-field[data-active]")).to_be_visible()
    for width,height in [(320,280),(390,844),(439,700),(440,700),(441,700),(812,375),(1280,720),(2560,1440),(3440,1440)]:
        page.set_viewport_size({"width":width,"height":height})
        assert dlg.evaluate("""d => {
            const rect = s => d.querySelector(s).getBoundingClientRect();
            const body = d.querySelector('.am-dialog-body');
            return body.scrollWidth <= body.clientWidth + 1 &&
                Math.abs(rect('h2').left - rect('.am-detail-overview').left) <= 1 &&
                rect('#asset-save').bottom <= innerHeight + 1 && rect('h2').top >= 0;
        }"""), (width,height)
    page.close()


def verify_icon_labels(browser, base):
    page = browser.new_page(reduced_motion="reduce")
    page.goto(base)
    routes = page.evaluate("RCStudioRoutes.scenes.map(s => [s.id,s.file])")
    for width, height in [(1366,900),(390,844)]:
        page.set_viewport_size({"width":width,"height":height})
        for name, file in routes:
            page.evaluate("id => location.hash = id", name)
            expect(page.locator("#tab-" + name)).to_have_attribute("aria-selected", "true")
            scene = page
            if file:
                el = page.locator(f'iframe[data-file="{file}"]')
                expect(el).to_have_attribute("data-ready","true")
                scene = el.element_handle().content_frame()
                scene.wait_for_function("id => document.documentElement.dataset.studioRoute === id",arg=name)
            labels = scene.evaluate("""() => Array.from(document.querySelectorAll('button,a'))
                .filter(b => b.offsetWidth && b.querySelector('svg')?.getBoundingClientRect().width)
                .map(b => b.innerText.trim()).filter(Boolean)""")
            print("Icon audit", width, name, labels)
            if name == "components":
                symbols = scene.locator("#symbol-actions button, #symbol-options button")
                expect(symbols).to_have_count(12)
                assert symbols.evaluate_all("""buttons => buttons.every(b =>
                    b.getAttribute('aria-label') && b.querySelector('svg') && !b.textContent.trim())""")
            for selector in ["#detail-download","#download-photo","#detail-favorite","#favorite-selection",
                             "#glass-auto","#glass-replay","#glass-compare","[data-rc-theme-toggle]"]:
                control = scene.locator(selector).first
                if control.count() and control.locator("svg").count():
                    expect(control).to_have_text("")
                    assert control.get_attribute("aria-label"), selector
    page.close()


def verify_cover(browser, base):
    page = browser.new_page(viewport={"width": 1366, "height": 900})
    page.goto(base.rstrip("/") + "/assets/reference.html?standalone=1")
    page.evaluate("document.documentElement.dataset.studio = ''")
    card = page.locator(".photo-open").first
    images = card.locator("img")
    page.mouse.move(0, 0)
    card.hover()
    page.wait_for_timeout(120)
    page.mouse.move(0, 0)
    page.wait_for_timeout(400)
    assert images.count() == 1
    card.hover()
    expect(images).to_have_count(4)
    page.wait_for_timeout(340)
    gaps = images.evaluate_all("""nodes => {
        const [a,b,c,d] = nodes.map(n => n.getBoundingClientRect());
        return [b.left-a.right, d.left-c.right, c.top-a.bottom, d.top-b.bottom,
                a.right-c.right, b.left-d.left, a.bottom-b.bottom, c.top-d.top];
    }""")
    assert all(abs(g - 2) < .1 for g in gaps[:4]), gaps
    assert all(abs(g) < .1 for g in gaps[4:]), gaps
    page.mouse.move(0, 0)
    expect(images).to_have_count(1)
    coast = page.locator('[data-id="coast"] .photo-open')
    coast.hover()
    expect(coast.locator("img")).to_have_count(3)
    page.wait_for_timeout(350)
    gaps = coast.locator("img").evaluate_all("""nodes => {
        const [a,b,c] = nodes.map(n => n.getBoundingClientRect());
        return [b.left-a.right,c.left-a.right,c.top-b.bottom,a.top-b.top,a.bottom-c.bottom];
    }""")
    assert all(abs(g - 2) < .1 for g in gaps[:3]), gaps
    assert all(abs(g) < .1 for g in gaps[3:]), gaps
    tile = page.locator('.photo-card[data-id="coast"]')
    def centered(left, right):
        one, two = left.bounding_box(), right.bounding_box()
        assert abs(one["y"] + one["height"]/2 - two["y"] - two["height"]/2) <= 1, (one, two)
    centered(tile.locator(".photo-caption-copy"), tile.locator(".rc-trash"))
    before = tile.bounding_box()
    box = coast.bounding_box()
    assert abs(box["width"] / box["height"] - .8) < .01
    trash = tile.locator(".rc-trash")
    trash.click()
    expect(tile.locator(".rc-delete-back")).to_have_count(0)
    expect(coast.locator("img")).to_have_count(3)
    trash.click()
    back = tile.locator(".rc-delete-back")
    expect(back).to_be_visible()
    expect(back.locator("img")).to_have_count(1)
    assert back.locator("img").evaluate("i => i.src") == coast.locator("img").first.evaluate("i => i.src")
    page.wait_for_timeout(440)
    centered(back.locator("button"), back.locator("button span"))
    centered(back.locator("button svg"), back.locator("button span"))
    after = tile.bounding_box()
    assert all(abs(before[k]-after[k]) < 1 for k in before), (before, after)
    back.locator("button").click()
    expect(back).to_have_count(0)
    expect(coast).to_be_visible()
    def check_viewer():
        coast.click()
        album = page.locator("#album")
        expect(album).to_be_visible()
        expect(album.locator("button[data-detail-key]")).to_have_count(3)
        album.locator('[data-detail-key="coast"]').click()
        expect(album).to_have_attribute("data-rc-obscured","blur")
        dialog = page.locator("#photo-dialog")
        expect(dialog).to_be_visible()
        dialog.evaluate("el => Promise.allSettled(el.getAnimations().map(a => a.finished))")
        image = page.locator("#detail-image")
        download = page.locator("#download-photo")
        expect(download).to_have_accessible_name("下载照片")
        expect(download).to_have_text("")
        glyph = download.locator("svg")
        expect(glyph).to_be_visible()
        centered(download, glyph)
        btn, icon = download.bounding_box(), glyph.bounding_box()
        assert abs(btn["x"] + btn["width"]/2 - icon["x"] - icon["width"]/2) <= 1
        assert download.get_attribute("download") == "爱蜜莉雅 · 海风.jpg"
        assert image.bounding_box()["width"] >= page.viewport_size["width"] * .98
        assert image.bounding_box()["height"] >= page.viewport_size["height"] * .98
        page.locator("#detail-zoom").click()
        expect(page.locator("#detail-zoom")).to_have_attribute("aria-pressed","true")
        page.keyboard.press("ArrowRight")
        expect(page.locator("#detail-position")).to_have_text("3 / 3")
        expect(page.locator("#detail-zoom")).to_have_attribute("aria-pressed","false")
        page.locator(".detail-media").evaluate("""stage => {
            const point = clientY => new Touch({identifier:1, target:stage, clientX:100, clientY});
            stage.dispatchEvent(new TouchEvent("touchstart",{touches:[point(100)]}));
            stage.dispatchEvent(new TouchEvent("touchend",{changedTouches:[point(280)]}));
        }""")
        expect(page.locator("#detail-position")).to_have_text("2 / 3")
        expect(page.locator(".swipe-frame")).to_have_count(0)
        page.keyboard.press("ArrowDown")
        expect(page.locator("#detail-position")).to_have_text("3 / 3")
        page.keyboard.press("Escape")
        expect(dialog).to_be_hidden()
        expect(album).to_be_visible()
        expect(album.locator('[data-detail-key="lake"]')).to_be_focused()
        page.keyboard.press("Escape")
        expect(album).to_be_hidden()
        expect(coast).to_be_focused()
    check_viewer()
    page.set_viewport_size({"width":390,"height":844})
    check_viewer()
    centered(tile.locator(".photo-caption-copy"), tile.locator(".rc-trash"))
    page.emulate_media(reduced_motion="reduce")
    box = coast.bounding_box()
    assert abs(box["width"] / box["height"] - .8) < .01
    trash.click()
    tile.locator(".rc-cancel").click()
    expect(back).to_have_count(0)
    trash.click()
    trash.click()
    expect(back).to_be_visible()
    assert not tile.evaluate("e => e.getAnimations().length")
    page.locator("#photo-search").fill("海风")
    expect(back).to_be_visible()
    expect(back.locator("[role=status]")).to_have_text("已删除", timeout=12000)
    expect(back.locator("button")).to_be_disabled()
    page.locator("#restore-demo").click()
    expect(back).to_have_count(0)
    page.emulate_media(reduced_motion="no-preference")
    page.set_viewport_size({"width":1366,"height":900})
    page.goto(base)
    delayed = []
    page.route("**/reference-media/01-mountain.jpg*", lambda route: delayed.append(route))
    page.locator("#tab-gallery").click()
    expect(page.locator("#scene-wave .rc-sweep-band")).to_have_count(1, timeout=1200)
    mask = page.locator(".scene-curtain")
    page.wait_for_timeout(700)
    assert delayed, "Missing delayed gallery request"
    expect(mask).to_have_css("opacity", "1")
    assert mask.evaluate("el => getComputedStyle(el).backgroundImage === getComputedStyle(document.querySelector('#panel-overview')).backgroundImage")
    expect(page.locator("#scene-wave .rc-sweep-band")).to_have_count(0)
    for request in delayed:
        request.continue_()
    page.unroute("**/reference-media/01-mountain.jpg*")
    expect(mask).to_be_hidden(timeout=4500)
    page.locator("#tab-settings").click()
    page.wait_for_function("""() => {
        const d = document.querySelector('iframe[data-file="reference.html"]').contentDocument;
        return d.documentElement.dataset.studioRoute === 'settings';
    }""")
    expect(mask).to_be_hidden()
    page.locator("#tab-chat").click()
    page.locator("#tab-gallery").click()
    expect(page.locator("#tab-gallery")).to_have_attribute("aria-selected", "true")
    expect(page.locator(".scene-curtain")).to_be_hidden(timeout=6000)
    expect(page.locator("#scene-wave .rc-sweep-band")).to_have_count(0)
    page.emulate_media(reduced_motion="reduce")
    page.locator("#tab-chat").click()
    expect(page.locator(".scene-curtain")).to_be_hidden()
    page.close()


if __name__ == "__main__":
    # Install CJK glyphs in the temporary runner's user font directory.
    import subprocess, tempfile, shutil
    with tempfile.TemporaryDirectory() as tmp:
        if subprocess.run(["apt-get","download","fonts-noto-cjk"],cwd=tmp).returncode==0:
            subprocess.run(["dpkg-deb","-x",str(next(Path(tmp).glob("*.deb"))),tmp],check=True)
            fonts=Path.home()/".local/share/fonts"
            fonts.mkdir(parents=True,exist_ok=True)
            for font in Path(tmp).rglob("*.ttc"):
                shutil.copy(font,fonts)
            subprocess.run(["fc-cache","-f"],check=True)
    with sync_playwright() as playwright:
        with playwright.chromium.launch(channel="chrome") as browser:
            film(browser, sys.argv[1])
            alignment(browser, sys.argv[1])
            visual_review(browser, sys.argv[1])
            verify_photo_motion(browser, sys.argv[1])
            verify_examples(browser, sys.argv[1])
            verify_icon_labels(browser, sys.argv[1])
            verify_transitions(browser, sys.argv[1])
            verify_cover(browser, sys.argv[1])
            verify(browser.new_page(viewport={"width": 946, "height": 1536}), sys.argv[1])
    print("Rendered glass, sweep, button and glass ripples, and preference checks passed.")
