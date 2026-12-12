#!/usr/bin/env python3
"""Verify responsive reflow and stateful workflows in the offline UI references."""

import argparse
import json
import re
import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path
from playwright.sync_api import sync_playwright

sys.dont_write_bytecode = True
from reference_runtime import ASSETS, entry_url, frames, launch, matrix, metrics, new_context, observe, ready, source_hashes


FOLD_SEQUENCE = [(344, 882), (690, 829), (829, 690), (744, 860), (836, 842), (842, 836), (344, 882)]
SHORT_SEQUENCE = [(390, 844), (390, 640), (360, 480), (320, 360), (480, 360), (844, 390), (1440, 960)]


def require(condition, message):
    if not condition:
        raise AssertionError(message)


def activate(page, selector):
    control = page.locator(selector)
    if getattr(page, '_touch', False):
        control.tap()
    else:
        control.click()
    frames(page)


def resize(page, width, height):
    page.set_viewport_size({"width": width, "height": height})
    frames(page)
    actual = page.evaluate('() => [innerWidth, innerHeight]')
    require(abs(actual[0] - width) <= 1 and abs(actual[1] - height) <= 1,
            f'Requested viewport {[width, height]} became {actual}')
    if hasattr(page, '_resize_path'):
        page._resize_path.append(actual)


def canvas_state(page):
    return page.locator('#viewport-canvas').evaluate("""el => ({
        camera: JSON.parse(el.dataset.camera), scene: JSON.parse(el.dataset.sceneState),
        selected: el.dataset.selected, css: JSON.parse(el.dataset.cssSize),
        actualCss: [el.getBoundingClientRect().width, el.getBoundingClientRect().height],
        buffer: [el.width, el.height], renderScale: Number(el.dataset.renderScale),
        requestedDpr: Number(el.dataset.requestedDpr), draws: Number(el.dataset.drawCount),
        glError: Number(el.dataset.glError)
    })""")


def check_canvas(page):
    state = canvas_state(page)
    require(page.locator('body').get_attribute('data-renderer') == 'webgl2', 'WebGL 2 renderer is unavailable')
    require(state['glError'] == 0 and state['draws'] > 0, f'Canvas has no successful draw: {state}')
    require(0 < state['renderScale'] <= state['requestedDpr'] + 0.00001, 'Invalid drawing-buffer scale')
    for dimension in (0, 1):
        require(abs(state['css'][dimension] - state['actualCss'][dimension]) < 1,
                f'Rendered CSS dimensions differ from visible canvas: {state}')
        require(abs(state['buffer'][dimension] - state['css'][dimension] * state['renderScale']) <= 1,
                f'Drawing buffer no longer follows the CSS size and render scale: {state}')
    return state


def layout(page, touch=False, probe_hit_targets=False):
    measured = metrics(page)
    require(measured["documentWidth"] <= measured["viewportWidth"] + 1,
            f"Document overflow: {measured['documentWidth']} > {measured['viewportWidth']}")
    clipped = page.evaluate("""() => [...document.querySelectorAll('button,a[href],input,select,textarea')]
        .filter(el => el.checkVisibility({checkOpacity: true, checkVisibilityCSS: true}))
        .filter(el => { const r = el.getBoundingClientRect(); return r.width > 5 && r.height > 5; })
        .filter(el => { const r = el.getBoundingClientRect(); return r.left < -1 || r.right > innerWidth + 1; })
        .map(el => ({id: el.id, text: (el.getAttribute('aria-label') || el.textContent || '').trim().slice(0, 70),
                    left: Math.round(el.getBoundingClientRect().left), right: Math.round(el.getBoundingClientRect().right)}))""")
    require(not clipped, f"Controls clipped horizontally: {clipped}")
    local_clipping = page.evaluate("""() => {
        const problems = [];
        for (const el of document.querySelectorAll('button,a[href],input,select,textarea')) {
            if (!el.checkVisibility({checkOpacity:true,checkVisibilityCSS:true})) continue;
            const rect = el.getBoundingClientRect();
            if (rect.width < 5 || rect.height < 5) continue;
            let scrollableX = false, scrollableY = false;
            for (let parent = el.parentElement; parent && parent !== document.body; parent = parent.parentElement) {
                const style = getComputedStyle(parent), outer = parent.getBoundingClientRect();
                const left = outer.left + parent.clientLeft, top = outer.top + parent.clientTop;
                scrollableX ||= ['auto','scroll'].includes(style.overflowX) && parent.scrollWidth > parent.clientWidth;
                scrollableY ||= ['auto','scroll'].includes(style.overflowY) && parent.scrollHeight > parent.clientHeight;
                const clipX = ['hidden','clip'].includes(style.overflowX);
                const clipY = ['hidden','clip'].includes(style.overflowY);
                if ((!scrollableX && clipX && (rect.left < left-1 || rect.right > left+parent.clientWidth+1)) ||
                    (!scrollableY && clipY && (rect.top < top-1 || rect.bottom > top+parent.clientHeight+1))) {
                    problems.push({id:el.id || el.getAttribute('aria-label') || el.textContent.trim().slice(0,45),
                                   parent:parent.id || parent.className});
                    break;
                }
            }
        }
        return problems;
    }""")
    require(not local_clipping, f'Controls clipped by non-scrollable ancestors: {local_clipping}')
    if probe_hit_targets:
        blocked = page.evaluate("""() => {
            const modal = [...document.querySelectorAll('dialog:modal')].at(-1);
            return [...document.querySelectorAll('button,a[href],input,select,textarea')].filter(el => {
                if (el.disabled || (modal && !modal.contains(el)) ||
                    !el.checkVisibility({checkOpacity:true,checkVisibilityCSS:true}) ||
                    getComputedStyle(el).pointerEvents === 'none') return false;
                const r=el.getBoundingClientRect();
                if (r.width < 5 || r.height < 5 || r.top < 0 || r.bottom > innerHeight || r.left < 0 || r.right > innerWidth) return false;
                for (let parent=el.parentElement; parent && parent!==document.body; parent=parent.parentElement) {
                    const style=getComputedStyle(parent), box=parent.getBoundingClientRect();
                    if (['auto','scroll'].includes(style.overflowY) &&
                        (r.top < box.top+parent.clientTop || r.bottom > box.top+parent.clientTop+parent.clientHeight)) return false;
                    if (['auto','scroll'].includes(style.overflowX) &&
                        (r.left < box.left+parent.clientLeft || r.right > box.left+parent.clientLeft+parent.clientWidth)) return false;
                }
                const hit=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);
                return hit && hit !== el && !el.contains(hit);
            }).map(el => el.id || el.getAttribute('aria-label') || el.textContent.trim().slice(0,60));
        }""")
        require(not blocked, f'Visible controls covered at their hit-test center: {blocked}')
    if touch:
        small = page.evaluate("""() => [...document.querySelectorAll(
            'button,nav a,input[type=search],input[type=number],input[type=color],select,textarea,.wb-check-target,.am-card-check,.am-select-label,.studio-checkbox,.profile-switch')]
            .filter(el => el.checkVisibility({checkOpacity: true, checkVisibilityCSS: true}))
            .filter(el => { const r=el.getBoundingClientRect(); return r.width > 5 && r.height > 5 && (r.width < 43.5 || r.height < 43.5); })
            .map(el => ({id:el.id, text:(el.getAttribute('aria-label') || el.textContent || '').trim().slice(0,60),
                        width:el.getBoundingClientRect().width,height:el.getBoundingClientRect().height}))""")
        require(not small, f"Primary touch targets below 44 CSS px: {small}")
    if page.locator('#viewport-canvas').count() and page.locator('#viewport-canvas').is_visible():
        measured['canvas'] = check_canvas(page)
    return measured


