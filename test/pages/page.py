import json,sys,datetime
from playwright.sync_api import sync_playwright
import atexit,functools,http.server,os,threading
# The page is opened in Chrome with a stand-in for the program behind it (MOCK), so every screen can be driven quickly.
WEB=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','..','web')
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*a):pass
    def do_GET(self):
        if self.path=='/favicon.ico':self.send_response(204);self.end_headers();return
        super().do_GET()
SRV=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=WEB));SRV.daemon_threads=True
threading.Thread(target=SRV.serve_forever,daemon=True).start();PORT=SRV.server_address[1]
def fonts(c):pass
# every screen of the program: view, and what to set before it is drawn
V=[('today',''),('tasks',''),('tasks',"V.tf='board'"),('tasks',"V.tf='cal'"),('notes',''),('notes',"NOTES.state.view='table'"),('notes',"NOTES.state.view='graph'"),('notes',"NOTES.state.view='more'"),('focus',''),('focus',"V.ft='cards'"),('focus',"V.ft='stats'"),('money',"V.mt='over'"),('money',"V.mt='list'"),('money',"V.mt='bills'"),('money',"V.mt='shop'"),('money',"V.mt='plan'"),('prayer',"V.pt='times'"),('prayer',"V.pt='pray'"),('prayer',"V.pt='quran'"),('prayer',"V.pt='quran';V.sura=36"),('prayer',"V.pt='dua'"),('prayer',"V.pt='posts'"),('vault',''),('news',"V.nt='news'"),('news',"V.nt='jobs'"),('news',"V.nt='src'"),('people',''),('tools',"V.tool='calc'"),('tools',"V.tool='money'"),('tools',"V.tool='units'"),('tools',"V.tool='qr'"),('review',''),('alerts',''),('account','')]
V+=[('prayer',"V.pt='hifz'"),('review',"V.rt='prog'"),('review',"V.rt='week'"),('account','')]
MOCK='''(()=>{const D=JSON.parse(sessionStorage.db||'null')||window.__SEED||{};window.__D=D;const cp=x=>JSON.parse(JSON.stringify(x)),sv=()=>{sessionStorage.db=JSON.stringify(D)},W=ms=>new Promise(r=>setTimeout(r,ms||0)),LAT=window.__LAT||10;sv();
const none=n=>async(w)=>w==='about'?{ok:true,value:ACC_}:w==='events'?{ok:true,value:[]}:w==='backup'?{ok:true,value:{dir:'',last:0,looked:0,bad:'',since:0,name:''}}:{ok:false,code:'noAccount'};const ACC_={id:'a1',name:'Test',colour:1,created:Date.now()-864e5,codes:false,keyFile:false,device:false,canDevice:false,spare:0,old:false,options:{lock:15,vault:5,clip:20,sleep:true},limits:{lock:[0,5,15,30,60],vault:[1,5,15,30],clip:[10,20,60]}};window.__told=[];const FIELDS_=__FIELDS__;
window.desk={prefs:cp(D['prefs/main']||{}),load:async()=>{await W(LAT);return{data:cp(D),state:window.__STATE||'good',version:'0.1.0',platform:'linux',donate:window.__DON||'',guest:!!window.__GUEST,account:window.__GUEST?null:ACC_}},set:async(k,v)=>{if(window.__FAIL)throw Error('disk');v?D[k]=cp(v):delete D[k];sv()},forget:async()=>{},get:async(n,p)=>({ok:false,why:'offline'}),save:async(n,d)=>{window.__f={filename:n,data:d};return true},notify:async m=>{window.__told.push(m)},tray:async x=>{window.__tray=x},autostart:async()=>false,folder:async()=>{},busy:async()=>{},diag:async()=>null,plan:async()=>{},shield:async()=>{},full:async()=>{},visit:async()=>{},gate:async x=>{window.__gate=x},lock:async()=>{window.__locked=true},account:async(w,...a)=>{const f=window.__A?.[w];if(!f)return none()(w);try{return{ok:true,value:await f(...a)}}catch(e){return{ok:false,code:e.code||'error'}}},vault:async(w,...a)=>w==='state'?{ok:true,value:{account:true,open:true}}:w==='list'?{ok:true,value:[]}:w==='health'?{ok:true,value:{total:0,score:0,weak:[],leaked:[],reused:[],old:[],plain:[]}}:w==='make'?{ok:true,value:{value:'sample-Word-42',bits:60}}:{ok:false,code:'noAccount'},alerts:async(w,...a)=>{const f=window.__N?.[w];if(!f)return w==='about'?{ok:true,value:{channels:[],locked:true,log:[],waiting:0}}:w==='fields'?{ok:true,value:FIELDS_}:{ok:true,value:null};try{return{ok:true,value:await f(...a)}}catch(e){return{ok:false,code:e.code||'error'}}},notes:async(w,...a)=>{const f=window.__NT?.[w];try{return{ok:true,value:f?await f(...a):w==='sync'?{on:false}:w==='clean'?0:null}}catch(e){return{ok:false,code:e.code||'error'}}},update:async(w,...a)=>{const f=window.__U?.[w];try{return{ok:true,value:f?await f(...a):{can:true,repo:'a/b',version:'2.2.0',auto:true,last:Date.now()-6e5,ready:'',notes:'',busy:false,part:0,said:'newest',failed:false,asks:false}}}catch(e){return{ok:false,code:e.code||'error'}}},onEvent:f=>{window.__event=f},onGo:f=>{window.__go=f},onVaultLocked:()=>{}}})()'''
import subprocess
MOCK=MOCK.replace('__FIELDS__',subprocess.run(['node','-e',"const {Alerts}=require('./src/alerts');console.log(JSON.stringify(Alerts.prototype.fields()))"],capture_output=True,text=True,cwd=os.path.join(WEB,'..')).stdout.strip())
B='lists/'
SET={'ui':'en','city':'Dushanbe','setup':True,'langSet':True}
def at(h,m=0,d=28,mo=12,y=2026):return datetime.datetime(y,mo,d,h,m,tzinfo=datetime.timezone(datetime.timedelta(hours=5)))
def browser(p):return p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
def page(b,seed=None,set_=None,when=None,pre='',w=1300,h=900,**k):
    c=b.new_context(viewport={'width':w,'height':h},**k);fonts(c);q=c.new_page();q.set_default_timeout(4000);q.errs=[];q.on('pageerror',lambda e:q.errs.append(str(e)+' '+(e.stack or '')[:300]));q.on('console',lambda m:m.type=='error' and 'ERR_' not in m.text and q.errs.append('con '+m.text[:300]))
    if when:q.clock.install(time=when)
    s=dict(seed or {});
    if set_ is not False:s.setdefault(B+'settings/main',{**SET,**(set_ or {})})
    q.add_init_script(pre+'window.__SEED='+json.dumps(s)+';'+MOCK);q.goto(f'http://localhost:{PORT}/index.html')
    q.clock.run_for(1500) if when else None;q.wait_for_timeout(250 if when else 900);return q
