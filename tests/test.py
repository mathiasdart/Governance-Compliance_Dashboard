from pathlib import Path
from playwright.sync_api import sync_playwright
import glob,os,tempfile,openpyxl,datetime
os.chdir(Path(__file__).parent.parent)
pw=sync_playwright().start()
exe=glob.glob(str(Path.home()/'.cache/ms-playwright/chromium_headless_shell-*/chrome-headless-shell-linux64/chrome-headless-shell'))
browser=pw.chromium.launch(executable_path=exe[0] if exe else None)
p=browser.new_page(viewport={"width":1366,"height":768},offline=True)
errors=[]
p.on("pageerror",lambda e: errors.append(str(e)))
p.goto(Path('app/KEROVA.html').absolute().as_uri())
p.set_default_timeout(2500)
ev=p.evaluate
def wait_until(condition):
 # Poll from Python to respect the dashboard's policy against in-page eval.
 import time
 deadline=time.monotonic()+3
 while not ev(condition):
  if time.monotonic()>deadline:
   raise AssertionError((condition,p.locator('#toast').inner_text(),errors))
  time.sleep(0.03)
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
 w=openpyxl.load_workbook('examples/KEROVA.xlsx')
 w['Annuaire_comptes']['F10']='Oui'
 w['Annuaire_comptes']['E15']='Parti le 01/08/2026'
 w['Formation_IA']['D8']=30
 w['Contrats_externes']['I5']=datetime.date(2029,12,31)
 w['IA_Registre_2025'].append(['IA-17','Atlas Studios (MA)','Test local'])
 w['IA_Source_US']['E5']='No, requires human confirmation'
 w.save(x)
 p.set_input_files('#file',x);wait_until('m.cards.length===27')
 
 assert ev('m.no.length===8 && m.late.length===4 && m.trained===450 && date(m.contracts[0][8])==="2029-12-31" && m.actions[6].v===2')
 p.set_input_files('#file','examples/KEROVA.xlsx');wait_until('m.cards.length===26');assert ev('m.late.length===3&&m.trained===440')
 p.set_input_files('#file',{'name':'incorrect.xlsx','mimeType':'application/octet-stream','buffer':b'abc'})
 wait_until('document.querySelector("#toast").textContent.includes("refusé")')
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
ev('goto(0)')
see('.template','Download Excel template')
with tempfile.TemporaryDirectory() as d:
 with p.expect_download() as downloaded:
  click('.template button')
 f=Path(d)/'Dashboard.xlsx'
 downloaded.value.save_as(f)
 assert f.read_bytes()==Path('templates/Dashboard.xlsx').read_bytes()
 p.set_input_files('#file',f)
 wait_until('document.querySelector("#toast").textContent.includes("Import rejected")')
 assert ev('!m.manual && m.actions.length===19')
 result(14,'Modèle téléchargé identique, plan vide refusé')
 w=openpyxl.load_workbook(f)
 w['Plan_actions_conformite']['A5']='PA-06'
 w['Plan_actions_conformite']['C5']='Review access'
 w['Plan_actions_conformite']['G5']='Fait'
 w['Plan_actions_conformite']['J5']='Conforme'
 w.save(f)
 p.set_input_files('#file',f)
 wait_until('m.manual')
 assert ev('m.actions.length===1 && m.actions[0].v===0 && m.cards.length===0')
 result(15,'Plan minimal sans règle de démonstration')
 for k,row in {
  'IA_Registre_2025':['IA-01','Equipe (ES)','Assistant'],
  'Formation_IA':['Equipe (ES)',10,8,7],
  'Contrats_externes':['C01','Equipe (ES)','Vendor','','','Cloud',34],
  'Annuaire_comptes':['test','Equipe (ES)','Humain','User','En poste','Non']
 }.items():
  for j,v in enumerate(row):w[k].cell(5,j+1,v)
 w['Contrats_externes']['N5']=22
 w['Plan_actions_conformite']['J5']='Écart'
 w['Plan_actions_conformite']['K5']='Critique'
 w.save(f)
 p.set_input_files('#file',f)
 wait_until('m.trained===7')
 see('.stats','70%')
 assert ev('m.cards.length===1 && m.cards[0].risk==="À qualifier" && m.no.length===1 && m.actions[0].v===1')
 for i in range(7):
  ev(f'goto({i})')
  assert 'NaN' not in p.locator('main').inner_text()
  if i==4:see('.hero','€34k per year → €22k target')
 ev('start()')
 assert ev('!m.manual && m.actions.length===19')
 result(16,'Cinq onglets importés et retour à KEROVA')