def resize_widths(css_file):
    css = (ASSETS / css_file).read_text(encoding="utf-8")
    queries = ' '.join(re.findall(r'@media\s*([^\{]+)', css))
    points = {int(value) for value in re.findall(r'(?:min|max)-width:\s*(\d+)px', queries)}
    edges = {edge + offset for edge in points for offset in (-1, 0, 1) if edge + offset >= 320}
    samples = set(range(320, 1441, 32)) | set(range(1440, 2561, 64)) | {1440, 2560, 3440, 5120} | edges
    return sorted(samples, reverse=True) + sorted(samples) + [1440]


def height_sequence(css_file):
    css = (ASSETS / css_file).read_text(encoding='utf-8')
    queries = ' '.join(re.findall(r'@media\s*([^\{]+)', css))
    thresholds = {int(value) for value in re.findall(r'(?:min|max)-height:\s*(\d+)px', queries)}
    heights = {360, 480, 640, 844, 960} | {height + offset for height in thresholds for offset in (-1, 0, 1)}
    return [(390, height) for height in sorted(heights, reverse=True) + sorted(heights)]


def snapshot(page):
    return page.evaluate("""() => ({
        route: location.search,
        focus: document.activeElement.id || document.activeElement.getAttribute('aria-label') || document.activeElement.tagName,
        fields: Object.fromEntries([...document.querySelectorAll('input[id],select[id],textarea[id]')]
            .map(el => [el.id, ['checkbox','radio'].includes(el.type) ? el.checked : el.value])),
        selectedPhotos: [...document.querySelectorAll('.photo-card.is-selected')].map(el=>el.dataset.id),
        selectedTasks: [...document.querySelectorAll('[data-task-select]:checked')].map(el=>el.dataset.taskSelect),
        selectedFiles: [...document.querySelectorAll('[data-file-select]:checked')].map(el=>el.dataset.fileSelect),
        selectedAssets: [...document.querySelectorAll('[data-asset-select]:checked')].map(el=>el.dataset.assetSelect),
        conversation: document.body.dataset.currentConversation || null,
        messageCount: Number(document.body.dataset.messageCount) || null,
        profileMode: document.body.dataset.profileMode || null,
        activeStudioPane: document.body.dataset.activePane || null,
        canvas: document.querySelector('#viewport-canvas') ? {
            selected: document.querySelector('#viewport-canvas').dataset.selected,
            camera: JSON.parse(document.querySelector('#viewport-canvas').dataset.camera),
            scene: JSON.parse(document.querySelector('#viewport-canvas').dataset.sceneState)
        } : null,
        taskStates: [...document.querySelectorAll('[data-task-id]')].map(el=>({id:el.dataset.taskId,status:el.dataset.status,done:el.dataset.done})),
        openDialogs: [...document.querySelectorAll('dialog[open]')].map(el=>({id:el.id,title:el.querySelector('h2')?.textContent})),
        historyLength: history.length
    })""")


def check_resize_path(page, widths, check):
    for width in widths:
        resize(page, width, 960 if width > 700 else 844)
        layout(page)
        check()
    return len(widths)


