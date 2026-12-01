"""Check foreground controls flagged transiently during the opening animation."""
import json
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright

data={}
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path="/usr/bin/chromium",args=["--no-sandbox"])
    for theme in ["light","dark"]:
        p=browser.new_page(color_scheme=theme,locale="pt-BR",viewport={"width":390,"height":844})
        p.clock.set_fixed_time("2026-11-29T12:00:00Z")
        p.goto(sys.argv[1])
        p.get_by_role("button",name="Carregar dados demonstrativos").click()
        p.locator(".desk-next").wait_for()
        p.goto(sys.argv[1]+"/atividades")
        for kind in ["date","delete"]:
            if kind=="date":
                p.get_by_role("button",name="Nova atividade",exact=True).first.click()
                p.get_by_role("button",name="Abrir calendário para escolher a data").click()
                selector='[role=dialog][data-state=open]'
                target=p.locator('button[aria-label="29, 29/11/2026"]')
            else:
                p.locator("main summary").first.click()
                p.get_by_role("button",name="Excluir atividade").first.click()
                selector='[role=alertdialog]'
                target=p.locator(selector).get_by_role("button",name="Excluir atividade")
            p.wait_for_timeout(450)
            values=target.evaluate("""e=>{const s=getComputedStyle(e); const l=c=>c.match(/[0-9.]+/g).slice(0,3).reduce((t,n,i)=>{let x=n/255;return t+[.2126,.7152,.0722][i]*(x<=.04045?x/12.92:((x+.055)/1.055)**2.4)},0);const a=l(s.color),b=l(s.backgroundColor);return {fg:s.color,bg:s.backgroundColor,ratio:(Math.max(a,b)+.05)/(Math.min(a,b)+.05)}}""")
            for key in ["Tab","Shift+Tab"]:
                for i in range(14):
                    p.keyboard.press(key)
                    assert p.locator(selector).last.evaluate("d=>d.contains(document.activeElement)")
            data[theme+"-"+kind]={**values,"focusSteps":28}
            assert values["ratio"]>=4.5
            p.keyboard.press("Escape")
            if kind=="date": p.goto(sys.argv[1]+"/atividades")
        p.context.close()
Path(__file__).with_name("dialogs.json").write_text(json.dumps(data,indent=2))
