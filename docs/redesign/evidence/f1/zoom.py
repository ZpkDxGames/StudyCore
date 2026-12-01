"""Exercise Chrome's actual page zoom with a temporary Chromium profile."""
import json
import math
import sys
import tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright

url = sys.argv[1]
data = {}
with tempfile.TemporaryDirectory() as directory, sync_playwright() as pw:
    profile = Path(directory, "profile")
    default = profile / "Default"
    default.mkdir(parents=True)
    (default / "Preferences").write_text(json.dumps({"partition":{"default_zoom_level":{"x":math.log(2,1.2)}}}))
    ctx = pw.chromium.launch_persistent_context(str(profile), executable_path="/usr/bin/chromium",
        args=["--no-sandbox","--window-size=640,900"], no_viewport=True, locale="pt-BR")
    p=ctx.pages[0]
    p.clock.set_fixed_time("2026-11-29T12:00:00Z")
    p.goto(url)
    p.get_by_role("button",name="Carregar dados demonstrativos").click()
    p.locator(".desk-next").wait_for()
    for theme in ["light","dark"]:
        p.emulate_media(color_scheme=theme,reduced_motion="reduce")
        for route,selector in [("/",".desk-next button"),("/atividades","#filter-assignment-subject")]:
            p.goto(url+route)
            ctl=p.locator(selector).first
            ctl.wait_for()
            ctl.focus()
            data[theme+route]=p.evaluate("""()=>({viewport:innerWidth,width:document.documentElement.scrollWidth,dpr:devicePixelRatio,focused:document.activeElement.getAttribute('aria-label')||document.activeElement.id})""")
            print(data[theme+route],flush=True)
            assert data[theme+route]["viewport"]==320 and data[theme+route]["width"]==320
    ctx.close()
Path(__file__).with_name("zoom.json").write_text(json.dumps(data,indent=2))
