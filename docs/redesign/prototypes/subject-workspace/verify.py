"""Run with Python Playwright, system Chromium, and the base repo's axe-core."""
from pathlib import Path
from datetime import datetime, timezone
import itertools, json, time
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parent
evidence = root / 'evidence'
results = []
audits = []
started = time.monotonic()
with sync_playwright() as api:
    browser = api.chromium.launch(executable_path='/usr/bin/chromium', args=['--no-sandbox'])
    for (w,h), theme, motion in itertools.product([(1440,900),(390,844),(320,700),(768,1024),(1024,768),(1920,1080)],['claro','escuro'],['normal','reduzido']):
        full = w in [1440,390,320]
        if not full and motion == 'reduzido': continue
        touch = w <= 390
        ctx = browser.new_context(viewport={'width':w,'height':h}, locale='pt-BR', timezone_id='UTC', has_touch=touch, reduced_motion='reduce' if motion=='reduzido' else 'no-preference')
        page = ctx.new_page()
        page.clock.set_fixed_time(datetime(2026,11,29,12,tzinfo=timezone.utc))
        errors, network = [], []
        page.on('pageerror',lambda err:errors.append(str(err)))
        page.on('request',lambda req:network.append(req.url) if req.url.startswith(('https:','http:')) else None)
        tag = f'{w}x{h}-{theme}-{motion}'
        def action(locator):
            if touch: locator.tap()
            else:
                locator.focus()
                page.keyboard.press('Enter')
        def act(name): return page.locator(f'button[data-act="{name}"]').first
        def capture(state):
            if w in (390,1440) and motion=='normal':
                page.wait_for_timeout(220)
                page.screenshot(path=evidence/f'{state}-{tag}.png')
        def audit(state):
            if w not in (390,1440) or motion!='normal': return
            page.wait_for_timeout(220)
            if not page.evaluate('!!window.axe'): page.add_script_tag(content=(root.parents[3]/'node_modules/axe-core/axe.min.js').read_text())
            result=page.evaluate('async()=>{const r=await axe.run();return Object.fromEntries(["violations","incomplete"].map(k=>[k,r[k].map(v=>({id:v.id,targets:v.nodes.map(n=>n.target)}))]))}')
            audits.append(dict(state=state,tag=tag,**result))
        page.goto('http://127.0.0.1:8723/index.html'); network.clear()
        if theme=='escuro':action(act('theme'))
        audit('empty')
        action(act('demo'))
        lead=page.locator('.lead')
        assert 'Implementar Árvore AVL' in lead.inner_text()
        assert '27/11/2026' in act('record').nth(0).locator('xpath=ancestor::main').inner_text()
        bottom=lead.locator('button').bounding_box()
        assert bottom['y']+bottom['height']<=h
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
        capture('dashboard-demo');audit('dashboard')
        action(act('record'))
        assert page.locator('h1').inner_text()=='Implementar Árvore AVL'
        action(act('return'))
        action(act('calendar'))
        assert page.locator('#scope').input_value()==''
        action(act('next'))
        day=page.locator('[data-id="2026-12-01"]')
        action(day)
        assert 'Implementar Árvore AVL' in page.locator('.agenda').inner_text()
        capture('calendario-01dez');audit('calendar')
        page.locator('#scope').select_option(index=1)
        assert 'Nenhum compromisso' in page.locator('.agenda').inner_text()
        page.locator('#scope').select_option('')
        action(page.locator('.agenda button'))
        action(act('return'))
        assert page.locator('[aria-pressed="true"]').get_attribute('data-id')=='2026-12-01'
        action(act('home'))
        action(page.get_by_role('button',name='01 Cálculo II',exact=False))
        sid=act('new').get_attribute('data-id')
        capture('disciplina-calculo');audit('subject')
        if touch: action(act('new'))
        else:
            page.keyboard.press('Control+k');audit('palette');page.keyboard.type('Nova atividade');page.keyboard.press('Enter')
        assert page.locator('[name=subject]').input_value()==sid
        page.locator('[name=title]').fill('Revisar integrais')
        page.locator('[name=deadline]').fill('02/12/2026')
        assert page.locator('[name=priority]').input_value()=='medium'
        capture('atividade-formulario');audit('form')
        action(page.get_by_role('button',name='Salvar atividade'))
        line=page.locator('.line').filter(has=page.get_by_role('button',name='Revisar integrais',exact=True))
        rid=line.locator('[data-act=record]').get_attribute('data-id')
        assert '02/12/2026' in line.inner_text()
        action(line.locator('[data-act=record]'));audit('detail')
        action(act('toggle'))
        assert page.locator('h1').inner_text()=='Cálculo II'
        assert page.evaluate('document.activeElement.dataset.id')==rid
        completed=page.locator('[role=status]').inner_text()
        assert completed=='Atividade concluída: Revisar integrais'
        capture('disciplina-concluida')
        action(line.locator('[data-act=toggle]'))
        assert page.evaluate('document.activeElement.dataset.id')==rid
        assert page.locator('[role=status]').inner_text()=='Atividade reaberta: Revisar integrais'
        assert not errors and not network
        results.append(dict(tag=tag,id=rid,subject=sid,actionBottom=round(bottom['y']+bottom['height']),focusedAfterReopen=rid,completion=completed,pageErrors=errors,httpRequests=network))
        ctx.close()
    browser.close()
(evidence/'results.json').write_text(json.dumps(dict(seconds=round(time.monotonic()-started,1),runs=results,axe=audits),ensure_ascii=False,indent=2))
