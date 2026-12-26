import json,sys,datetime
from page import *
R=[]
def ok(n,v,x=''):R.append(bool(v));print('PASS' if v else 'FAIL',n,'' if v else str(x)[:400])
D='2026-12-28';Y='2026-12-27'
def T(t,**k):return dict({'t':t,'status':'todo','date':D,'subs':[],'created':1,'pri':0},**k)
def at(h,m=0,d=28):return datetime.datetime(2026,12,d,h,m,tzinfo=datetime.timezone(datetime.timedelta(hours=5)))
PR=[365,760,921,1039,1129]
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
    def pg(seed,when=at(10),pre='',w=1300,h=900,**k):
        c=b.new_context(viewport={'width':w,'height':h},**k);fonts(c);q=c.new_page();q.set_default_timeout(4000);q.errs=[];q.on('pageerror',lambda e:q.errs.append(str(e)));q.clock.install(time=when);q.add_init_script(pre+'window.__SEED='+json.dumps({**seed,B+'settings/main':{**SET,**seed.get(B+'settings/main',{})}})+';'+MOCK);q.goto(f'http://localhost:{PORT}/index.html');q.clock.run_for(1500);q.wait_for_timeout(150);return q
    db=lambda q:q.evaluate('__D');tk=lambda q,t:[v for v in db(q).values() if v.get('t')==t][0]
    run=lambda q,ms:(q.clock.run_for(ms),q.wait_for_timeout(60))
    def clash(q):
        L=[(v['slot'],v['slot']+(v.get('est') or 30),v['t']) for k,v in db(q).items() if 'tasks/' in k and v['status']=='todo' and v.get('slotDate')==D and v.get('slot') is not None and v.get('time') is None]
        L+=[(v['time'],v['time']+(v.get('est') or 30),v['t']) for k,v in db(q).items() if 'tasks/' in k and v.get('time') is not None and v['status']=='todo']
        L+=[(x,x+20,'prayer') for x in PR];L.sort();return [(a,c) for a,c in zip(L,L[1:]) if a[1]>c[0]]
    S={B+'tasks/a':T('A',est=90,pri=3,created=1),B+'tasks/b':T('B',est=120,pri=1,created=2),B+'tasks/c':T('C',est=60,created=3),B+'tasks/m':T('Meet',time=660,est=30),B+'tasks/w':T('W',status='waiting'),B+'tasks/late':T('Late one',date='2026-12-20',est=30)}
    q=pg(S);x={t:tk(q,t) for t in ['A','B','C','Late one']}
    ok('auto: all four placed',all(v.get('slotDate')==D for v in x.values()),x);ok('auto: nothing overlaps a prayer, a meeting or another',not clash(q),clash(q));ok('auto: priority 1 first',x['B']['slot']==780 and x['A']['slot']>780,{k:v['slot'] for k,v in x.items()})
    ok('auto: waiting task left alone',tk(q,'W').get('slot') is None);ok('auto: late task keeps its date',tk(q,'Late one')['date']=='2026-12-20')
    q.evaluate("window.__n=0;const o=JSON.stringify;0");q.evaluate("(()=>{window.__n0=JSON.stringify({...__D,'prefs/main':0})})()");run(q,240000);ok('auto: no rewriting while nothing changes',q.evaluate("window.__n0===JSON.stringify({...__D,'prefs/main':0})"))
    bs=x['B']['slot'];q.clock.set_system_time(at(15,45));run(q,65000);y=tk(q,'B');ok('auto: missed blocks move forward',y['slot'] is None or y['slot']>=945,y);ok('auto: still no overlap',not clash(q),clash(q))
    ok('says there is no room',('No room before 18:00' in q.inner_text('#tList')),q.inner_text('#tList')[:300]);ok('no errors',not q.errs,q.errs)
    q=pg({B+'tasks/a':T('A',est=60)});s=tk(q,'A')['slot'];q.fill('#capIn','Board call %02d:%02d 30m'%(s//60,s%60));q.press('#capIn','Enter');run(q,500);ok('auto: a new meeting pushes the block away',tk(q,'A')['slot']!=s and not clash(q),(s,tk(q,'A')))
    q=pg({B+'tasks/a':T('A',est=60,slot=770,slotDate=D,pin=D)});ok('auto: a block the person dragged stays over prayer time',tk(q,'A')['slot']==770)
    q=pg({B+'tasks/a':T('A',est=60),B+'settings/main':{'auto':False}});ok('auto off: nothing planned',tk(q,'A').get('slot') is None);ok('button then says Plan my day',q.inner_text('#planB')=='Plan my day');q.click('#planB');run(q,300);ok('and works by hand',tk(q,'A').get('slot') is not None)
    q=pg({B+'tasks/a':T('A',est=60)},at(23,58));ok('after work: nothing forced',tk(q,'A').get('slot') is None);q.clock.set_system_time(at(9,0,29));run(q,65000);z=tk(q,'A');ok('new day: unfinished task planned again without a click',z.get('slotDate')=='2026-12-29' and z['slot']>=540,z)
    sp={B+'tasks/d%d'%i:T('D%d'%i,status='done',proj='audit',spent=m,doneAt=1798000000000+i) for i,m in enumerate([42,48,200])};q=pg({**sp,B+'tasks/a':T('New audit',proj='audit')});ok('learns the usual time from the timer','usually 50m' in q.inner_text('#tList'),q.inner_text('#tList'))
    q=pg({B+'tasks/a':T('Vendor answer')});q.click('.tb[data-act=task]');q.select_option('[name=status]','waiting');q.click('#sheet [type=submit]');run(q,300);ok('waiting since is saved',tk(q,'Vendor answer').get('since'));q.clock.set_system_time(at(10,0,31));run(q,65000);ok('comes back after 3 days','Ask again' in q.inner_text('#tList') and 'waiting 3 days' in q.inner_text('#tList'),q.inner_text('#tList'))
    q=pg({B+'people/p':{'name':'Ali Rahimov','city':'Dushanbe','every':'','log':[],'bday':'12-28'},B+'people/r':{'name':'Far','city':'Dushanbe','every':'','log':[],'bday':'01-02'}});ok('birthday comes up today','birthday today' in q.inner_text('#tPeople') and 'Far' not in q.inner_text('#tPeople'));q.click('#tPeople [data-act=draft]');q.wait_for_timeout(60);ok('birthday message ready','Happy birthday, Ali' in q.input_value('#msg'));q.select_option('[name=lang]','Tajik');q.wait_for_timeout(60);ok('in Tajik','зодрӯзатон' in q.input_value('#msg'));q.keyboard.press('Escape');q.click('#toast button') if 0 else None
    q.evaluate("document.querySelector('#nav [data-go=people]').click()");run(q,100);ok('next week birthday shown','Birthday in 5 days' in q.inner_text('#pBody'),q.inner_text('#pBody'));q.click('.who[data-id=r]');q.fill('[name=bday]','31.02');q.click('#sheet [type=submit]');q.wait_for_timeout(60);ok('impossible birthday refused','24.12' in q.inner_text('#toast'));q.fill('[name=bday]','29.2');q.click('#sheet [type=submit]');run(q,100);ok('29 Feb saved',db(q)[B+'people/r']['bday']=='02-29')
    q=pg({},at(10));q.evaluate("document.querySelector('#nav [data-go=prayer]').click()");q.click('#v-prayer [aria-label="Next month"]');run(q,100);ok('January calculated and says so','Calculated from official dates' in q.inner_text('#v-prayer'))
    rows={'2027-01-%02d'%i:[361,460,760,922,1022,1043,1083,1133] for i in range(1,32)};q.evaluate("r=>STORE.addPrayer(r)",rows);run(q,300);ok('official month from the store shows at once, page left open','Official table' in q.inner_text('#v-prayer') and '06:01' in q.inner_text('#yBody'),q.inner_text('#v-prayer'))
    bad={'2027-02-01':[1,2],'2027-02-02':'x','2027-02-03':[400,300,760,900,1000,1040,1080,1130]};q.evaluate("r=>STORE.addPrayer(r)",bad);run(q,300);q.click('#v-prayer [aria-label="Next month"]');run(q,100);ok('damaged official rows are ignored','Calculated' in q.inner_text('#v-prayer') and not q.errs,q.errs)
    # theme
    M=lambda q:q.evaluate("document.documentElement.dataset.mode+getComputedStyle(document.body).backgroundColor")
    q=pg(S,color_scheme='dark');ok('dark follows the device',M(q)=='darkrgb(16, 20, 31)',M(q));q.evaluate("document.documentElement.dataset.theme='light'");q.wait_for_timeout(50);ok('app theme wins over device',M(q).startswith('light'));q.emulate_media(color_scheme='light');q.evaluate("delete document.documentElement.dataset.theme");q.wait_for_timeout(50);ok('switches live',M(q).startswith('light'))
    q.click('[data-act=settings]');q.select_option('[name=look]','dark');q.click('#sheet [type=submit]');q.wait_for_timeout(60);ok('chosen dark holds',M(q).startswith('dark'));q.evaluate("document.documentElement.dataset.theme='light'");q.wait_for_timeout(50);ok('and beats the app theme',M(q).startswith('dark'));q.reload();q.clock.run_for(800);ok('after reload too',M(q).startswith('dark'))
print(sum(R),"of",len(R))
import sys;sys.exit(sum(R)!=len(R))
