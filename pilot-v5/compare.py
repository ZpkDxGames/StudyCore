from pathlib import Path
import json
from playwright.sync_api import sync_playwright
from PIL import Image,ImageDraw,ImageFont
out=Path('evidence')
raw=Path('semestre-aurora.json').read_text()
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 for w,h in [(390,844),(1440,900)]:
  ctx=b.new_context(viewport=dict(width=w,height=h),locale='pt-BR',reduced_motion='reduce' if w==390 else 'no-preference')
  ctx.add_init_script("if (!localStorage.getItem('studycore:v1')) localStorage.setItem('studycore:v1',"+json.dumps(raw)+")")
  page=ctx.new_page()
  page.clock.set_fixed_time("2026-12-03T12:00:00Z")
  page.goto('http://localhost:3221/calendario?dia=2026-12-03')
  link=page.get_by_role('link',name='Abrir disciplina')
  link.wait_for(timeout=8000)
  for state in ['date','course']:
   if state=='course':link.click();page.get_by_role('link',name='Ver em Planejar').wait_for()
   page.wait_for_timeout(500)
   path=out/f'v4-{state}-{w}.png'
   page.screenshot(path=path)
   comp=Image.new('RGB',(2*w+12,h+48),'#eee')
   pen=ImageDraw.Draw(comp)
   for i,v in enumerate([4,5]):
    pen.text((12+i*(w+12),10),f'StudyCore {v}.0   /   {w} × {h}',font=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',18),fill='black')
    comp.paste(Image.open(out/f'v{v}-{state}-{w}.png'),(i*(w+12),48))
   comp.save(out/f'compare-{state}-{w}.webp',quality=92)
  page.get_by_role('link',name='Ver em Planejar').click()
  link.wait_for()
  print(w,'4.0 date → course → date: two activations')
  ctx.close()
