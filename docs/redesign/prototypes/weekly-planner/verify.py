"""Run with Python Playwright, chromium and AXE_PATH pointing to axe.min.js."""
import os, json, time
from pathlib import Path
from playwright.sync_api import sync_playwright
root = Path(__file__).resolve().parent
out = root / 'evidence'
url = 'http://127.0.0.1:8724/index.html'
started = time.monotonic()
checks = []
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    for w,h in [(1440,900),(390,844),(320,700),(768,1024),(1024,768),(1920,1080)]:
        for theme in ['claro','escuro']:
            for motion in (['normal','reduzido'] if w in (1440,390,320) else ['normal']):
                ctx = browser.new_context(viewport={'width':w,'height':h}, device_scale_factor=1, locale='pt-BR', timezone_id='UTC', has_touch=w<=390,reduced_motion='reduce' if motion=='reduzido' else 'no-preference',bypass_csp=True)
                p=ctx.new_page()
                p.clock.set_fixed_time('2026-11-29T12:00:00Z')
                errors=[]; requests=[]
                p.on('pageerror',lambda e: errors.append(str(e)))
                p.on('request',lambda r: requests.append(r.url) if r.url!=url else None)
                p.goto(url)
                def hit(s):
                    loc=p.locator(s).first
                    if w<=390: loc.tap()
                    else: loc.click()
                if theme=='escuro': hit('#theme')
                hit('[data-demo]')
                tag=f'{w}x{h}-{theme}-{motion}'
                result={'profile':tag,'axe':{}}
                def capture(state):
                    if w in (1440,390) and motion=='normal':
                        p.evaluate('window.scrollTo(0,0)')
                        p.screenshot(path=out/f'{state}-{tag}.png',animations='disabled')
                def audit(state):
                    if w in (1440,390) and motion=='normal':
                        if not p.evaluate('typeof axe==="object"'):p.add_script_tag(path=os.environ['AXE_PATH'])
                        r=p.evaluate('async()=>{const r=await axe.run();return Object.fromEntries(["violations","incomplete"].map(k=>[k,r[k].map(x=>[x.id,x.nodes.map(n=>n.target)])]))}')
                        result['axe'][state]=r
                def reflow(): assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
                reflow()
                assert p.locator('.lead').inner_text()=='Implementar Árvore AVL'
                assert p.locator('.side .primary').bounding_box()['y']+44<h
                capture('dashboard');audit('dashboard')
                hit('[data-late]');assert 'Lista 3' in p.locator('dialog').inner_text();hit('[data-close]')
                hit('#calendar');hit('[data-step="1"]');hit('[data-cell="2026-12-01"]')
                capture('calendario-01dez');audit('calendar')
                hit('.calendarAgenda [data-record]');hit('[data-close]')
                assert '1 de dezembro' in p.locator('#agenda').inner_text()
                assert p.evaluate('document.activeElement.dataset.record')=='00000000-0000-4000-8000-000000000202'
                hit('[data-cell="2026-12-02"]')
                if w>390:
                    p.keyboard.press('Control+k');p.keyboard.type('Nova atividade');p.keyboard.press('Enter')
                else:hit('[data-create]')
                p.locator('[name=title]').fill('Revisar integrais')
                assert p.locator('#dateText').inner_text()=='02/12/2026'
                capture('criar-02dez');audit('create')
                if w>390:
                    for _ in range(4):p.keyboard.press('Tab')
                    p.keyboard.press('Enter')
                else:hit('form button')
                id=p.evaluate('document.activeElement.dataset.record')
                assert id and p.locator('#status').inner_text().startswith('Atividade criada')
                if w>390:p.keyboard.press('Enter')
                else:hit(f'[data-record="{id}"]')
                for state in ['concluída','reaberta']:
                    if w>390:p.keyboard.press('Enter')
                    else:hit('[data-toggle]')
                    assert p.evaluate('document.activeElement.dataset.toggle')==id
                    assert state in p.locator('#feedback').inner_text()
                    if state=='concluída':capture('concluida');audit('completed')
                hit('[data-close]');reflow()
                assert p.evaluate('document.activeElement.dataset.record')==id
                assert not errors and not requests,(errors,requests)
                checks.append(result)
                ctx.close()
    browser.close()
(out/'verification.json').write_text(json.dumps({'seconds':round(time.monotonic()-started,2),'profiles':checks},ensure_ascii=False,indent=2))
