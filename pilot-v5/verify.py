"""Run against the static pilot on localhost:3225; use a fresh browser context per width."""
from pathlib import Path
from playwright.sync_api import sync_playwright

out = Path(__file__).parent / "evidence"
with sync_playwright() as p:
    browser = p.chromium.launch(executable_path="/usr/bin/chromium", args=["--no-sandbox"])
    for width,height in [(1440,900),(390,844),(320,844)]:
        context=browser.new_context(viewport={"width":width,"height":height},locale="pt-BR",has_touch=width<500,reduced_motion="reduce" if width<500 else "no-preference")
        page=context.new_page()
        errors, requests=[],[]
        page.on("pageerror",lambda error: errors.append(str(error)))
        page.on("request",lambda req: requests.append(req.url))
        page.goto("http://localhost:3225")
        page.get_by_text("Árvore AVL").wait_for()
        def activate(locator):
            if width<500: locator.tap()
            else: locator.focus();page.keyboard.press("Enter")
        def inspect():
            assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        inspect()
        page.screenshot(path=out/f"v5-date-{width}.png")
        activate(page.locator("article button"))
        assert page.locator("article:focus h3").inner_text()=="Árvore AVL"
        inspect()
        page.screenshot(path=out/f"v5-course-{width}.png")
        activate(page.locator("[data-return]"))
        assert page.locator("article:focus h3").inner_text()=="Árvore AVL"
        activate(page.get_by_label("Próxima semana"))
        assert page.locator(".day").inner_text()=="10"
        activate(page.get_by_label("Semana anterior"))
        activate(page.locator("[data-new]"))
        page.keyboard.press("Escape")
        assert page.locator("[data-new]").evaluate("b=>b===document.activeElement")
        activate(page.locator("[data-new]"))
        inspect()
        page.get_by_label("Título").fill("Revisar integrais")
        page.get_by_label("Prazo").fill("2026-12-09")
        activate(page.get_by_role("button",name="Agendar",exact=True))
        item=page.locator("article:focus").get_attribute("id")
        activate(page.locator(f"#{item} button"))
        assert page.locator("article:focus").get_attribute("id")==item
        activate(page.locator("[data-return]"))
        assert page.locator("article:focus").get_attribute("id")==item
        assert page.get_by_text("Revisar integrais",exact=True).count()==1
        assert page.evaluate("localStorage.length===0 && sessionStorage.length===0")
        if width<500: assert page.locator("button").first.evaluate("b=>getComputedStyle(b).transitionDuration")== "0s"
        assert not errors and all(r.startswith("http://localhost:3225/") for r in requests)
        print(width,"PASS")
        context.close()