def gallery_flow(page):
    page.locator('#photo-search').fill('.jpg')
    page.locator('#photo-sort').select_option('name')
    activate(page, '#selection-toggle')
    for photo in ('mountain', 'lake'):
        activate(page, f'[data-id="{photo}"] .photo-open')
    page.locator('#photo-search').focus()
    original = page.locator('#photo-search').element_handle()
    before_history = page.evaluate('history.length')

    def unchanged():
        require(page.locator('#photo-search').input_value() == '.jpg', 'Gallery search lost on resize')
        require(page.locator('#photo-sort').input_value() == 'name', 'Gallery sort lost on resize')
        ids = page.locator('.photo-card.is-selected').evaluate_all('(items) => items.map(el => el.dataset.id).sort()')
        require(ids == ['lake', 'mountain'], f'Gallery selection identity changed: {ids}')
        require(page.locator('#selection-count').inner_text() == '已选择 2 张', 'Gallery selection count changed')
        require(original.evaluate('(el) => el.isConnected && el === document.activeElement'), 'Search DOM/focus lost on resize')
        require(page.evaluate('history.length') == before_history, 'Resize added browser history')

    steps = check_resize_path(page, resize_widths('reference.css'), unchanged)
    for width, height in FOLD_SEQUENCE + SHORT_SEQUENCE + height_sequence('reference.css'):
        resize(page, width, height)
        unchanged()
        layout(page)
        steps += 1
    resize(page, 390, 640)
    activate(page, '#favorite-selection')
    require(page.locator('#favorite-count').inner_text() == '2', 'Batch favorite affected wrong count')
    require(page.locator('#selection-toggle').get_attribute('aria-pressed') == 'false', 'Batch action left selection mode active')
    activate(page, '[data-id="mountain"] .photo-open')
    title = page.locator('#detail-title').inner_text()
    for width, height in SHORT_SEQUENCE + FOLD_SEQUENCE:
        resize(page, width, height)
        require(page.locator('#photo-dialog').evaluate('(el) => el.open'), 'Photo detail closed on resize')
        require(page.locator('#detail-title').inner_text() == title, 'Photo detail object changed on resize')
        layout(page)
        steps += 1
    resize(page, 320, 360)
    activate(page, '#detail-favorite')
    require(page.locator('#detail-favorite').get_attribute('aria-pressed') == 'false', 'Short-window favorite action failed')
    activate(page, '#close-detail')
    require(page.locator('[data-id="mountain"] .photo-open').evaluate('(el) => el === document.activeElement'), 'Detail did not restore original source focus')
    resize(page, 1440, 960)
    page.locator('#theme-shortcut').focus()
    shortcut = page.locator('#theme-shortcut').element_handle()
    resize(page, 390, 640)
    require(shortcut.evaluate('(el) => el === document.activeElement && el.getClientRects().length > 0'), 'Theme shortcut disappears or loses focus')
    previous_theme = page.locator('body').get_attribute('data-theme')
    page.keyboard.press('Enter')
    require(page.locator('body').get_attribute('data-theme') != previous_theme, 'Theme action differs on narrow screen')
    resize(page, 2560, 600)
    activate(page, '[data-route="settings"]')
    activate(page, '[data-route="all"]')
    source = page.locator('[data-id="desert"] .photo-open')
    source.scroll_into_view_if_needed()
    source.focus()
    page.go_back()
    resize(page, 699, 600)
    page.go_forward()
    frames(page)
    require(source.evaluate('(el) => el === document.activeElement'), 'History return lost source identity')
    source_box = source.bounding_box()
    require(source_box and source_box['y'] >= 0 and source_box['y'] + source_box['height'] <= 601,
            f'History return left source focus outside the resized viewport: {source_box}')
    return {'checks': ['search', 'sort', 'selected IDs', 'focus and DOM identity', 'history', 'batch favorite', 'detail object', 'short-window actions', 'source focus', 'theme shortcut', 'history scroll anchor'], 'returned_source_box': source_box}


def settings_flow(page):
    page.locator('#density-setting').select_option('compact')
    page.locator('#motion-setting').check()
    page.locator('#transparency-setting').check()
    page.locator('#density-setting').focus()
    for width, height in FOLD_SEQUENCE + SHORT_SEQUENCE + height_sequence('reference.css'):
        resize(page, width, height)
        require(page.locator('#density-setting').input_value() == 'compact', 'Unsaved density lost')
        require(page.locator('#motion-setting').is_checked(), 'Unsaved motion preference lost')
        require(page.locator('#transparency-setting').is_checked(), 'Unsaved transparency preference lost')
        require(page.locator('#density-setting').evaluate('(el) => el === document.activeElement'), 'Settings focus lost on resize')
        layout(page)
    resize(page, 320, 360)
    activate(page, '#settings-form button[type=submit]')
    require(page.locator('#settings-status').inner_text() == '已保存', 'Settings did not save in short window')
    page.reload()
    ready(page)
    require(page.locator('#density-setting').input_value() == 'compact', 'Saved setting lost on reload')
    resize(page, 2560, 1440)
    page.locator('#density-setting').select_option('comfortable')
    resize(page, 390, 640)
    activate(page, '#cancel-settings')
    require(page.locator('#density-setting').input_value() == 'compact', 'Cancel semantics differ after resizing')
    return {'checks': ['unsaved settings', 'focus', 'save in short window', 'reload persistence', 'cancel restores saved value']}


def tasks_flow(page):
    page.locator('#task-filter').select_option('paused')
    page.locator('[data-task-select="catalog"]').check()
    page.locator('#task-search').focus()
    original = page.locator('#task-search').element_handle()
    before = page.locator('#task-selection-count').inner_text()

    def unchanged():
        require(page.locator('#task-filter').input_value() == 'paused', 'Task filter lost')
        require(page.locator('[data-task-select="catalog"]').is_checked(), 'Selected task ID lost')
        require(page.locator('#task-selection-count').inner_text() == before, 'Task selection count changed')
        require(original.evaluate('(el) => el.isConnected && el === document.activeElement'), 'Task search DOM/focus changed')

    steps = check_resize_path(page, resize_widths('workbench.css'), unchanged)
    for width, height in FOLD_SEQUENCE + SHORT_SEQUENCE + height_sequence('workbench.css'):
        resize(page, width, height)
        unchanged()
        layout(page)
        steps += 1
    page.locator('#task-filter').select_option('all')
    catalog = page.locator('[data-task-id="catalog"]')
    initial_done = int(catalog.get_attribute('data-done'))
    initial_events = page.locator('#task-events li').count()
    activate(page, '[data-task-action="catalog"]')
    require(catalog.get_attribute('data-status') == 'running', 'Continue did not resume the same task')
    require(page.locator('#task-events li').count() == initial_events + 1, 'One continue action emitted duplicate execution records')
    page.wait_for_function("() => Number(document.querySelector('[data-task-id=catalog]').dataset.done) > 48")
    resize(page, 5120, 1440)
    activate(page, '[data-task-action="catalog"]')
    require(catalog.get_attribute('data-status') == 'paused', 'Pause action differs in wide layout')
    paused_done = catalog.get_attribute('data-done')
    resize(page, 320, 360)
    page.wait_for_timeout(550)
    require(catalog.get_attribute('data-done') == paused_done, 'Paused progress changed after resizing')
    require(int(paused_done) > initial_done, 'Resumed task did not retain and advance its progress')
    failed = page.locator('[data-task-id="validate"]')
    activate(page, '[data-task-action="validate"]')
    require(failed.get_attribute('data-status') == 'running' and int(failed.get_attribute('data-done')) < 18,
            'Retry did not restart the failed task from a new count')
    activate(page, '[data-task-action="validate"]')
    require(failed.get_attribute('data-status') == 'paused', 'Retried task could not pause')
    activate(page, '#cancel-selected')
    require(page.locator('#wb-confirm-dialog').evaluate('(el) => el.open'), 'Task cancellation has no confirmation')
    confirmation = page.locator('#wb-confirm-items').inner_text()
    resize(page, 2560, 1440)
    require(page.locator('#wb-confirm-items').inner_text() == confirmation, 'Resize changed cancellation targets')
    activate(page, '#wb-confirm-cancel')
    require(page.locator('[data-task-select="catalog"]').is_checked(), 'Cancelling confirmation changed selection')
    resize(page, 360, 480)
    activate(page, '#cancel-selected')
    activate(page, '#wb-confirm-accept')
    page.locator('#task-filter').select_option('cancelled')
    require(catalog.is_visible() and catalog.get_attribute('data-status') == 'cancelled', 'Confirmed cancellation affected wrong task')
    require(failed.get_attribute('data-status') == 'paused', 'Cancelling selected task changed another object')
    return {'checks': ['filter', 'selected ID', 'focus and DOM identity', 'continue and pause', 'single action record', 'paused progress', 'retry', 'confirmation scope', 'cancel confirmation', 'short-window confirmation'],
            'progress': {'before_resume': initial_done, 'after_pause': int(paused_done)}}


