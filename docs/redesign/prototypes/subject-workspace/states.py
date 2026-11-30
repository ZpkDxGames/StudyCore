"""Supplementary fixture, keyboard, motion and accessibility probes."""
import json, re, copy, time
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parent
html=(root/'index.html').read_text()
pattern=r'(<script id="fixture" type="application/json">)(.*?)(</script>)'
fixture=json.loads(re.search(pattern,html,re.S)[2])
summary=[]
with sync_playwright() as api:
    browser=api.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    for shape in ['single','heavy','base']:
        data=copy.deepcopy(fixture)
        if shape=='single':
            data.update(subjects=data['subjects'][:1],assignments=data['assignments'][:1],assessments=[],studySessions=[])
        if shape=='heavy':
            data['subjects'][0]['name']='Laboratório Interdisciplinar de Métodos Quantitativos Aplicados ao Planejamento Acadêmico'
            for i in range(1,61):
                original=data['assignments'][0]
                data['assignments'].append(dict(original,id=f'00000000-0000-4000-8000-{1000+i:012}',title=f'{original["title"]} {i:02}'))
        for theme in ['claro','escuro']:
            page=browser.new_page(viewport={'width':320,'height':700},locale='pt-BR')
            page.route('http://127.0.0.1:8723/index.html',lambda route:route.fulfill(content_type='text/html',body=re.sub(pattern,lambda m:m[1]+json.dumps(data,ensure_ascii=False)+m[3],html,flags=re.S)))
            page.goto('http://127.0.0.1:8723/index.html')
            def btn(a):return page.locator(f'[data-act="{a}"]').first
            if theme=='escuro':btn('theme').click()
            btn('demo').click()
            lead=page.locator('.lead').inner_text()
            assert ('Lista 3' if shape=='single' else 'Implementar Árvore AVL') in lead
            assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
            if shape=='heavy':assert '61 em atraso' in page.locator('.late').inner_text()
            btn('subject').click()
            assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
            btn('new').click()
            page.locator('[name=title]').fill('Validação')
            page.locator('[name=deadline]').fill('31/02/2026')
            page.get_by_role('button',name='Salvar atividade').click()
            assert page.locator('#date-error').inner_text() and page.evaluate('document.activeElement.name')=='deadline'
            page.keyboard.press('Escape')
            btn('calendar').click()
            cell=page.locator('[tabindex="0"].day')
            cell.focus()
            for key,expected in [('PageDown','2026-12-29'),('Home','2026-12-28'),('End','2027-01-03'),('ArrowLeft','2027-01-02'),('ArrowUp','2026-12-26'),('Shift+PageUp','2025-12-26')]:
                page.keyboard.press(key)
                assert page.evaluate('document.activeElement.dataset.id')==expected
            page.keyboard.press('Space')
            assert '2025' in page.locator('#agenda').inner_text()
            page.emulate_media(reduced_motion='reduce', forced_colors='active')
            btn('next').click()
            assert page.evaluate('document.getAnimations().length')==0
            page.add_style_tag(content='*{letter-spacing:.12em!important;word-spacing:.16em!important;line-height:1.5!important}')
            assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
            summary.append(dict(shape=shape,theme=theme,width=320,lead=lead,invalidDateFocus='deadline',gridKeys=6,reducedAnimations=0))
            page.close()
    browser.close()
(root/'evidence/states.json').write_text(json.dumps(summary,indent=2,ensure_ascii=False))
