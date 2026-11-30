"""Run with python verify.py after npm ci at the project root. Requires Playwright Python and Chromium."""
from datetime import datetime, timezone
from pathlib import Path
import json
import os
import time
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parent
evidence = root / "evidence"
evidence.mkdir(exist_ok=True)
axe = (root.parents[3] / "node_modules/axe-core/axe.min.js").read_text()
results = []
start = time.monotonic()
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM", "/usr/bin/chromium"), args=["--no-sandbox"])
    for width, height in [(1440,900),(390,844),(320,700),(768,1024),(1024,768),(1920,1080)]:
        for theme in ["light","dark"]:
            for motion in (["no-preference","reduce"] if width in (1440,390,320) else ["no-preference"]):
                tag = f"{width}x{height}-{theme}-"+("normal" if motion=="no-preference" else "reduced")
                ctx = browser.new_context(viewport={"width":width,"height":height},locale="pt-BR",timezone_id="UTC",device_scale_factor=1,color_scheme=theme,reduced_motion=motion,has_touch=True)
                p=ctx.new_page()
                external=[]; errors=[]
                p.on("pageerror", lambda e:errors.append(str(e)))
                p.on("request",lambda r:external.append(r.url) if r.url != "http://127.0.0.1:4173/index.html" else None)
                p.clock.set_fixed_time(datetime(2026,11,29,12,tzinfo=timezone.utc))
                p.goto("http://127.0.0.1:4173/index.html")
                item={"case":tag,"axe":{},"external":external,"errors":errors}
                results.append(item)
                def audit(state):
                    if width==390 and motion=="no-preference":
                        p.evaluate(axe)
                        out=p.evaluate("async()=>{const r=await axe.run();return Object.fromEntries(['violations','incomplete'].map(k=>[k,r[k].map(v=>[v.id,v.nodes.map(n=>n.target)])]))}")
                        item["axe"][state]=out
                def shot(state):
                    if width in (390,1440) and motion=="no-preference":
                        p.wait_for_timeout(220)
                        p.screenshot(path=evidence/f"{state}-{tag}.png")
                def fold():
                    box=p.locator(".lead").bounding_box()
                    assert box and box["y"]+box["height"]<=height and p.evaluate("document.documentElement.scrollWidth===innerWidth")
                    return round(box["y"]+box["height"])
                def nav(name):
                    if p.locator("#menu").is_visible():p.locator("#menu").tap()
                    p.locator(f'nav [data-route="{name}"]').tap()
                def focused():return p.evaluate("document.activeElement.id")
                audit("empty")
                p.locator('[data-seed="demo"]').tap()
                assert p.locator(".lead").inner_text().find("Implementar Árvore AVL")>=0
                item["deadline_bottom"]=fold()
                shot("dashboard-demo");audit("dashboard")
                nav("Calendário");p.locator("#next").tap();p.locator("#d-2026-12-01").tap()
                shot("calendar-dec01");audit("calendar")
                p.locator("#d-2026-12-01").focus()
                p.keyboard.press("ArrowLeft")
                assert focused()=="d-2026-11-30" and "dezembro" in p.locator("#agenda").inner_text()
                p.keyboard.press("ArrowRight");p.keyboard.press("Enter")
                assert focused()=="d-2026-12-01"
                item["month_keyboard_return"]=focused()
                item["running_selection_animations"]=p.evaluate("document.getAnimations().filter(a=>a.playState==='running').length")
                first=p.locator(".entry [data-open]").first
                row_id=first.get_attribute("id")
                first.tap();audit("detail");p.locator("#back").tap()
                assert focused()==row_id and "dezembro" in p.locator("#agenda").inner_text()
                nav("Dashboard")
                for method in ["keyboard","touch"]:
                    if method=="keyboard":
                        p.keyboard.press("Control+k");audit("palette");p.keyboard.press("Enter")
                        p.keyboard.type("Revisar integrais");p.keyboard.press("Tab");p.keyboard.press("Tab")
                        p.keyboard.type("02/12/2026");p.keyboard.press("Tab");p.keyboard.press("Tab")
                        p.keyboard.press("Enter")
                    else:
                        p.locator("#create").tap();p.locator("#title").fill("Revisar integrais")
                        p.locator('[name="deadline"]').fill("31/11/2026");p.locator('[type="submit"]').tap()
                        assert p.locator('[name="deadline"]').evaluate("e=>e===document.activeElement") and p.locator("#error").inner_text()
                        audit("invalid")
                        p.locator('[name="deadline"]').fill("02/12/2026");p.locator('[name="deadline"]').dispatch_event("input");audit("form");shot("create-filled")
                        p.locator('[type="submit"]').tap()
                    created=focused();assert created.startswith("row-")
                    ident=created[4:]
                    assert p.locator("#status").inner_text()=="Atividade criada: Revisar integrais"
                    if method=="keyboard":
                        p.keyboard.press("Tab");p.keyboard.press("Enter")
                    else:p.locator(f'[data-done="{ident}"]').tap()
                    assert p.locator("#status").inner_text()=="Atividade concluída: Revisar integrais"
                    successor=focused();assert successor.endswith("203")
                    if method=="keyboard":
                        p.keyboard.press("Control+k");p.keyboard.type("Revisar integrais");p.keyboard.press("Enter")
                        p.keyboard.press("Tab");p.keyboard.press("Tab");p.keyboard.press("Enter")
                    else:p.locator("#undo").tap()
                    assert focused()==created and p.locator("#status").inner_text()=="Atividade reaberta: Revisar integrais"
                    item[method]={"id":ident,"completion_focus":successor,"reopen_focus":focused(),"status":p.locator("#status").inner_text()}
                    p.reload();p.locator('[data-seed="demo"]').tap()
                p.reload();p.locator('[data-seed="one"]').tap()
                assert p.locator(".entry").count()==1
                p.reload();p.locator('[data-seed="dense"]').tap()
                item["dense_deadline_bottom"]=fold()
                assert "61" in p.locator("#more").inner_text()
                if width==320 and theme=="light" and motion=="no-preference":p.screenshot(path=evidence/f"dashboard-dense-{tag}.png")
                p.locator("#more").tap();assert p.locator("[data-done]").count()==63
                ctx.close()
                print(tag,flush=True)
    browser.close()
(evidence/"runs.json").write_text(json.dumps({"seconds":round(time.monotonic()-start,1),"runs":results},ensure_ascii=False,indent=2))