def files_flow(page):
    page.locator('#file-sort').select_option('name')
    page.locator('[data-file-select="readme"]').check()
    activate(page, '[data-file-detail-action="readme"]')
    title = page.locator('#wb-detail-title').inner_text()
    detail_text = page.locator('#wb-detail-body pre').inner_text()
    for width, height in FOLD_SEQUENCE + SHORT_SEQUENCE + height_sequence('workbench.css') + [(5120, 1440), (2560, 1080), (320, 360)]:
        resize(page, width, height)
        require(page.locator('#wb-item-dialog').evaluate('(el) => el.open'), 'File detail closed on resize')
        require(page.locator('#wb-detail-title').inner_text() == title, 'File detail changed object')
        require(page.locator('#file-sort').input_value() == 'name', 'File sort lost')
        require(page.locator('[data-file-select="readme"]').is_checked(), 'File selection lost')
        layout(page)
    with page.expect_download() as download:
        activate(page, '#detail-download')
    require(download.value.suggested_filename == 'README.md', 'File detail downloaded a different object')
    downloaded_text = Path(download.value.path()).read_text(encoding='utf-8')
    require(downloaded_text == detail_text, 'Downloaded file differs from displayed detail content')
    activate(page, '#detail-close-button')
    source = page.locator('[data-file-detail-action="readme"]')
    require(source.evaluate('(el) => el === document.activeElement'), 'File dialog failed to restore source focus')
    source_box = source.bounding_box()
    require(source_box and source_box['y'] >= 0 and source_box['y'] + source_box['height'] <= 361,
            f'File source focus left outside short viewport: {source_box}')
    with page.expect_download() as download:
        activate(page, '#download-selected')
    exported = json.loads(Path(download.value.path()).read_text(encoding='utf-8'))
    require(len(exported) == 1 and exported[0]['name'] == 'README.md', 'Exported manifest has wrong object scope')
    require(exported[0]['size_bytes'] == len(downloaded_text.encode('utf-8')), 'Exported size does not match downloaded content')
    page.locator('#file-search').fill('no-match-rc')
    require(page.locator('#file-empty').is_visible(), 'File empty state not shown')
    resize(page, 1440, 960)
    activate(page, '#clear-file-filters')
    require(page.locator('[data-file-select="readme"]').is_checked(), 'Clearing filter lost existing selection')
    return {'checks': ['selected ID', 'sort', 'detail object', 'download content equality', 'source focus and visibility', 'selected manifest object and size', 'filter recovery'], 'exported_manifest': exported, 'returned_source_box': source_box}


def editor_flow(page):
    title = '跨分辨率草稿验证'
    body = '# 同一份草稿\n\n折叠、旋转和窗口变化后保留当前输入。\n\n第二段正文。'
    page.locator('#draft-title').fill(title)
    page.locator('#draft-body').fill(body)
    page.locator('#draft-body').focus()
    page.locator('#draft-body').evaluate('(el) => el.setSelectionRange(4, 10)')
    original = page.locator('#draft-body').element_handle()

    def unchanged():
        require(page.locator('#draft-title').input_value() == title, 'Draft title lost')
        require(page.locator('#draft-body').input_value() == body, 'Draft body lost')
        require(original.evaluate('(el) => el.isConnected'), 'Editor DOM rebuilt on resize')
        require(original.evaluate('(el) => el === document.activeElement && el.getClientRects().length > 0'), 'Editor input focus became hidden or changed')
        require(page.locator('#draft-body').evaluate('(el) => [el.selectionStart, el.selectionEnd]') == [4, 10], 'Text selection lost on resize')
        require(page.locator('#preview-title').inner_text() == title, 'Preview title diverged from draft')

    steps = check_resize_path(page, resize_widths('workbench.css'), unchanged)
    for width, height in FOLD_SEQUENCE + SHORT_SEQUENCE + height_sequence('workbench.css'):
        resize(page, width, height)
        unchanged()
        layout(page)
        steps += 1
    page.keyboard.type('续写')
    body = body[:4] + '续写' + body[10:]
    require(page.locator('#draft-body').input_value() == body, 'Typing after resize did not reach the same editor selection')
    resize(page, 390, 640)
    activate(page, '#editor-preview-tab')
    require(page.locator('#editor-preview-panel').is_visible(), 'Preview tab unavailable in narrow layout')
    resize(page, 2560, 1440)
    resize(page, 320, 360)
    require(page.locator('#editor-preview-panel').is_visible(), 'Active preview pane lost after widening and narrowing')
    page.evaluate("""() => {
        window.__rcOriginalSetItem = Storage.prototype.setItem;
        window.__rcSaveWrites = 0;
        window.__rcRejectSave = true;
        Storage.prototype.setItem = function(key, value) {
            if (key === 'rc-ui-workbench-draft-v1') {
                window.__rcSaveWrites++;
                if (window.__rcRejectSave) throw new DOMException('Audit storage failure', 'QuotaExceededError');
            }
            return window.__rcOriginalSetItem.call(this, key, value);
        };
    }""")
    activate(page, '#save-draft')
    visible_failure = page.locator('[role=status],[role=alert]').evaluate_all("items => items.some(el => el.checkVisibility() && el.textContent.includes('保存失败'))")
    require(visible_failure, 'Save failure from narrow preview has no visible feedback')
    require(page.evaluate('window.__rcSaveWrites') == 1, 'One failed save caused repeated storage writes')
    require(page.locator('#draft-body').input_value() == body, 'Save failure discarded draft')
    page.evaluate('window.__rcRejectSave = false')
    activate(page, '#save-draft')
    require('已保存' in page.locator('#draft-status').inner_text(), 'Save from preview failed in short window')
    require(page.evaluate('window.__rcSaveWrites') == 2, 'One retry caused repeated storage writes')
    page.evaluate('() => { Storage.prototype.setItem = window.__rcOriginalSetItem; }')
    page.reload()
    ready(page)
    require(page.locator('#draft-title').input_value() == title, 'Saved draft title lost on reload')
    require(page.locator('#draft-body').input_value() == body, 'Saved draft body lost on reload')
    activate(page, '#editor-edit-tab')
    page.locator('#draft-title').fill('尚未保存的修改')
    activate(page, '[data-wb-route="files"]')
    resize(page, 1440, 960)
    activate(page, '[data-wb-route="editor"]')
    require(page.locator('#draft-title').input_value() == '尚未保存的修改', 'Scene navigation discarded unsaved title')
    resize(page, 360, 480)
    activate(page, '#restore-draft')
    if page.locator('#wb-confirm-dialog').evaluate('(el) => el.open'):
        activate(page, '#wb-confirm-accept')
    require(page.locator('#draft-title').input_value() == title, 'Restore did not use saved draft')
    page.locator('#draft-title').fill('')
    activate(page, '#editor-preview-tab')
    activate(page, '#save-draft')
    require(page.locator('#draft-title-error').is_visible(), 'Invalid save hid field error')
    require(page.locator('#draft-title').evaluate('(el) => el === document.activeElement'), 'Invalid save did not focus the editable field')
    return {'checks': ['draft fields', 'DOM identity', 'focus and next input', 'text selection', 'preview consistency', 'preview tab persistence', 'visible storage failure', 'single-write retry', 'short-window save', 'reload', 'scene navigation', 'restore', 'field error focus']}


