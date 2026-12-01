"""Run against a local production server with Python Playwright and Chromium."""
from datetime import datetime
from pathlib import Path
import argparse
import re

from playwright.sync_api import expect, sync_playwright


def check(browser, url, touch, evidence):
    context = browser.new_context(
        viewport={"width": 390 if touch else 1440, "height": 844},
        has_touch=touch, locale="pt-BR", color_scheme="light",
    )
    page = context.new_page()
    page.clock.set_fixed_time(datetime(2026, 11, 29, 12))
    page.goto(url)
    page.get_by_role("button", name="Carregar dados demonstrativos").click()
    page.wait_for_function("JSON.parse(localStorage.getItem('studycore:v1')).subjects.length > 0")
    page.goto(url + "/calendario?dia=2026-12-01")
    grid = page.get_by_role("grid")
    active = grid.locator('button[tabindex="0"]')
    if touch:
        grid.locator('button[aria-label*="02/12/2026"]').tap()
    else:
        active.focus()
        page.keyboard.press("ArrowRight")
        expect(active).to_be_focused()
    expect(active).to_have_attribute("aria-pressed", "true")
    expect(active).to_have_attribute("aria-label", re.compile("02/12/2026"))
    if touch:
        page.get_by_role("button", name="Planejar atividade").tap()
    else:
        page.keyboard.press("Tab")
        expect(page.get_by_role("button", name="Planejar atividade")).to_be_focused()
        page.keyboard.press("Enter")
    title = "Revisão de janeiro"
    expect(page.get_by_label("Título")).to_be_focused()
    page.keyboard.type(title) if not touch else page.get_by_label("Título").fill(title)
    deadline = page.get_by_label("Prazo", exact=False)
    expect(deadline).to_have_value("02/12/2026")
    if touch:
        page.get_by_role("button", name="Abrir calendário para escolher a data").tap()
        dialog = page.get_by_role("dialog")
        dialog.get_by_role("button", name="Próximo mês").tap()
        dialog.get_by_role("button", name="2, 02/01/2027", exact=True).tap()
        page.get_by_role("button", name="Salvar atividade").tap()
    else:
        page.keyboard.press("Tab")
        page.keyboard.press("Tab")
        expect(deadline).to_be_focused()
        page.keyboard.press("Control+a")
        page.keyboard.type("02012027")
        page.keyboard.press("Tab")
        page.keyboard.press("Tab")
        page.keyboard.press("Enter")
    item = page.get_by_role("listitem").filter(has_text=title)
    expect(item).to_be_focused()
    expect(active).to_have_attribute("aria-label", re.compile("02/01/2027"))
    expect(page.locator(".desk-notice")).to_contain_text("Atividade cadastrada: " + title)
    page.wait_for_function("""title => JSON.parse(localStorage.getItem('studycore:v1')).assignments
        .filter(a => a.title === title && a.dueDate === '2027-01-02').length === 1""", arg=title)
    if evidence:
        page.screenshot(path=str(evidence / ("saved-touch.png" if touch else "saved-keyboard.png")))
    page.goto(url + "/calendario?dia=2027-01-02")
    expect(page.get_by_role("listitem").filter(has_text=title)).to_be_visible()
    context.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("url")
    parser.add_argument("--evidence", type=Path)
    args = parser.parse_args()
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(executable_path="/usr/bin/chromium")
        for touch_mode in (False, True):
            check(browser, args.url, touch_mode, args.evidence)
            print("PASS", "390 px touch" if touch_mode else "1440 px keyboard")
