"""Real Tab/Enter itinerary from the search shortcut, independent of locator focus."""
from pathlib import Path
import json
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parent
logs=[]
with sync_playwright() as api:
    browser=api.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    for w,h in [(320,700),(390,844),(1440,900)]:
        page=browser.new_page(viewport={'width':w,'height':h},locale='pt-BR')
        page.goto('http://127.0.0.1:8723/index.html')
        page.get_by_role('button',name='Carregar demonstração').click()
        keys=page.keyboard
        keys.press('Control+k')
        keys.insert_text('Cálculo II')
        keys.press('ArrowDown');keys.press('Enter')
        assert page.locator('h1').inner_text()=='Cálculo II'
        keys.press('Control+k');keys.insert_text('Nova atividade');keys.press('Enter')
        keys.insert_text('Revisar integrais');keys.press('Tab');keys.insert_text('02/12/2026')
        width=page.locator('[name=deadline]').evaluate('e=>e.clientWidth')
        for i in range(4):keys.press('Tab')
        assert page.evaluate('document.activeElement.textContent')=='Salvar atividade'
        keys.press('Enter')
        id=page.evaluate('document.activeElement.dataset.id')
        assert page.evaluate('document.activeElement.textContent')=='Revisar integrais'
        keys.press('Tab');keys.press('Space')
        assert page.evaluate('document.activeElement.dataset.id')==id
        complete=page.locator('#status').inner_text()
        keys.press('Space')
        assert page.evaluate('document.activeElement.dataset.id')==id
        logs.append(dict(width=w,dateFieldWidth=width,id=id,completed=complete,reopened=page.locator('#status').inner_text()))
        page.close()
    browser.close()
(root/'evidence/keyboard.json').write_text(json.dumps(logs,indent=2,ensure_ascii=False))