def chat_flow(page):
    text = '会话草稿在窗口变化后保留'
    page.locator('#message-input').fill(text)
    page.locator('#message-input').focus()
    page.locator('#message-input').evaluate('(el) => el.setSelectionRange(2,5)')
    original = page.locator('#message-input').element_handle()
    current = page.locator('body').get_attribute('data-current-conversation')
    message_count = int(page.locator('body').get_attribute('data-message-count'))

    def unchanged():
        require(page.locator('body').get_attribute('data-current-conversation') == current, 'Resize switched conversation')
        require(page.locator('#message-input').input_value() == text, 'Conversation draft lost on resize')
        require(original.evaluate('(el) => el.isConnected && el === document.activeElement'), 'Conversation input DOM/focus changed')
        require(original.evaluate('(el) => [el.selectionStart,el.selectionEnd]') == [2,5], 'Conversation draft selection changed on resize')
        require(int(page.locator('body').get_attribute('data-message-count')) == message_count, 'Resize unexpectedly sent a message')

    check_resize_path(page, resize_widths('chat.css'), unchanged)
    for width, height in FOLD_SEQUENCE + SHORT_SEQUENCE + height_sequence('chat.css'):
        resize(page, width, height)
        unchanged()
        layout(page)
    page.keyboard.press('End')
    page.keyboard.type('，继续输入')
    text += '，继续输入'
    require(page.locator('#message-input').input_value() == text, 'Next input went to the wrong conversation')
    page.locator('#message-input').dispatch_event('compositionstart')
    page.locator('#message-input').press('Enter')
    require(int(page.locator('body').get_attribute('data-message-count')) == message_count, 'Composition confirmation incorrectly sent a message')
    page.locator('#message-input').dispatch_event('compositionend')
    resize(page, 320, 360)
    activate(page, '#send-message')
    require(int(page.locator('body').get_attribute('data-message-count')) == message_count + 1, 'One send did not append exactly one message')
    require(page.locator('#message-input').input_value() == '', 'Successful local send did not clear its draft')
    require(text in page.locator(f'[data-thread="{current}"]').inner_text(), 'Sent text belongs to another thread')

    def choose_conversation(conversation):
        row = page.locator(f'[data-conversation-id="{conversation}"]')
        if not row.is_visible():
            activate(page, '#chat-back')
        page.locator('#conversation-search').fill('')
        activate(page, f'[data-conversation-id="{conversation}"]')

    # Start with a file-only draft in a short, narrow viewport. The picker
    # permits images and arbitrary files together without posting either.
    attach = page.get_by_role('button', name='添加图片或文件')
    send = page.get_by_role('button', name='发送', exact=True)
    field = page.locator('#message-input')
    strip = page.locator('#draft-files')
    bar = page.locator('.composer-bar')
    idle = bar.bounding_box()
    require(send.is_disabled() and idle['height'] == 48, 'Empty composer should be compact and disabled')
    with page.expect_file_chooser() as picker:
        attach.click()
    require(picker.value.is_multiple(), 'Attachment picker lost multi-select')
    note = {'name':'记录.txt', 'mimeType':'text/plain', 'buffer':b'local draft'}
    photo = next((ASSETS / 'reference-media').glob('*.jpg'))
    picker.value.set_files([{'name':'照片.jpg', 'mimeType':'image/jpeg', 'buffer':photo.read_bytes()}, note])
    strip.locator('img').evaluate('img => img.decode()')
    frames(page)
    require(send.is_enabled() and strip.locator('button').count() == 2, 'File-only draft not ready')
    require(bar.bounding_box() == idle, 'Attachments moved the input')
    choose_conversation('lin')
    require(strip.is_hidden() and send.is_disabled(), 'Attachment leaked into a different conversation')
    choose_conversation(current)
    require(strip.locator('button').count() == 2, 'Returning lost the attachments')
    strip.get_by_role('button', name='移除 记录.txt').click()
    page.locator('#message-files').set_input_files(note)
    strip.get_by_role('button', name='移除 照片.jpg').click()
    require(strip.locator('button').count() == 1, 'Remove or reselect failed')
    activate(page, '#send-message')
    link = page.get_by_role('link', name='下载 记录.txt')
    require(link.count() == 1 and strip.is_hidden() and send.is_disabled(), 'Attachment send state incorrect')
    with page.expect_download() as downloading:
        link.click()
    require(downloading.value.path().read_bytes() == note['buffer'], 'Attachment content changed')
    field.fill('附图')
    field.press('Shift+Enter')
    require(field.input_value() == '附图\n', 'Shift+Enter submitted the draft')
    field.evaluate("""el => {
        const data = new DataTransfer();
        data.items.add(new File(['text'], '随附.txt', {type:'text/plain'}));
        el.dispatchEvent(new ClipboardEvent('paste',{clipboardData:data,cancelable:true}));
    }""")
    field.fill('一段很长的描述。\n' * 90)
    frames(page)
    frames(page)
    require(page.evaluate("""() => {
        const box = q => document.querySelector(q).getBoundingClientRect();
        const input = document.querySelector('#message-input');
        return input.scrollHeight > input.clientHeight &&
          box('.message-thread:not([hidden]) .chat-message:last-child').bottom <= box('#draft-files').top &&
          box('#draft-files').top >= box('.conversation-header').bottom &&
          box('.composer-bar').bottom < innerHeight;
    }"""), 'A long draft or file strip obscured the last message')
    field.fill('附上记录')
    field.press('Enter')
    frames(page)
    require(page.get_by_role('link', name='下载 随附.txt').count() == 1 and
            bar.bounding_box() == idle, 'Mixed message did not restore the compact composer')
    choose_conversation('lin')
    page.locator('#message-input').fill('林岚会话的独立草稿')
    choose_conversation(current)
    require(page.locator('#message-input').input_value() == '', 'Another conversation draft leaked into the first conversation')
    choose_conversation('lin')
    require(page.locator('#message-input').input_value() == '林岚会话的独立草稿', 'Per-conversation draft was lost')
    activate(page, '#chat-info-toggle')
    require(page.locator('#chat-profile-dialog').evaluate('(el) => el.open'), 'Profile did not open in narrow layout')
    resize(page, 1440, 960)
    resize(page, 390, 640)
    require(page.locator('body').get_attribute('data-current-conversation') == 'lin', 'Profile reflow switched conversation')
    require(page.locator('#chat-profile-dialog').evaluate('(el) => el.open'), 'Explicitly opened profile silently closed during reflow')
    activate(page, '#close-chat-profile')
    require(page.locator('#chat-info-toggle').evaluate('(el) => el === document.activeElement'), 'Profile close did not restore its source focus')
    require(page.locator('#message-input').input_value() == '林岚会话的独立草稿', 'Profile open/close discarded draft')
    choose_conversation(current)
    page.locator('#message-input').fill('用于检查历史阅读位置的长消息。\n' * 100)
    count_before_long = int(page.locator('body').get_attribute('data-message-count'))
    page.locator('#message-input').press('Enter')
    frames(page)
    require(int(page.locator('body').get_attribute('data-message-count')) == count_before_long + 1,
            'Keyboard send did not append exactly one local message')
    page.locator('#chat-messages').evaluate('(el) => {el.scrollTop=130; el.dispatchEvent(new Event("scroll"));}')
    frames(page)

    def reading_anchor():
        return page.locator('#chat-messages').evaluate("""root => {
            const top=root.getBoundingClientRect().top;
            const thread=root.querySelector(`[data-thread="${document.body.dataset.currentConversation}"]`);
            const anchor=[...thread.querySelectorAll('[data-message-id]')].find(el=>el.getBoundingClientRect().bottom>top+2);
            return {id:anchor?.dataset.messageId,offset:anchor ? anchor.getBoundingClientRect().top-top : null,
                    atBottom:root.scrollHeight-root.scrollTop-root.clientHeight<=8};
        }""")

    before_anchor = reading_anchor()
    anchors = []
    for width, height in [(390,640),(690,829),(836,690),(1120,829),(1440,960),(5120,1440),(320,360)]:
        resize(page, width, height)
        frames(page)
        anchor = reading_anchor()
        require(anchor['id'] == before_anchor['id'] and not anchor['atBottom'],
                f'Reflow lost the historical message anchor or jumped to the newest message: {anchor}')
        anchors.append({'viewport':[width,height], **anchor})
    return {'checks': ['conversation identity', 'independent draft', 'input DOM, focus and selection', 'next input',
                       'synthetic composition guard', 'exactly one local message per button or Enter', 'thread content',
                       'local file drafts, image preview, removal, paste, mixed send and download', 'floating bar clearance',
                       'list return', 'profile reflow and source focus', 'historical message anchor'],
            'message_count_before': message_count, 'message_count_after_first_send': message_count + 1,
            'reading_anchor_before': before_anchor, 'reading_anchor_path': anchors}


