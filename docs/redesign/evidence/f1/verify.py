"""Chromium route, focus, touch, contrast and accessibility checks (local servers)."""
import sys
import json
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

out = Path(__file__).parent
base, candidate = sys.argv[1:3]
records = {}
def record(key, value):
    records[key] = value
    (out / "checks.json").write_text(json.dumps(records, ensure_ascii=False, indent=2))

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path="/usr/bin/chromium", args=["--no-sandbox"])
    for theme in ["light", "dark"]:
        p = browser.new_page(color_scheme=theme, viewport={"width":320,"height":700}, locale="pt-BR", has_touch=True)
        p.clock.set_fixed_time("2026-11-29T12:00:00Z")
        p.goto(candidate)
        first = p.get_by_role("link", name="Cadastrar primeira disciplina")
        expect(first).to_be_visible()
        record(theme + "-first", first.bounding_box())
        p.get_by_role("button", name="Carregar dados demonstrativos").tap()
        p.locator(".desk-next").wait_for()
        def sample(key, selector):
            values=p.locator(selector).first.evaluate(r"""e=>{
              const rgb=s=>s.match(/[\d.]+/g).slice(0,3).map(Number);
              let parent=e; while(getComputedStyle(parent).backgroundColor==='rgba(0, 0, 0, 0)') parent=parent.parentElement;
              const style=getComputedStyle(e),bg=getComputedStyle(parent).backgroundColor;
              function lum(color){return rgb(color).reduce((s,n,i)=>{const c=n/255;return s+[.2126,.7152,.0722][i]*(c<=.04045?c/12.92:((c+.055)/1.055)**2.4)},0)}
              const ratio=color=>(Math.max(lum(color),lum(bg))+.05)/(Math.min(lum(color),lum(bg))+.05);
              return {color:style.color,background:bg,textRatio:ratio(style.color),borderRatio:ratio(style.borderTopColor)};
            }""")
            record(theme+"-contrast-"+key,values)
        sample("deadline",".desk-next button")
        for route, ready in [("/", ".desk-next"), ("/atividades", "#filter-assignment-status")]:
            p.goto(candidate + route)
            p.locator(ready).wait_for()
            for w,h in [(320,700),(390,844),(768,1024),(1024,768),(1440,900),(1920,1080)]:
                p.set_viewport_size({"width":w,"height":h})
                p.wait_for_timeout(100)
                key = f"{theme}-{route.strip('/') or 'mesa'}-{w}"
                record(key, p.evaluate("({viewport:innerWidth, content:document.documentElement.scrollWidth})"))
                assert records[key]["content"] == w
                control = p.locator(".desk-next button").first if route == "/" else p.locator("main summary").first
                control.focus()
                record(key + "-focus",control.evaluate("e=>({visible:e.matches(':focus'), width:e.offsetWidth,height:e.offsetHeight})"))
                p.evaluate("scrollTo(0,0)")
                p.screenshot(path=out / (key+".png"))
        p.set_viewport_size({"width":390,"height":844})
        def audit(key):
            p.wait_for_timeout(450)
            p.add_script_tag(path="node_modules/axe-core/axe.min.js")
            result = p.evaluate("async()=>{const a=await axe.run();return Object.fromEntries(['violations','incomplete'].map(k=>[k,a[k].map(r=>({id:r.id,targets:r.nodes.map(n=>({selector:n.target,reason:n.failureSummary}))}))]))}")
            record(theme+"-"+key,result)
        audit("queue")
        def activate(el):
            if theme == "light":
                el.focus()
                el.press("Enter")
            else:
                el.tap()
        create = p.get_by_role("button", name="Nova atividade",exact=True).first
        activate(create)
        p.wait_for_timeout(250)
        audit("create")
        sample("select","#assignment-subject")
        sample("submit",'[role="dialog"] button[type="submit"]')
        for direction in ["Tab","Shift+Tab"]:
            for i in range(14):
                p.keyboard.press(direction)
                assert p.evaluate("!!document.activeElement.closest('[role=dialog]')")
        activate(p.get_by_role("button", name="Cadastrar atividade"))
        audit("validation")
        activate(p.get_by_role("button", name="Abrir calendário para escolher a data"))
        audit("date")
        p.keyboard.press("Escape")
        p.locator("#assignment-title").fill("Verificação F1")
        activate(p.get_by_role("button",name="Cadastrar atividade"))
        row = p.locator("main li").filter(has_text="Verificação F1")
        expect(row).to_be_visible()
        activate(row.locator('button[aria-label*="como concluída"]'))
        undo=p.locator("#assignment-undo")
        expect(undo).to_be_focused()
        expect(p.get_by_role("status").filter(has_text="Atividade concluída: Verificação F1")).to_be_visible()
        activate(undo)
        expect(row.locator('button[aria-label*="como concluída"]')).to_be_visible()
        activate(row.locator("summary"))
        activate(row.get_by_role("button",name="Editar atividade"))
        p.locator("#assignment-title").fill("Verificação editada F1")
        activate(p.get_by_role("button", name="Salvar alterações"))
        row=p.locator("main li").filter(has_text="Verificação editada F1")
        activate(row.get_by_role("button",name="Excluir atividade"))
        audit("delete")
        activate(p.get_by_role("button",name="Cancelar"))
        expect(row).to_be_visible()
        activate(row.get_by_role("button",name="Excluir atividade"))
        activate(p.get_by_role("alertdialog").get_by_role("button",name="Excluir atividade"))
        expect(row).to_have_count(0)
        activate(p.locator("#filter-assignment-status"))
        activate(p.get_by_role("option",name="Atrasadas"))
        expect(p.locator("main li")).to_have_count(1)
        activate(p.locator('main button[aria-label*="como concluída"]').first)
        expect(p.get_by_role("status").filter(has_text="Fora dos filtros atuais")).to_be_visible()
        activate(p.locator("#assignment-undo"))
        expect(p.locator("main li")).to_have_count(1)
        record(theme+"-crud","create, complete, focused undo, edit, cancel/confirm delete, overdue filter, filtered undo passed")
        p.goto(candidate)
        p.locator(".desk-next").wait_for()
        audit("dashboard")
        btn=p.locator(".desk-next button").first
        activate(btn)
        undo=p.locator("#agenda-undo")
        expect(undo).to_be_visible()
        if theme=="light": expect(undo).to_be_focused()
        activate(undo)
        expect(p.get_by_role("status").filter(has_text="Atividade reaberta:")).to_be_visible()
        activate(p.get_by_role("button",name="Nova atividade",exact=True).first)
        audit("quick")
        p.keyboard.press("Escape")
        p.reload()
        p.evaluate("""() => {let d=JSON.parse(localStorage.getItem('studycore:v1'));
          d.subjects[1].name='Estruturas de Dados e Algoritmos Aplicados ao Desenvolvimento de Sistemas (Demonstração)';
          for(let i=1;i<=60;i++) d.assignments.push({...d.assignments[0], id:crypto.randomUUID(),title:'Entrega fictícia '+i});
          localStorage.setItem('studycore:v1',JSON.stringify(d));}""")
        p.set_viewport_size({"width":320,"height":700})
        p.reload()
        p.get_by_text("61 entregas atrasadas").wait_for()
        p.wait_for_timeout(300)
        box=p.locator(".desk-next").bounding_box()
        assert box["y"]+box["height"] < 700
        record(theme+"-heavy",{"panel":box,"button":p.locator(".desk-next button").first.bounding_box()})
        p.screenshot(path=out / ("dense-"+theme+".png"))
        p.goto(candidate+"/atividades")
        p.locator("#filter-assignment-status").wait_for()
        p.emulate_media(forced_colors="active", reduced_motion="reduce")
        p.add_style_tag(content="*{letter-spacing:.12em!important;word-spacing:.16em!important;line-height:1.5!important}p{margin-bottom:2em!important}")
        p.set_viewport_size({"width":640,"height":900})
        p.add_style_tag(content="body{zoom:2}")
        record(theme+"-zoom",p.evaluate("({viewport:innerWidth,content:document.documentElement.scrollWidth})"))
        p.set_viewport_size({"width":320,"height":700})
        p.add_style_tag(content="body{zoom:1}")
        record(theme+"-spacing",p.evaluate("document.documentElement.scrollWidth"))
        p.evaluate("""() => {let d=JSON.parse(localStorage.getItem('studycore:v1'));d.subjects.forEach(s=>s.status='archived');localStorage.setItem('studycore:v1',JSON.stringify(d))}""")
        p.reload()
        expect(p.locator("main li")).to_have_count(65)
        expect(create).to_be_disabled()
        record(theme+"-archived",65)
        p.context.close()
    p=browser.new_page(viewport={"width":390,"height":844},locale="pt-BR")
    p.clock.set_fixed_time("2026-11-29T12:00:00Z")
    p.goto(base)
    p.get_by_role("button",name="Carregar dados demonstrativos").click()
    p.goto(base+"/atividades")
    p.locator("#filter-assignment-status").wait_for()
    p.screenshot(path=out / "before-queue-390.png")
