"""Exercise the extra states separately from the comparison captures."""
from pathlib import Path
import json
from playwright.sync_api import sync_playwright
out = Path(__file__).resolve().parent / 'evidence'
url='http://127.0.0.1:8724/index.html'
observed=[]
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    for theme in ['claro','escuro']:
        for kind in ['vazio','unico','cheio','fronteira']:
            p=b.new_page(viewport={'width':320,'height':700},locale='pt-BR')
            p.goto(url)
            if theme=='escuro':p.click('#theme')
            if kind=='vazio':
                assert p.locator('[data-demo]').is_visible() and p.evaluate('data===null')
            else:p.click('[data-demo]')
            if kind=='unico':
                p.evaluate("""()=>{data.subjects=data.subjects.slice(0,1);data.assignments=data.assignments.slice(0,1);data.assessments=[];data.studySessions=[];render()}""")
                assert p.locator('.lead').inner_text()=='Lista 3 — Integrais Múltiplas'
            if kind=='cheio':
                p.evaluate("""()=>{const r=data.assignments[0];subject(r).name='Laboratório Interdisciplinar de Métodos Quantitativos Aplicados ao Planejamento Acadêmico';for(let i=1;i<=60;i++)data.assignments.push({...r,id:crypto.randomUUID(),title:r.title+' '+String(i).padStart(2,'0')});render()}""")
                assert p.locator('.lead').inner_text()=='Implementar Árvore AVL'
                p.click('[data-late]');assert p.locator('dialog .item').count()==61
                p.screenshot(path=out/f'atrasos-320x700-{theme}-normal.png')
                p.keyboard.press('Escape')
            if kind=='fronteira':
                p.click('#calendar');p.locator('[data-cell="2026-11-29"]').focus()
                for _ in range(2):p.keyboard.press('ArrowRight')
                assert p.evaluate('document.activeElement.dataset.cell')=='2026-12-01'
                assert '29 de novembro' in p.locator('#agenda').inner_text()
                p.keyboard.press('Enter')
                assert '1 de dezembro' in p.locator('#agenda').inner_text()
                p.click('#dashboard');p.locator('.day [data-day="2026-12-02"]').click()
                p.fill('[name=title]','Revisar integrais')
                p.click('form button')
                assert '30/11 a 06/12' in p.locator('h1').inner_text()
                assert 'Revisar integrais' in p.evaluate('document.activeElement.innerText')
                p.emulate_media(reduced_motion='reduce')
                p.click('[data-step="1"]')
                assert p.locator('.ledger').evaluate("el=>getComputedStyle(el).animationName")=='none'
                p.emulate_media(forced_colors='active')
                p.add_style_tag(content='*{letter-spacing:.12em!important;word-spacing:.16em!important;line-height:1.5!important}')
            assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
            observed.append({'theme':theme,'state':kind,'focus':p.evaluate('document.activeElement.textContent.slice(0,80)'),'status':p.locator('#status').inner_text()})
            p.close()
    b.close()
(out/'states.json').write_text(json.dumps(observed,ensure_ascii=False,indent=2))