def assets_flow(page):
    page.locator('[data-asset-select="chair"]').check()
    page.locator('[data-asset-select="cabinet"]').check()
    page.locator('#asset-sort').select_option('name')
    page.locator('#asset-search').fill('Chair_A')
    activate(page, '[data-asset-open="chair"]')
    page.locator('#asset-review-state').select_option('approved')
    page.locator('#asset-tags').fill('家具, 已复验')
    notes = '跨布局保留的属性草稿'
    page.locator('#asset-notes').fill(notes)
    page.locator('#asset-notes').focus()
    original = page.locator('#asset-notes').element_handle()

    def unchanged():
        require(page.locator('#asset-detail-dialog').evaluate('(el) => el.open && el.dataset.assetId === "chair"'), 'Asset detail identity changed')
        require(page.locator('#asset-review-state').input_value() == 'approved', 'Asset status draft lost')
        require(page.locator('#asset-notes').input_value() == notes, 'Asset notes draft lost')
        require(page.locator('#asset-tags').input_value() == '家具, 已复验', 'Asset tags draft lost')
        require(original.evaluate('(el) => el.isConnected && el === document.activeElement'), 'Asset property focus changed')
        ids = page.locator('[data-asset-select]:checked').evaluate_all('(els) => els.map(el=>el.dataset.assetSelect).sort()')
        require(ids == ['cabinet', 'chair'], f'Hidden selected assets changed: {ids}')

    check_resize_path(page, resize_widths('asset-manager.css'), unchanged)
    for width, height in FOLD_SEQUENCE + SHORT_SEQUENCE + height_sequence('asset-manager.css'):
        resize(page, width, height)
        unchanged()
        layout(page)
    page.keyboard.press('End')
    page.keyboard.type('，继续编辑')
    notes += '，继续编辑'
    resize(page, 320, 360)
    dependencies = page.locator('#asset-detail-dependencies').inner_text()
    require('Fabric_Sage.mat' in dependencies and 'Metal_Brushed.mat' in dependencies,
            'Asset dependencies became inaccessible when the desktop inspector was hidden')
    activate(page, '#asset-save')
    require(page.locator('.am-card[data-asset-id="chair"]').get_attribute('data-status') == 'approved', 'Asset save changed the wrong record')
    activate(page, '#asset-detail-close')
    source = page.locator('[data-asset-open="chair"]')
    require(source.evaluate('(el) => el === document.activeElement'), 'Asset detail did not restore source focus')
    box = source.bounding_box()
    require(box and box['y'] + box['height'] > 0 and box['y'] < 360, 'Asset source is outside short viewport')
    with page.expect_download() as download:
        activate(page, '#asset-export')
    manifest = json.loads(Path(download.value.path()).read_text(encoding='utf-8'))
    require(manifest['scope'] == 'local-demo', 'Asset manifest scope is inaccurate')
    require(sorted(asset['id'] for asset in manifest['assets']) == ['cabinet', 'chair'], 'Asset export silently excluded hidden selection')
    saved = next(asset for asset in manifest['assets'] if asset['id'] == 'chair')
    require(saved['status'] == 'approved' and saved['notes'] == notes and '已复验' in saved['tags'], 'Asset export differs from saved properties')
    activate(page, '[data-asset-open="chair"]')
    page.locator('#asset-notes').fill('应被还原的未保存内容')
    activate(page, '#asset-reset')
    require(page.locator('#asset-notes').input_value() == notes, 'Reset did not restore saved properties')
    return {'checks': ['asset identity', 'status/tags/notes draft', 'focus and next input', 'hidden selection scope', 'short-window dependency fields and save', 'source focus', 'actual exported properties', 'reset semantics'],
            'exported_ids': sorted(asset['id'] for asset in manifest['assets']), 'saved_asset': saved}


