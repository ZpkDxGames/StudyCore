"""Run from a built StudyCore checkout after starting its local production server."""
import argparse
import gzip
import json
from pathlib import Path

from playwright.sync_api import sync_playwright

parser = argparse.ArgumentParser()
parser.add_argument("url")
parser.add_argument("output", type=Path)
args = parser.parse_args()
routes = ["/", "/disciplinas", "/atividades", "/avaliacoes", "/calendario",
          "/estudos", "/desempenho", "/configuracoes"]
observer = """
window.metrics = {lcp: 0, cls: 0, events: []};
for (const [type, collect] of [
  ["largest-contentful-paint", e => metrics.lcp = e.startTime],
  ["layout-shift", e => { if (!e.hadRecentInput) metrics.cls += e.value }],
  ["event", e => { if (e.interactionId) metrics.events.push(e.duration) }],
]) new PerformanceObserver(list => list.getEntries().forEach(collect))
     .observe({type, buffered: true, durationThreshold: 16});
"""

with sync_playwright() as playwright:
    browser = playwright.chromium.launch(executable_path="/usr/bin/chromium", args=["--no-sandbox"])
    page = browser.new_page(viewport={"width": 390, "height": 844}, locale="pt-BR")
    session = page.context.new_cdp_session(page)
    session.send("Network.enable")
    session.send("Network.setCacheDisabled", {"cacheDisabled": True})
    session.send("Network.emulateNetworkConditions", {
        "offline": False, "latency": 40, "downloadThroughput": 1250000,
        "uploadThroughput": 250000,
    })
    session.send("Emulation.setCPUThrottlingRate", {"rate": 4})
    page.add_init_script(observer)
    page.goto(args.url)
    page.get_by_role("button", name="Carregar dados demonstrativos", exact=False).click()
    data = {}
    for route in routes:
        data[route] = []
        for run in range(3):
            page.goto(args.url + route)
            page.wait_for_load_state("networkidle")
            page.wait_for_timeout(350)
            data[route].append(page.evaluate("metrics"))

    page.goto(args.url + "/atividades")
    page.wait_for_load_state("networkidle")
    gestures = {}
    def capture(name, action):
        page.evaluate("metrics.events = []")
        action()
        page.wait_for_timeout(350)
        gestures[name] = page.evaluate("metrics.events")

    for run in range(5):
        page.goto(args.url + "/atividades")
        page.wait_for_load_state("networkidle")
        capture(f"open-{run+1}", lambda: page.get_by_role("button", name="Nova atividade").first.click())
        capture(f"escape-{run+1}", lambda: page.keyboard.press("Escape"))
    capture("complete", lambda: page.locator('button[aria-label*="como concluída"]').first.click())
    data["gestures"] = gestures
    data["gzip"] = {
        ext: sum(len(gzip.compress(f.read_bytes(), mtime=0)) for f in Path(".next/static").rglob("*." + ext))
        for ext in ["js", "css"]
    }
    args.output.write_text(json.dumps(data, ensure_ascii=False, indent=1))
