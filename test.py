from pathlib import Path
from playwright.sync_api import sync_playwright
import glob,os,tempfile,openpyxl,datetime
os.chdir(Path(__file__).parent)
pw=sync_playwright().start()
exe=glob.glob(str(Path.home()/'.cache/ms-playwright/chromium_headless_shell-*/chrome-headless-shell-linux64/chrome-headless-shell'))
browser=pw.chromium.launch(executable_path=exe[0] if exe else None)
p=browser.new_page(viewport={"width":1366,"height":768},offline=True)
errors=[]
p.on("pageerror",lambda e: errors.append(str(e)))
p.goto(Path('KEROVA.html').absolute().as_uri())
p.set_default_timeout(2500)
ev=p.evaluate
def click(q):p.locator(q).first.click()
def see(q,t):
 assert t in p.locator(q).inner_text(),(q,t,p.locator(q).inner_text()[:250])
def close():p.keyboard.press('Escape')
def result(i,msg):print('OK',i,msg)
assert ev('m.actions.length===19&&m.actions.filter(a=>a.done).length===16&&[0,1,2].map(v=>m.actions.filter(a=>a.done&&a.v===v).length).join()==="1,13,2"')
click('.stat:nth-child(2)');assert p.locator('tbody tr').count()==13
result(1,'19 / 16 / 13 / 2 / 1')
click('tr:has-text("PA-06")');see('dialog','APP-21');see('dialog','FL-10');click('dialog summary:has-text("APP-21")');see('dialog','Non relié au CRM');close()
result(2,'FL-10 et APP-21')
click('#demo');click('.demoGrid button:nth-child(2)');click('.hero button');see('dialog','scheduler-svc');see('dialog','no human confirmation');see('dialog','Départ signalé')
see('dialog','Écart de version');close()
result(3,'IA-01 v2')
click('#demo');click('.demoGrid button:nth-child(3)');click('.hero button')
for v in ['s.patel','k.elidrissi','l.ramirez']:see('table',v)
assert p.locator('tbody tr').count()==3
click('button:has-text("Services sans titulaire")');see('tbody','scheduler-svc')
result(4,'3 comptes et 1 service')
p.fill('#q','MFA');see('.hero','9 sur 14');click('.hero button');assert p.locator('tbody tr').count()==9
p.select_option('select[aria-label=Pays]','MX');assert p.locator('tbody tr').count()==4
result(5,'9/14, 4 au Mexique')
p.fill('#q','Formation au Maroc');see('.hero','20 / 260');click('.hero button');see('dialog','7,7 %');close()
p.fill('#q','How many staff completed AI training?');see('.hero','440 / 1195');see('.hero','36,8 %')
result(6,'440 et 20 au Maroc')
click('#demo');click('.demoGrid button:nth-child(6)');click('.hero button');assert p.locator('tbody tr').count()==10;see('tbody','Robot de consolidation')
assert ev('m.cards.length===26')
result(7,'26 dont 10 candidats')
click('#demo');click('.demoGrid button:nth-child(7)');click('.hero button');assert p.locator('tbody tr').count()==33;assert ev('sum(m.contracts,6)===9618&&sum(m.contracts,13)===8418')
with p.expect_download() as e:click('button:has-text("Export CSV")')
assert len(e.value.path().read_text().splitlines())==34
result(8,'33 contrats, 9618 et 8418, CSV')
click('#demo');click('.demoGrid button:nth-child(8)');click('.hero button');assert p.locator('tbody tr').count()==2
see('tbody','PA-05');see('tbody','PA-14')
result(9,'PA-05 et PA-14')
for i in range(8):
 click('#demo');click('.demoGrid button:nth-child('+str(i+1)+')');click('.hero button')
 if p.locator('dialog').is_visible():close()
for i in range(7):
 ev(f'goto({i})')
 assert ev('document.body.scrollWidth<=innerWidth'),i
for i in range(26):
 ev(f'cardView({i})');see('dialog','Pièces et lignes sources');close()
for i in range(19):
 ev(f'actionView({i})');see('dialog','Suite à donner');close()
with tempfile.TemporaryDirectory() as d:
 x=Path(d)/'simulation.xlsx'
 w=openpyxl.load_workbook('KEROVA.xlsx')
 w['Annuaire_comptes']['F10']='Oui'
 w['Annuaire_comptes']['E15']='Parti le 01/08/2026'
 w['Formation_IA']['D8']=30
 w['Contrats_externes']['I5']=datetime.date(2029,12,31)
 w['IA_Registre_2025'].append(['IA-17','Atlas Studios (MA)','Test local'])
 w['IA_Source_US']['E5']='No, requires human confirmation'
 w.save(x)
 p.set_input_files('#file',x);p.wait_for_function('m.cards.length===27')
 
 assert ev('m.no.length===8 && m.late.length===4 && m.trained===450 && date(m.contracts[0][8])==="2029-12-31" && m.actions[6].v===2')
 p.set_input_files('#file','KEROVA.xlsx');p.wait_for_function('m.cards.length===26');assert ev('m.late.length===3&&m.trained===440')
 p.set_input_files('#file',{'name':'incorrect.xlsx','mimeType':'application/octet-stream','buffer':b'abc'})
 p.wait_for_function('document.querySelector("#toast").textContent.includes("refusé")')
 assert ev('m.cards.length===26')
result(10,'Réimport et restauration, fichier invalide refusé')
p.set_viewport_size({'width':390,'height':844})
ev('goto(0)');assert ev('document.body.scrollWidth<=innerWidth')
assert ev('innerWidth===390')
assert not errors,errors
p.select_option('select[aria-label=Pays]','MX')
click('#languages button[lang=en]')
see('h1','Overview')
assert ev('z==="MX" && document.body.scrollWidth<=innerWidth')
see('.stats','19.4%')
click('#languages button[lang=fr]')
assert ev('z==="MX" && document.documentElement.lang==="fr"')
see('.stats','19,4 %')
result(11,'FR / EN sur mobile avec filtre Mexique')
p.set_viewport_size({'width':1366,'height':768})
click('#languages button[lang=en]')
for i in range(8):
 click('#demo')
 p.locator('.demoGrid button').nth(i).click()
 see('.hero','View evidence')
 click('.hero button')
 if i==0:
  see('dialog','Next step')
  click('dialog summary:has-text("APP-21")')
  see('dialog','Non relié au CRM')
 close()
result(12,'8 questions en anglais et preuve originale')
p.reload()
see('h1','Overview')
see('.stats','36.8%')
ev('goto(4)')
see('.hero','€9,618k per year → €8,418k target')
assert not errors,errors
result(13,'Langue mémorisée et formats anglais')
print('13/13 · Chromium hors ligne · 8 parcours · 26 fiches · 19 contrôles')
browser.close();pw.stop()
