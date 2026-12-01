"""Run against the approved and candidate local production servers."""
import json
from pathlib import Path
from playwright.sync_api import sync_playwright
import sys

out = Path(__file__).parent
base, candidate = sys.argv[1:3]
def save(name, data):
    (out / (name + ".json")).write_text(json.dumps(data, ensure_ascii=False, indent=2))

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path="/usr/bin/chromium", args=["--no-sandbox"])
    def page_for(url, width=390, height=844, theme="light", touch=False):
        page = browser.new_page(viewport={"width": width, "height": height}, locale="pt-BR", color_scheme=theme, has_touch=touch)
        page.clock.set_fixed_time("2026-11-29T12:00:00Z")
        page.goto(url)
        page.get_by_role("button", name="Carregar dados demonstrativos").click()
        page.locator(".desk-next").wait_for()
        return page
    timing = {base: [], candidate: []}
    for run in range(8):
        for url in ([base, candidate] if run % 2 == 0 else [candidate, base]):
            p = page_for(url)
            c = p.context.new_cdp_session(p)
            c.send("Network.enable")
            c.send("Network.setCacheDisabled", {"cacheDisabled": True})
            c.send("Network.emulateNetworkConditions", {"offline": False, "latency": 40, "downloadThroughput": 1250000, "uploadThroughput": 250000})
            c.send("Emulation.setCPUThrottlingRate", {"rate": 4})
            p.add_init_script("window.samples=[]; new PerformanceObserver(l=>l.getEntries().forEach(e=>{if(e.interactionId)samples.push(e.duration)})).observe({type:'event',buffered:true,durationThreshold:16})")
            p.goto(url + "/atividades", wait_until="networkidle")
            p.get_by_role("button", name="Nova atividade", exact=True).first.click()
            p.get_by_role("dialog").wait_for()
            p.wait_for_timeout(500)
            timing[url].append(p.evaluate("Math.max(...samples)"))
            p.context.close()
            save("opening", timing)
    browser.close()
