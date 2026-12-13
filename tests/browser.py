import os
from pathlib import Path
from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROME'),args=['--no-sandbox'])
 p=b.new_page()
 errors=[]
 p.on('pageerror',lambda e:errors.append(str(e)))
 p.set_default_timeout(2200)
 url=(Path(__file__).resolve().parents[1]/'index.html').as_uri()
 p.goto(url)
 print(errors,p.locator('#count').text_content())
 assert p.locator('tbody tr').count()==73
 p.click('[data-key="doc.r1"]')
 assert '60 of 241' in p.inner_text('article')
 p.click('.close')
 p.select_option('#era','baseline')
 assert '0–3' in p.inner_text('[data-key="doc.r1"]')
 p.click('#reset')
 p.click('#choose');p.check('input[value=octopus]');p.click('#apply')
 p.select_option('#filter','Reviewed')
 assert p.locator('[data-key="octopus.r23"]').count()==1
 with p.expect_download() as d:p.click('#csv')
 assert 'octopus.r23' in d.value.path().read_text()
 p.click('#reset')
 p.click('[data-key="human.r1"]');p.click('#review >> xpath=../summary')
 for t in p.locator('textarea').all():t.fill('test <b> inert')
 p.fill('[name=positive]','10');p.fill('[name=hit]','4');assert '40.0%' in p.inner_text('#preview')
 p.fill('[name=url]','https://example.org')
 p.fill('[name=reviewer]','tester')
 p.select_option('#score','1')
 p.click('#review button')
 p.reload()
 assert 'tester' in p.inner_text('article')
 p.click('.close')
 def tab(t):p.locator('nav button',has_text=t).click()
 tab('Detectability');assert p.inner_text('[data-key="doc.r1"]').startswith('Limited')
 tab('Controls');p.click('#runall')
 assert p.evaluate('fixtures.every((_,i)=>{let r=controlResult(i);return r.baseline[0]===r.baseline[1]&&r.probe[0]!==r.probe[1]})')
 tab('Blind');p.click('#judge button');p.select_option('#j0','Yes');p.click('#judge button')
 assert '1 of 5' in p.inner_text('#summary')
 tab('Reed');p.fill('[name=episode]','A');p.fill('[name=inside]','B');p.fill('[name=event]','C');p.click('#episode button')
 assert p.locator('#episodes section').count()==1
 tab('Lenses');p.select_option('#subject','bee')
 assert p.locator('#trad section').count()==17
 tab('Sources');p.fill('#source','pigeons')
 assert p.locator('#refs li').count()==1
 p.set_viewport_size({'width':375,'height':780})
 for t in ['Atlas','Detectability','Controls','Blind','Reed','Lenses','Sources']:
  tab(t);assert p.evaluate('document.documentElement.scrollWidth<=innerWidth'),t
 assert not errors,errors
 print('Browser checks passed')
