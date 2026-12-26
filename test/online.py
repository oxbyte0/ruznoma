"""The web version in a real Chrome: account, notes, reload, offline, second tab, backup to and from the desktop code. After npm run build:web."""
import sys,os,threading,functools,http.server,json,subprocess,tempfile
from playwright.sync_api import sync_playwright
ROOT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..');R=[];PW='a long Password 42 here'
def ok(n,v,x=''):R.append(bool(v));print('PASS' if v else 'FAIL',n,'' if v else str(x)[:700],flush=True)
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*a):pass
S=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(H,directory=os.path.join(ROOT,'dist/web')));threading.Thread(target=S.serve_forever,daemon=True).start();U=f'http://localhost:{S.server_address[1]}/'
D=tempfile.mkdtemp()
def ready(q):
    f=q.frames[-1]
    for _ in range(100):
        if f.evaluate('typeof STORE!=="undefined"&&!!STORE.ready'):return f
        q.wait_for_timeout(100)
    raise SystemExit('the program did not get ready')
with sync_playwright() as p:
    c=p.chromium.launch_persistent_context(D+'/p',executable_path='/usr/bin/google-chrome',args=['--no-sandbox'],viewport={'width':1300,'height':900},accept_downloads=True);errs=[]
    def new():
        q=c.new_page();q.set_default_timeout(15000);q.on('pageerror',lambda e:errs.append(str(e)[:300]));q.on('console',lambda m:m.type in('error','info') and 'ERR_' not in m.text and errs.append(m.text[:400]));return q
    q=new();q.goto(U);g=q.frame_locator('iframe')
    g.locator('#step h1').wait_for();print(g.locator('#step').inner_text()[:120].replace('\n',' | '))
    if g.locator('[data-do=create]').count():g.locator('[data-do=create]').first.click()
    g.locator('#name').fill('Web');g.locator('#np').fill(PW);g.locator('#np2').fill(PW);g.locator('#step [type=submit]').click();g.locator('.rec').wait_for(timeout=60000);key=g.locator('.rec').inner_text();ok('an account with a recovery key',len(key)>30,key)
    with q.expect_download() as d:g.locator('[data-do=save]').click()
    ok('the key can be saved',key in open(d.value.path()).read());g.locator('#step [type=checkbox]').check();g.locator('#step [type=submit]').click();g.locator('#v-today').wait_for(state='attached');f=ready(q);ok('the program opens',f.evaluate('STORE.account.name')=='Web');f.evaluate("STORE.put('settings','main',{...STORE.get('settings','main'),ui:'en',city:'Dushanbe',setup:true,langSet:true})");q.wait_for_timeout(500)
    ok('news is not offered here',not f.is_visible('[data-go=news]'));q.reload();g.locator('#pw').count();g.locator('#step h1').wait_for()
    if g.locator('[data-do=pick]').count():g.locator('[data-do=pick]').first.click()
    g.locator('#pw').fill('wrong password 1');g.locator('#step [type=submit]').click();q.wait_for_timeout(2500);ok('a wrong password is refused',g.locator('#err').inner_text(),'');q.wait_for_timeout(1500);g.locator('#pw').fill(PW);g.locator('#step [type=submit]').click();g.get_by_text('Wrong tries').wait_for();ok('the wrong try is reported',True);g.locator('#step [type=submit]').click()
    try:g.locator('#v-today').wait_for(state='attached')
    except Exception:print(g.locator('#step').inner_text())
    f=ready(q);[f.evaluate("document.querySelector('#guide [data-act=guideOk],#sheet [data-act=shut]')?.click()") for _ in range(3)]
    f.evaluate("go('notes')");q.wait_for_timeout(300);f.evaluate("document.querySelector('#guide [data-act=guideOk]')?.click()");f.click('[data-act=nNote]');q.keyboard.type('Offline');q.keyboard.press('Enter');q.keyboard.type('кириллица **bold**');q.keyboard.press('Escape');q.wait_for_timeout(1200)
    r=f.evaluate("""async()=>{const t=asker(DESK.notes),x=await t('filePut',new Uint8Array(70000).fill(7)),b=await t('fileGet',x.id);STORE.put('notes','pic',{t:'Pic',b:'![a.bin](file:'+x.id+')',created:1,upd:1});const v=asker(DESK.vault);const m=await v('save',{type:'login',title:'Mail',username:'me',password:'secret-Pass-9'});return [b.length,b[5],x.id,await v('list')]}""");ok('files and passwords work',r[0]==70000 and r[1]==7 and r[3][0]['title']=='Mail',r);q.wait_for_timeout(1200)
    raw=q.evaluate("""()=>new Promise(ok=>{const r=indexedDB.open('ruznoma');r.onsuccess=()=>{const g=r.result.transaction('files').objectStore('files'),k=g.getAllKeys(),v=g.getAll();v.onsuccess=()=>ok([k.result,v.result.map(x=>new TextDecoder().decode(x.data)).join('\\n')])}})""");ok('nothing readable is on the disk','кириллица' not in raw[1] and 'Offline' not in raw[1] and 'secret-Pass' not in raw[1] and any('/files/' in k for k in raw[0]),raw[0])
    q2=new();q2.goto(U);q2.wait_for_timeout(700);ok('a second tab waits','another tab' in q2.inner_text('#say'),q2.inner_text('#say'));q2.close()
    q.evaluate("navigator.serviceWorker.ready.then(()=>1)");q.wait_for_timeout(1500);c.set_offline(True);S.shutdown();q.reload();g.locator('#step h1').wait_for();ok('it opens without a network',True)
    if g.locator('[data-do=pick]').count():g.locator('[data-do=pick]').first.click()
    g.locator('#pw').fill(PW);g.locator('#step [type=submit]').click();g.locator('#v-today').wait_for(state='attached');f=ready(q);ok('and everything is there',any('кириллица **bold**'==n for n in f.evaluate("all('notes').map(n=>n.b)")),f.evaluate("all('notes')"))
    with q.expect_download() as d:f.evaluate("""async(pw)=>{const a=asker(DESK.account);window.__b=await a('backupSave')}""",PW)
    b=D+'/x.ruznoma';d.value.save_as(b)
    js='''const {Session}=require('./src/session'),fs=require('fs'),os=require('os'),B=require('./src/backup');(async()=>{const h=fs.mkdtempSync(os.tmpdir()+'/w-');const s=new Session(h,{outside:{clip:{},loader:()=>({close(){}}),alerts:{},changed(){},notify(){},idle:()=>0,openFile:async()=>({text:fs.readFileSync(process.argv[1],'utf8'),dir:''}),saveFile:async(n,t)=>{fs.writeFileSync(process.argv[3],t);return true}}});const r=await s.gate().restore();await s.gate().signIn(r.id,process.argv[2]);const l=Object.values(s.items()),p=l.find(x=>x.t==='Pic');const f=await s.noteActions().fileGet(/file:(\\w+)/.exec(p.b)[1]);const v=s.passwords().list();s.set('lists/notes/desk',{t:'From desktop',b:'x',created:1,upd:1});await s.store.flush();await s.account().backupSave();console.log(JSON.stringify([f.length,l.some(x=>x.b==='кириллица **bold**'),await s.passwords().reveal(v[0].id,'password')]));await s.end();fs.rmSync(h,{recursive:true})})()'''
    r=subprocess.run(['node','-e',js,b,PW,D+'/y.ruznoma'],cwd=ROOT,capture_output=True,text=True);ok('the backup opens in the desktop program',r.stdout.strip()=='[70000,true,"secret-Pass-9"]',r.stdout+r.stderr);c.close()
    S2=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(H,directory=os.path.join(ROOT,'dist/web')));threading.Thread(target=S2.serve_forever,daemon=True).start()
    c=p.chromium.launch_persistent_context(D+'/p2',executable_path='/usr/bin/google-chrome',args=['--no-sandbox']);q=new();q.goto(f'http://localhost:{S2.server_address[1]}/');g=q.frame_locator('iframe');g.locator('#step h1').wait_for()
    with q.expect_file_chooser() as fc:g.locator('[data-do=bring]').first.click()
    fc.value.set_files(D+'/y.ruznoma');g.locator('#step').get_by_text('Web').first.wait_for()
    if g.locator('[data-do=pick]').count():g.locator('[data-do=pick]').first.click()
    g.locator('#pw').fill(PW);g.locator('#step [type=submit]').click();g.locator('#v-today').wait_for(state='attached');f=ready(q);ok('and one from the desktop opens in the browser','From desktop' in f.evaluate("all('notes').map(n=>n.t)"));c.close()
    ok('no errors',not errs,errs)
print(sum(R),'of',len(R));sys.exit(0 if all(R) else 1)