def viewport3d_flow(page):
    initial = check_canvas(page)
    renderer = page.locator('#viewport-canvas').evaluate("""el => {
        const gl = el.getContext('webgl2'), info = gl.getExtension('WEBGL_debug_renderer_info');
        return {version:gl.getParameter(gl.VERSION), renderer:info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)};
    }""")
    activate(page, '#object-sphere')
    page.locator('#position-x').fill('1.5')
    page.locator('#position-x').fill('0.005')
    page.locator('#position-x').press('Tab')
    frames(page)
    require(page.locator('#position-x').input_value() == '1.5' and '步长' in page.locator('#studio-status').inner_text(),
            'Invalid transform step discarded the last valid value or reported the wrong cause')
    require(canvas_state(page)['scene']['sphere']['position'][0] == 1.5, 'Invalid transform step reached the scene')
    page.locator('#position-x').focus()
    property_node = page.locator('#position-x').element_handle()
    for width, height in FOLD_SEQUENCE + [(320, 360), (1440, 960)]:
        resize(page, width, height)
        require(property_node.evaluate('(el) => el.isConnected && el === document.activeElement && el.checkVisibility()'),
                'Focused 3D property was replaced or hidden by pane reflow')
        require(page.locator('#position-x').input_value() == '1.5', '3D transform field lost its value')
    field_camera = canvas_state(page)['camera']
    page.locator('#position-x').press('ArrowUp')
    frames(page)
    require(canvas_state(page)['camera'] == field_camera, 'Canvas shortcut handled an arrow key inside a number field')
    page.locator('#position-x').fill('1.5')
    page.locator('#viewport-canvas').focus()
    page.keyboard.press('ArrowRight')
    frames(page)
    changed = check_canvas(page)
    require(changed['camera']['yaw'] != initial['camera']['yaw'], 'Canvas keyboard rotation did not change the camera')
    require(changed['scene']['sphere']['position'][0] == 1.5, '3D edit affected the wrong object')
    canvas_node = page.locator('#viewport-canvas').element_handle()

    def unchanged():
        state = check_canvas(page)
        require(state['camera'] == changed['camera'], 'Resizing reset or changed the 3D camera')
        require(state['scene'] == changed['scene'] and state['selected'] == 'sphere', 'Resizing changed object identity or transform')
        require(canvas_node.evaluate('(el) => el.isConnected && el === document.activeElement && el.checkVisibility()'),
                'Canvas DOM or keyboard focus changed during reflow')

    check_resize_path(page, resize_widths('viewport3d.css'), unchanged)
    for width, height in FOLD_SEQUENCE + SHORT_SEQUENCE + height_sequence('viewport3d.css'):
        resize(page, width, height)
        unchanged()
        layout(page)
    resize(page, 320, 360)
    activate(page, '#zoom-in')
    zoomed = check_canvas(page)
    require(zoomed['camera']['distance'] < changed['camera']['distance'], 'Short-window zoom did not affect the camera')
    page.locator('#projection-mode').select_option('orthographic')
    frames(page)
    require(check_canvas(page)['camera']['projection'] == 'orthographic', 'Projection switch did not reach the renderer')
    activate(page, '#reset-view')
    restored = check_canvas(page)
    require(all(restored['camera'][key] == initial['camera'][key] for key in ('yaw', 'pitch', 'distance', 'target')),
            'Restore view did not restore the initial camera')
    require(restored['camera']['projection'] == 'orthographic' and restored['scene'] == changed['scene'],
            'Restore view unexpectedly changed projection or object properties')
    page.locator('#active-object').select_option('cube')
    activate(page, '#focus-selected')
    page.locator('#active-object').select_option('sphere')
    frames(page)
    canvas = page.locator('#viewport-canvas')
    if getattr(page, '_touch', False):
        canvas.tap()
    else:
        canvas.click()
    frames(page)
    require(check_canvas(page)['selected'] == 'cube', 'Ray picking did not select the object under the canvas center')
    activate(page, '#studio-tab-scene')
    activate(page, '#object-sphere')
    activate(page, '#studio-tab-properties')
    require(page.locator('#position-x').input_value() == '1.5', 'Object edit was lost after pane and selection changes')
    activate(page, '#reset-transform')
    require(float(page.locator('#position-x').input_value()) == initial['scene']['sphere']['position'][0],
            'Restore object transform did not restore the selected object default')
    final_scene = canvas_state(page)['scene']
    require(final_scene['cube'] == initial['scene']['cube'] and final_scene['torus'] == initial['scene']['torus'],
            'Restoring one object changed another object')
    activate(page, '#studio-tab-viewport')
    return {'checks': ['actual WebGL 2 draw', 'drawing-buffer/CSS scaling', 'object selection and transform',
                       'property validation and last valid value', 'property focus across pane transitions', 'text-field shortcut isolation', 'keyboard camera rotation',
                       'camera and scene persistence', 'short-window zoom', 'projection', 'restore view scope',
                       'ray picking', 'pane navigation', 'restore selected transform scope'],
            'renderer': renderer, 'initial_canvas': initial, 'resized_canvas': restored, 'final_canvas': check_canvas(page)}


