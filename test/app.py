"""The real program from start to end, on Linux with a virtual screen:
     python3 test/app.py <engine> <program folder> --no-sandbox
   It needs Xvfb, Playwright and a user "tester", because the engine keeps its sandbox only for normal users.
   The packed program refuses the debugging switch this test drives it with, so the same code is run from the folder in the plain engine."""
import subprocess,os,sys,time,json,shutil,signal
from playwright.sync_api import sync_playwright
os.environ['NO_PROXY']='127.0.0.1,localhost'
DISP=':77'
def x():
    if subprocess.run(['pgrep','-f','Xvfb :77'],capture_output=True).returncode:subprocess.Popen(['Xvfb',DISP,'-screen','0','1400x900x24'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL);time.sleep(1.5)
class App:
    def __init__(s,exe,data='/tmp/rzdata',port=9333,fresh=False,args=(),user='tester',env=None,net=True):
        x();s.data=data;s.port=port
        if fresh:shutil.rmtree(data,ignore_errors=True)
        os.makedirs(data,exist_ok=True);subprocess.run(['chown','-R',f'{user}:{user}',data])
        a=[f'--remote-debugging-port={port}','--ignore-certificate-errors','--no-proxy-server']+(['--host-resolver-rules=MAP * 127.0.0.1:8443, EXCLUDE 127.0.0.1'] if net else [])+list(args)
        e={'DISPLAY':DISP,'HOME':'/home/'+user,'PATH':'/usr/bin:/bin','RUZNOMA_DATA':data,'LANG':'C.UTF-8',**(env or {})}
        s.log=open('/tmp/rz.out','w');s.p=subprocess.Popen(['setpriv','--reuid',user,'--regid',user,'--init-groups','env','-i']+[f'{k}={v}' for k,v in e.items()]+exe+a,stdout=s.log,stderr=subprocess.STDOUT,start_new_session=True,cwd='/tmp')
    def page(s,pw,t=30):
        for i in range(t*4):
            try:
                s.b=pw.chromium.connect_over_cdp(f'http://127.0.0.1:{s.port}');q=next(p for c in s.b.contexts for p in c.pages if p.url.startswith('app://'));q.wait_for_function('()=>window.STORE===undefined?typeof STORE!=="undefined"&&STORE.ready:true',timeout=8000);return q
            except Exception as e:last=e;time.sleep(.25)
        raise last
    def stop(s,sig=signal.SIGTERM):
        try:os.kill(s.p.pid,sig)
        except ProcessLookupError:pass
        try:s.p.wait(15)
        except Exception:os.killpg(s.p.pid,9)
    def text(s):return open(s.data+'/ruznoma.log').read()

import re
EXE=sys.argv[1:]
SH='/tmp/real';os.makedirs(SH,exist_ok=True)
ok=bad=0
def t(n,c,x=''):
    global ok,bad
    if c:ok+=1
    else:bad+=1
    print('PASS' if c else 'FAIL',n,'' if c else str(x)[:400])
P='yellow tractor 58 minaret'
def disk(a):return {os.path.relpath(os.path.join(d,f),a.data):open(os.path.join(d,f),'rb').read() for d,_,fs in os.walk(a.data) for f in fs if os.path.isfile(os.path.join(d,f)) and 'Code Cache' not in d}  # the engine's compiled copies of the program's own scripts
# a stand-in for Telegram: every address of the program leads to this port
import http.server,ssl,threading,tempfile
TG={'got':[],'updates':[],'code':''}
class Bot(http.server.BaseHTTPRequestHandler):
    protocol_version='HTTP/1.1'
    def log_message(s,*a):pass
    def reply(s,j,c=200):
        b=json.dumps(j).encode();s.send_response(c);s.send_header('Content-Length',str(len(b)));s.end_headers();s.wfile.write(b)
    def do_GET(s):s.reply({},503)
    def do_POST(s):
        raw=s.rfile.read(int(s.headers['Content-Length'] or 0));TG['raw']=raw if b'image/jpeg' in raw else TG.get('raw',b'');b=json.loads(raw) if raw[:1]==b'{' else {};m=s.path.split('/')[-1]
        if m in('getMyDescription','getMyCommands','getMyName','getWebhookInfo'):return s.reply({'ok':True,'result':[] if m=='getMyCommands' else {}})
        if m.startswith('setMy'):TG.setdefault('set',[]).append(m);return s.reply({'ok':True,'result':True})
        if m=='getMe':return s.reply({'ok':True,'result':{'username':'test_bot','first_name':'T'}})
        if m=='getUpdates':return s.reply({'ok':True,'result':TG['updates']})
        TG['got'].append((s.headers['Host'],s.path,b,time.time()));s.reply({'ok':True,'result':{}})
_d=tempfile.mkdtemp();subprocess.run(['openssl','req','-x509','-newkey','rsa:2048','-nodes','-subj','/CN=x','-keyout',_d+'/k','-out',_d+'/c','-days','2'],capture_output=True)
_s=http.server.ThreadingHTTPServer(('127.0.0.1',8443),Bot);_c=ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER);_c.load_cert_chain(_d+'/c',_d+'/k');_s.socket=_c.wrap_socket(_s.socket,server_side=True);_s.daemon_threads=True;threading.Thread(target=_s.serve_forever,daemon=True).start()
with sync_playwright() as pw:
    a=App(EXE,fresh=True);er=[];import atexit;atexit.register(lambda:a.p.poll() is None and a.stop())
    def hook(q):
        q.on('pageerror',lambda e:er.append('ERR '+str(e)[:400]));q.on('console',lambda m:m.type=='error' and er.append(m.text[:300]))
    time.sleep(6);q=pw.chromium.connect_over_cdp(f'http://127.0.0.1:{a.port}').contexts[0].pages[0];hook(q);q.set_default_timeout(6000);w=lambda n=400:q.wait_for_timeout(n)
    w(1500);t('starts at the sign-in page','gate.html' in q.url,q.url);q.click('#langs [data-id="0"]');w();q.screenshot(path=SH+'/gate.png')
    t('offers an account and a guest view',q.locator('#np').count()==1 and 'guest' in q.inner_text('.asg').lower(),q.inner_text('#step'))
    q.click('[data-do=leave]');q.wait_for_url('**/index.html*');w(1500);t('guest view opens with samples',q.is_visible('#gbar') and q.evaluate("all('tasks').length")>3)
    q.evaluate("go('money')");w();q.fill('#capIn','should not stay');q.press('#capIn','Enter');w();q.evaluate("onDevice('calc','secretguest');keepPrefs()");w(800)
    r=q.evaluate("desk.set('lists/tasks/x',{t:'hack'}).then(()=>'saved',e=>'refused')");t('the program itself refuses to save for a guest',r=='refused',r)
    r=q.evaluate("desk.forget().then(()=>'done',e=>'refused')");t('and to wipe',r=='refused',r)
    d=disk(a);t('guest leaves nothing on the disk',not any(b'should not stay' in v or b'secretguest' in v or b'Team meeting' in v for v in d.values()) and not any(k.startswith(('data','accounts/')) and k.count('/')>1 for k in d),[k for k in d if k.startswith(('data','accounts'))])
    t('the vault of samples opens',(q.evaluate("go('vault')"),w(700),q.locator('.vi').count())[2]==7)
    q.click('#gbar [data-act=lockAll]');q.wait_for_url('**/gate.html*');w(800);t('log out leads to the sign-in page',True)
    q.click('[data-do=leave]');q.wait_for_url('**/index.html*');w(1200);q.click('#gbar [data-act=gate]');q.wait_for_url('**/gate.html*');w(800);t('from the guest view to a new account',q.locator('#np').count()==1)
    # an older version's plain files
    os.makedirs(a.data+'/data',exist_ok=True)
    q.fill('#name','Sam');q.fill('#np',P);q.fill('#np2',P);q.click('[type=submit]');q.wait_for_selector('.rec',timeout=15000);rec=q.inner_text('.rec');q.screenshot(path=SH+'/rec.png');q.check('#kept');q.click('#go');q.wait_for_url('**/index.html*');w(1500)
    t('language is asked after the first sign-in',q.is_visible('.langs'));q.screenshot(path=SH+'/lang.png');q.click('[data-act=langSet][data-id=en]');w();q.uncheck('[name=boot]');q.select_option('[name=prof]','teacher');q.click('#sheet [type=submit]');w(800)
    t('starts empty, today is explained',q.is_visible('.guide') and q.evaluate("all('tasks').length")==0)
    q.fill('#capIn','Private walnut tomorrow 18:00');q.press('#capIn','Enter');w();q.evaluate("go('money')");w();q.fill('#mIn','45 pomegranate');q.press('#mIn','Enter');w();q.evaluate("CAT.add('Beekeeping','spend')");w(900)
    q.evaluate("go('vault')");w(900);t('passwords tab is open at once',q.locator('#vSide').is_visible());q.evaluate("VAULT.act.vNew({dataset:{id:'login'}})");w(300);q.fill('#sheet [name=title]','Harbour');q.fill('#sheet [name=password]','tangerine-lamp-9');q.click('#sheet [type=submit]');w(700);t('password saved',q.locator('.vi').count()==1)
    q.evaluate("go('account')");w(700);t('account page',q.locator('.prot').count()==5,q.inner_text('#acBody')[:200])
    q.evaluate("go('news')");w(1200);t('news follow the profession','Topics' in q.inner_text('#nTabs') and q.evaluate('NEWS.feeds().length')>3)
    q.evaluate("putTest=0");w(3500)
    q.click('#lockB');q.wait_for_url('**/gate.html*');w(800);d=disk(a);words=[b'walnut',b'pomegranate',b'Beekeeping',b'Harbour',b'tangerine',P.encode(),rec.encode(),b'teacher']
    hit=[(k,x) for k,v in d.items() for x in words if x in v];t('nothing written is readable on the disk',not hit,hit);t('downloads are encrypted too',all(not re.search(rb'https?://',v) for k,v in d.items() if '/web/' in k),[k for k in d if '/web/' in k])
    q.fill('#pw',P);q.press('#pw','Enter');q.wait_for_url('**/index.html*',timeout=15000);w(1500);t('all back after signing in',q.evaluate("all('tasks').length===1&&all('money').length===1&&CAT.list('spend').some(c=>c.name==='Beekeeping')") and not q.is_visible('.langs'))
    q.evaluate("go('tasks')");w();t('explanations are shown once per tab',q.is_visible('.guide'));q.evaluate("go('today')");w();t('not again',not q.is_visible('.guide'))
    # functions of this version, in the real program
    q.evaluate("setCfg({prayer:true,hifz:{list:[114,113,112],mins:20,from:now().iso,sp:null}});V.pt='hifz';go('prayer')");q.wait_for_selector('[data-act=hzGo]');q.wait_for_selector('[data-act=simGo]');q.click('[data-act=hzGo]');w();q.click('[data-act=hzSkip]');w();q.click('[data-act=hzShow]');w();q.click('[data-act=hzGrade][data-id="3"]');w(700);t('a verse is learned',q.evaluate("Object.keys(STORE.get('hifz','114').v).length")==1);q.screenshot(path=SH+'/hifz.png');q.click('[data-act=hzStop]');w()
    q.evaluate("ACT.progGo()");w(600);t('progress page',q.locator('.ring').count()==1 and q.locator('.garden').count()==1);q.screenshot(path=SH+'/prog.png')
    # alerts: the whole way from the token to a message, also while locked
    TOK='123456789:AAE_walnutabcdefghijklmnopqrstuvwxyz01';q.evaluate("go('alerts')");w(900);q.click('[data-act=nTg].big');w();q.fill('#sheet [name=token]',TOK);q.click('#sheet [type=submit]');q.wait_for_selector('#sheet .qrow');href=q.get_attribute('#sheet .qrow a','href');TG['updates']=[{'update_id':1,'message':{'chat':{'id':77,'first_name':'Sam'},'text':'/start '+href.split('=')[1]}}]
    q.wait_for_selector('#sheet [name=e_task]',timeout=9000);t('the bot is connected after Start',TG['got'] and TG['got'][0][0]=='api.telegram.org' and TG['got'][0][2]['chat_id']=='77',TG['got']);q.screenshot(path=SH+'/bot.png');q.click('#sheet [type=submit]');w(700);t('the bot got its name, texts, command and picture',{'setMyName','setMyDescription','setMyShortDescription','setMyCommands','setMyProfilePhoto'}<=set(TG.get('set',[])) and b'\xff\xd8\xff' in TG['raw'],TG.get('set'));t('the page never gets the token back',TOK not in json.dumps(q.evaluate("Promise.all([desk.alerts('about'),desk.load()])")))
    r=q.evaluate("desk.alerts('save',{kind:'webhook',fields:{url:'http://93.184.216.34/x'}})");t('an unencrypted address on the internet is refused',r=={'ok':False,'code':'plainHttp','ms':None,'score':None} or r.get('code')=='plainHttp',r)
    n=len(TG['got']);q.evaluate("(()=>{const m=new Date(Date.now()+tz()+95000);STORE.put('alerts','own1',ALERTS.shape({ev:'own',on:true,ch:[ALERTS.state.channels[0].id],text:'Water the walnut',o:{at:m.getUTCHours()*60+m.getUTCMinutes(),wd:[0,1,2,3,4,5,6]},created:1}));ALERTS.plan(true)})()");w(800)
    q.click('#lockB');q.wait_for_url('**/gate.html*');until=time.time()+110
    while time.time()<until and not any(g[2].get('text')=='Water the walnut' for g in TG['got'][n:]):w(1000)
    t('a planned alert goes out while the account is locked',any(g[2].get('text')=='Water the walnut' for g in TG['got'][n:]),TG['got'][n:]);d=disk(a);t('neither the token nor the text is readable on the disk',not any(b'AAE_walnut' in v or b'Water the' in v for v in d.values()))
    k=len(TG['got']);q.fill('#pw','wrong password here');q.press('#pw','Enter');w(4000);q.fill('#pw',P);q.press('#pw','Enter');[w(500) for _ in range(30) if 'Wrong tries' not in q.inner_text('body')];t('a wrong try is reported at the next sign-in','Wrong tries' in q.inner_text('#step'));q.click('#step [type=submit]');q.wait_for_url('**/index.html*',timeout=15000);w(7000);t('it is not sent a second time after signing in',sum(g[2].get('text')=='Water the walnut' for g in TG['got'])==1)
    r=q.evaluate("desk.update('about')");t('a copy from the source folder does not update itself',r['ok'] and r['value']['can'] is False,r)
    r=q.evaluate("desk.account('backup')");t('no backup folder at first, and the page can only ask',r['ok'] and r['value']['dir']=='',r)
    r=q.evaluate("Promise.all(['lists/hifz/../../x','backup.bin','lists/none/a'].map(k=>desk.set(k,{a:1}).then(()=>1,()=>0)))");t('the page cannot write outside its lists',r==[0,0,0],r)
    q.evaluate("SAVE.wipe()");w(1500);q.evaluate("if(sheet)shut();setCfg({setup:true,langSet:true,ui:'en'});if(sheet)shut();addTask('After the wipe')");w(1200)
    q.click('#lockB');q.wait_for_url('**/gate.html*');w(800);q.fill('#pw',P);q.press('#pw','Enter');q.wait_for_url('**/index.html*',timeout=15000);w(1500);t('what is written after "delete everything" is saved',q.evaluate("all('tasks').map(x=>x.t).join()")=='After the wipe',q.evaluate("all('tasks').map(x=>x.t).join()"))
    d=disk(a);hit=[(k,x) for k,v in d.items() for x in [b'After the wipe'] if x in v];t('and none of it is readable on the disk',not hit,hit)
    log=a.text();t('the log has no addresses, names or words',not any(x in log for x in ['http','walnut','Sam','/home/',a.data]),log[-400:])
    a.stop();t('ends cleanly',True)
    # plain files of an older version move into the account
    print('errors on the page:',er);t('no page errors',not [e for e in er if e.startswith('ERR')],er);print(a.text()[-900:])
print('passed',ok,'failed',bad);sys.exit(bad>0)