assert not errors,errors
def cell(ref):return p.locator('[data-ref="'+ref+'"]')
def export_copy(path):
 with p.expect_download() as save:
  click('#editor .primary')
 save.value.save_as(path)
 return openpyxl.load_workbook(path)
with tempfile.TemporaryDirectory() as d:
 click('nav button:has-text("Edit workbook")')
 cell('E5').focus()
 p.fill('#entry','Review & audit <IT>')
 cell('G5').select_option('En cours')
 cell('H5').fill('60')
 cell('F5').fill('2027-03-15')
 click('.sheets button:has-text("Training")')
 cell('D5').fill('999')
 click('.apply')
 assert p.locator('#editError').inner_text() and ev('m.trained===440')
 cell('D5').fill('19')
 click('.sheets button:has-text("Contracts")')
 cell('G5').fill('1452')
 click('.apply')
 assert ev('m.contracts[0][6]===1452 && !m.contracts[0][13]')

 assert ev('m.trained===439 && !m.actions[0].done')
 x=Path(d)/'edit.xlsx'
 w=export_copy(x)
 a=w['Plan_actions_conformite']
 assert a['E5'].value=='Review & audit <IT>' and a['H5'].value==0.6
 assert a['F5'].value.date()==datetime.date(2027,3,15)
 assert a['H25'].data_type=='f' and len(w.sheetnames)==26
 p.once('dialog',lambda dialog:dialog.accept())
 p.set_input_files('#file',x)
 wait_until('current==="edit.xlsx"')
 assert ev('m.trained===439 && m.actions[0].r[4]==="Review & audit <IT>"')
 result(17,'Édition multi-onglets, validation, dates, export et réimport KEROVA')
 ev('goto(7)')
 click('button:has-text("Blank template")')
 cell('A5').evaluate(r'''e=>{
   const d=new DataTransfer();
   d.setData('text/plain','PA-01\tAudit\tCheck accounts');
   e.dispatchEvent(new ClipboardEvent('paste',{clipboardData:d,bubbles:true,cancelable:true}));
 }''')
 assert cell('C5').input_value()=='Check accounts'
 cell('G5').select_option('Fait')
 cell('J5').select_option('Écart')
 click('.sheets button:has-text("Contracts")')
 cell('A5').fill('C01')
 cell('G5').fill('42,5')
 cell('N5').fill('32')
 assert cell('O5').is_disabled()
 x=Path(d)/'custom.xlsx'
 w=export_copy(x)
 assert ev('m.manual && m.actions.length===1 && m.actions[0].v===1 && m.contracts[0][6]===42.5')
 assert w['Contrats_externes']['O5'].data_type=='f'
 assert len(w['Plan_actions_conformite'].data_validations.dataValidation)==3
 p.once('dialog',lambda dialog:dialog.accept())
 p.set_input_files('#file',x)
 wait_until('current==="custom.xlsx"')
 assert ev('m.manual && m.contracts[0][13]===32')
 result(18,'Modèle vierge, export et réimport avec formules et listes')
assert not errors,errors
ev('start()')
click('#languages button[lang=fr]')
ev('goto(7);editor.switchTab(1)')
assert cell('B5').input_value()=='CareLink (US)'
cell('B5').fill('Kerova Digital (ES)')
click('.apply')
see('#editState','Enregistré dans ce navigateur')
p.reload()
assert ev('m.cards.find(c=>c.id==="IA-01").z==="ES"')
ev('goto(7);editor.switchTab(1)')
assert cell('B5').input_value()=='Kerova Digital (ES)'
p.once('dialog',lambda d:d.dismiss())
click('.base button')
assert ev('m.cards[0].z==="ES"')
p.once('dialog',lambda d:d.accept())
click('.base button')
p.reload()
assert ev('m.cards[0].z==="US"')
result(19,'IA-01 reste en Espagne après F5, réinitialisation confirmée')
ev('goto(7);editor.switchTab(1)')
ev('() => {Storage.prototype.setItem=()=>{throw Error("quota")}}')
cell('B5').fill('Kerova Digital (ES)')
click('.apply')
see('#editState','Sauvegarde locale impossible')
assert ev('m.cards[0].z==="ES"')
result(20,'Stockage refusé signalé, données disponibles à l’export')
assert not errors,errors
print('20/20 · Chromium hors ligne · FR / EN · exemple, édition et sauvegarde')
browser.close();pw.stop()