FLOWS = {'gallery': gallery_flow, 'settings': settings_flow, 'tasks': tasks_flow, 'files': files_flow,
         'editor': editor_flow, 'chat': chat_flow, 'assets': assets_flow, 'viewport3d': viewport3d_flow}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--browser', help='Chromium executable path.')
    parser.add_argument('--output', type=Path, default=ASSETS / 'screenshots/verification-report.json')
    parser.add_argument('--scene', action='append', choices=tuple(FLOWS), help='Limit to selected scenes.')
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument('--layout-only', action='store_true', help='Skip stateful interactions.')
    mode.add_argument('--flow-only', action='store_true', help='Run only stateful interactions.')
    args = parser.parse_args()
    config = matrix()
    scenes = args.scene or config['scenes']
    results = []
    report = {
        'verified_at': datetime.now(timezone(timedelta(hours=8))).isoformat(timespec='seconds'),
        'scope': 'Rectangular CSS viewport and DPR emulation, sampled continuous resize, and real DOM interactions in local HTML.',
        'not_verified': ['Physical devices', 'Windows display scaling', 'Browser UI zoom', 'Native IME and software keyboard', 'Hinge occlusion or posture APIs', 'All browser engines', 'Every animation frame', 'Hardware GPU performance', 'Multitouch gestures'],
        'source_sha256': source_hashes(), 'scenes': scenes, 'viewport_count': len(config['viewports']),
        'layout_only': args.layout_only, 'flow_only': args.flow_only, 'results': results,
    }
    args.output.parent.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as playwright:
        browser = launch(playwright, args.browser)
        report['browser'] = f'Chromium {browser.version}'

        def run(name, scene, viewport, theme, operation):
            context = new_context(browser, viewport, theme)
            page = context.new_page()
            page.set_default_timeout(7000)
            page._resize_path = []
            page._touch = viewport.get('mobile', False)
            errors, external = observe(page)
            item = {'name': name, 'scene': scene, 'viewport': viewport, 'theme': theme}
            try:
                page.goto(entry_url(scene, theme), wait_until='load')
                ready(page)
                initial = metrics(page)
                require(abs(initial['viewportWidth'] - viewport['width']) <= 1 and
                        abs(initial['viewportHeight'] - viewport['height']) <= 1,
                        f'Initial viewport differs from request: {initial}')
                if name.startswith('flow-'):
                    item['initial_state'] = snapshot(page)
                item['evidence'] = operation(page)
                if name.startswith('flow-'):
                    item['final_state'] = snapshot(page)
                    item['resize_path_css_px'] = page._resize_path
                    item['resize_steps'] = len(page._resize_path)
                require(not errors, f'JavaScript errors: {errors}')
                require(not external, f'External requests: {external}')
                item['passed'] = True
            except Exception as error:
                item['passed'] = False
                item['error'] = str(error)
                failure = args.output.with_name(args.output.stem + '-' + name + '.png')
                try:
                    page.screenshot(path=str(failure), full_page=False)
                    item['failure_screenshot'] = failure.name
                except Exception:
                    pass
                print(f'FAIL {name}: {error}', flush=True)
            finally:
                results.append(item)
                context.close()

        for viewport in ([] if args.flow_only else config['viewports']):
            for scene in scenes:
                run(f"layout-{viewport['id']}-{scene}", scene, viewport, 'light',
                    lambda page, touch=viewport.get('mobile', False): layout(page, touch, True))
            print(f"Layout {viewport['id']}: {len(scenes)} scenes checked", flush=True)
        for viewport_id in (() if args.flow_only else ('desktop-1440', 'fold5-open', 'small-window-short')):
            viewport = next(item for item in config['viewports'] if item['id'] == viewport_id)
            for scene in scenes:
                run(f'layout-dark-{viewport_id}-{scene}', scene, viewport, 'dark',
                    lambda page, touch=viewport.get('mobile', False): layout(page, touch, True))
        if not args.layout_only:
            for scene in scenes:
                for theme in ('light', 'dark'):
                    for touch in (False, True):
                        mode = 'touch' if touch else 'mouse'
                        run(f'flow-{scene}-{theme}-{mode}', scene,
                            {'width': 1440, 'height': 960, 'mobile': touch}, theme, FLOWS[scene])
                        print(f'Flow {scene} / {theme} / {mode} checked', flush=True)
        browser.close()
    report['summary'] = {'cases': len(results), 'passed': sum(item['passed'] for item in results),
                         'failed': sum(not item['passed'] for item in results)}
    args.output.write_text(json.dumps(report, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    print(json.dumps(report['summary']), flush=True)
    raise SystemExit(1 if report['summary']['failed'] else 0)


if __name__ == '__main__':
    main()
