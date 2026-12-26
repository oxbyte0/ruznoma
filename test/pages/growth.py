"""Prayer log, progress and goals, learning by heart, similar verses, backups in the account."""
import sys,json
from page import *
R=[]
def ok(n,v,x=''):R.append(bool(v));print('PASS' if v else 'FAIL',n,'' if v else str(x)[:600],flush=True)
def run(q,ms=300):q.clock.run_for(ms);q.wait_for_timeout(60)
D='2026-12-28';day=lambda n:(datetime.date(2026,12,28)+datetime.timedelta(days=n)).isoformat()
L=lambda q,l:{k.split('/',2)[2]:v for k,v in q.evaluate('__D').items() if k.startswith('lists/'+l+'/')}
PIC='--pictures' in sys.argv
def shot(q,n):
    if PIC:q.screenshot(path=f'/tmp/g_{n}.png',full_page=True)
with sync_playwright() as p:
    b=browser(p)
    # ---- the prayer log
    old={B+'days/'+day(-i):{'prayed':[True]*5} for i in range(1,20)}
    q=page(b,old,when=at(13,5));q.evaluate("go('prayer')");run(q)
    ok('old ticks open and say that the time is not known','not known' in q.get_attribute(f'.hd[data-id="0"][data-d="{day(-3)}"]','title') and 'ten marks' in q.inner_text('#yMore'))
    ok('old ticks never count as in time',q.evaluate("PROGRESS.get().rows.five.n+PROGRESS.get().rows.pr[0].best")==0)
    q.click('#plist2 [data-id="1"]');run(q);d=L(q,'days')[D];ok('a mark made while the prayer lasts is in time',d['prayed'][1] and d['plog'][1]['s']=='t',d)
    q.click('#plist2 [data-id="0"]');run(q);d=L(q,'days')[D];ok('a later mark has no invented time and offers to set it',d['plog'][0]['s']=='u' and 'time is not known' in q.inner_text('#toast'),d)
    q.click('#toast button');run(q);q.check('#sheet [value=l]');q.click('#sheet [type=submit]');run(q);ok('late can be chosen',L(q,'days')[D]['plog'][0]['s']=='l')
    q.click(f'.hd[data-id="2"][data-d="{day(-1)}"]');run(q);ok('a marked day in the past opens the choice and is not wiped by a click',q.locator('#sheet [name=s]').count()==6 and L(q,'days')[day(-1)]['prayed'][2]);shot(q,'log')
    q.check('#sheet [value=x]');q.check('#sheet [name=q]');q.click('#sheet [type=submit]');run(q);d=L(q,'days')[day(-1)];ok('not prayed, and one more to make up only because it was asked',d['prayed'][2] is False and d['plog'][2]['s']=='x' and L(q,'settings')['main']['qaza']==[0,0,1,0,0],L(q,'settings')['main'].get('qaza'))
    q.click('[data-act=qaza][data-id="2"][data-d="-1"]');run(q);ok('a prayer made up is counted for the day',L(q,'days')[D].get('made')==1);ok('no errors',not q.errs,q.errs[:3]);q.context.close()
    # ---- progress
    tm=lambda n,h=10:int(datetime.datetime(2026,12,28,h,tzinfo=datetime.timezone(datetime.timedelta(hours=5))).timestamp()*1000)+n*86400000
    s={B+f'days/{day(-i)}':{'prayed':[True]*5,'plog':[{'s':'t','at':1}]*5,'habits':['h'] if i not in (3,) else [],'read':True,'focus':[{'m':30,'at':tm(-i)}]} for i in range(1,13)};s[B+'days/'+day(-4)]['plog']=[{'s':'x','at':1}]+[{'s':'t','at':1}]*4;s[B+'habits/h']={'t':'Walk','o':0}
    for i in range(10):s[B+f'tasks/s{i}']={'t':'small','status':'done','pri':3,'date':day(-2),'doneAt':tm(-2),'est':90}
    s[B+'tasks/big']={'t':'big','status':'done','pri':1,'date':day(-3),'doneAt':tm(-3),'est':10}
    q=page(b,s,{'stones':{}},when=at(11));P=lambda e:q.evaluate('PROGRESS.get().'+e)
    ok('ten small tasks are worth less than one important',10*q.evaluate("PCALC.taskPts({pri:3,est:90})")<q.evaluate("PCALC.taskPts({pri:1,est:10})") and 10*q.evaluate("PCALC.taskPts({pri:0,est:90})")<q.evaluate("PCALC.taskPts({pri:1,est:10})"))
    ok('a missed Fajr ends only its own count',P('rows.pr[0].n')==3 and P('rows.pr[1].n')==12 and P('rows.five.n')==3,[P('rows.pr[0].n'),P('rows.pr[1].n')])
    ok('a habit goes on over one missed day with a saved rest day',P('hab.h.n')==11 and P('hab.h.used.length')==1,P('hab.h'))
    ok('prayers have no rest days and no points',P('rows.pr[0].saved')==0 and q.evaluate("(()=>{const a=PROGRESS.get().sum;STORE.put('days','2026-12-27',{...STORE.get('days','2026-12-27'),prayed:[],plog:[]});return a===PROGRESS.get().sum})()"))
    q.reload();run(q,2500);st=L(q,'settings')['main']['stones'];ok('milestones are written down with their day','full1' in st and 'hab7' in st,st);run(q,3000)
    q.evaluate("ACT.progGo()");run(q);t=q.inner_text('#rProg');ok('progress page',all(x in t for x in ['Level','Days in a row','Milestones','Garden','The last year','rest day']),t[:300]);shot(q,'progress')
    ok('no scolding words',not any(w in t.lower() for w in ['lost','fail','broken','don\'t break']),t);ok('the garden has a plant for each block of the month',q.locator('.garden g .st').count()>=12)
    q.evaluate("go('today')");run(q);ok('goal of the day on Today','Goal for today' in q.inner_text('#cGoal') or 'GOAL' in q.inner_text('#cGoal').upper());shot(q,'today')
    q.evaluate("ACT.settings()");run(q);q.uncheck('[name=prog]');q.click('#sheet [type=submit]');run(q);ok('it can be switched off',not q.is_visible('#cGoal') and L(q,'settings')['main']['prog'] is False);q.evaluate("ACT.progGo()");run(q);ok('and the page says where to switch it on','Settings' in q.inner_text('#rProg'));ok('no errors in progress',not q.errs,q.errs[:3]);q.context.close()
    # ---- learning by heart
    q=page(b,{},when=at(9));q.evaluate("V.pt='hifz';go('prayer')");q.wait_for_selector('[data-act=hzPlan]');run(q);shot(q,'hifz0');q.click('[data-act=hzPlan]');run(q)
    ok('the form says when it ends','last verse is learned about' in q.inner_text('#hzFc'),q.inner_text('#hzFc'));q.select_option('[name=what]','all');run(q,100);ok('the whole Quran can be planned','6236 verses' in q.inner_text('#hzFc'),q.inner_text('#hzFc'));shot(q,'hifzform');q.click('#sheet [type=submit]');run(q);ok('and the plan is saved',len(L(q,'settings')['main']['hifz']['list'])==114)
    q.click('[data-act=hzPlan]');run(q);q.select_option('[name=what]','one');q.select_option('[name=from]','114');q.click('#sheet [type=submit]');run(q);ok('one surah can be chosen instead',L(q,'settings')['main']['hifz']['list']==[114]);q.click('[data-act=hzGo]');run(q);shot(q,'hifz1')
    for i in range(5):q.click('[data-act=hzRead]');run(q,1500)
    ok('then with half of the words',q.locator('.hzs .gapw').count()>0);q.click('[data-act=hzSaid]');run(q);ok('then from memory','aloud' in q.inner_text('.hzs') and q.locator('.hzs .ar.big').count()==0)
    q.click('[data-act=hzHint]');run(q);ok('a hint shows one word',len(q.inner_text('.hzs .ar.big').split())==2);q.click('[data-act=hzShow]');run(q);ok('after a hint the two best answers are closed',q.locator('.hzs .grades button:disabled').count()==2);shot(q,'hifz2');q.keyboard.press('2');run(q)
    v=L(q,'hifz')['114']['v'];ok('the verse is remembered',v['1']['reps']==1,v);q.click('[data-act=hzUndo]');run(q);ok('and can be taken back','114' not in L(q,'hifz') or not L(q,'hifz')['114']['v'],L(q,'hifz'))
    for i in range(40):
        if not q.locator('.hzs').count():break
        if q.locator('[data-act=hzSkip]').count():q.click('[data-act=hzSkip]');run(q,4000)
        q.keyboard.press(' ');run(q,4000);q.keyboard.press('3');run(q,60000)
    v=L(q,'hifz')['114']['v'];ok('the surah is learned in one go and the session ends',len(v)==6 and not q.locator('.hzs').count(),[len(v),q.inner_text('#faith')[:200]]);ok('time of the day is kept',L(q,'days')[D]['hz']['n']>=6 and L(q,'days')[D]['read'],L(q,'days')[D]);shot(q,'hifz3')
    q.clock.fast_forward(864000000);run(q,1500);q.evaluate("V.pt='hifz';go('prayer')");run(q);ok('after ten days away it waits for a repeat, nothing is lost',q.locator('[data-act=hzGo]').count()==1 and '6' in q.inner_text('#faith'));ok('no errors in learning',not q.errs,q.errs[:3]);q.context.close()
    # ---- a plan of many surahs
    q=page(b,{},{'hifz':{'list':list(range(114,77,-1)),'mins':20,'from':D,'sp':None}},at(9));q.evaluate("V.pt='hifz';go('prayer')");q.wait_for_selector('[data-act=hzGo]');run(q);q.wait_for_selector('[data-act=simGo]');shot(q,'hifz4')
    q.click('[data-act=hzKnow][data-id="112"]');run(q);ok('a known surah goes into the repeats',len(L(q,'hifz')['112']['v'])==4);q.click('#toast button');run(q);ok('undo',not L(q,'hifz').get('112',{}).get('v'))
    q.click('[data-act=simGo]');run(q);seen=set()
    for i in range(12):
        n=q.locator('.opts button').count();k=q.evaluate("document.querySelector('.hzs .mut b')?.textContent||'where'");seen.add(k=='where');q.click('.opts button >> nth=0');run(q);ok(f'question {i+1}: 2 to 4 answers, one right, both verses shown',2<=n<=4 and q.locator('.opts .right').count()==1 and q.locator('.cmp .ar').count()==2) if i<3 else None
        if i==0:shot(q,'sim')
        q.click('[data-act=simNext]');run(q)
    ok('no errors in practice',not q.errs,q.errs[:3])
    r=q.evaluate("""async()=>{const near=await fetch('data/similar.json').then(x=>x.json());let n=0,bad=[];const flat=x=>CLOSEST.words(x).join(' ');for(const k in near){const g=HIFZ.question(k);if(!g)continue;n++;const right=g.options.filter(o=>o[1]),[s,a]=k.split(':'),t=FAITH.Q[s-1][a-1];if(right.length!==1||new Set(g.options.map(o=>g.type==='next'?flat(o[0]):o[0])).size!==g.options.length)bad.push(k);if(g.type==='next'&&!flat(t).startsWith(flat(g.shown)+' '+flat(right[0][0])))bad.push(k+'!')}return [n,bad.slice(0,5),bad.length]}""");ok('in the whole Quran each question has exactly one right answer, taken from the text',r[0]>1500 and r[2]==0,r);print('   questions',r[0]);q.context.close()
    # ---- a backup that fails
    q=page(b,{},when=at(9));q.evaluate("window.__A={backup:()=>({dir:'/x/usb',name:'usb',last:Date.now()-5e8,bad:'noFolder',since:Date.now()-3e8})}")
    q.evaluate("go('account')");run(q,600);ok('a backup that fails is said in plain words','Is the drive connected' in q.inner_text('#acBody') and 'last backup is old' in q.inner_text('#acBody'),q.inner_text('#acBody')[-500:]);shot(q,'account');ok('no errors at the end',not q.errs,q.errs[:3]);q.context.close()
    # ---- a guest
    q=page(b,when=at(10),pre='window.__GUEST=1;',set_=False);q.evaluate("ACT.progGo()");run(q);ok('a guest sees progress from the samples','Level' in q.inner_text('#rProg') and q.locator('.garden g .st').count()>3);shot(q,'guestprog');q.evaluate("V.pt='hifz';go('prayer')");q.wait_for_selector('[data-act=hzPlan]');run(q);q.click('[data-act=hzPlan]');run(q);ok('and cannot make a plan','account' in q.inner_text('#toast').lower() and not q.is_visible('#sheet'));ok('guest: no errors',not q.errs,q.errs[:3])
    # ---- tasks that wait for others
    T=lambda t,**k:dict({'t':t,'status':'todo','date':D,'subs':[],'created':1,'pri':0,'est':30},**k)
    s={B+f'tasks/c{i}':T(f'Step {i}',after=f'c{i-1}' if i else '',pri=3-min(2,i)) for i in range(5)};q=page(b,s,when=at(9,30));o="['c0','c1','c2','c3','c4'].map(i=>byId('tasks',i))"
    ok('a chain of five is planned in its order, against the priorities',q.evaluate(f"(()=>{{auto();const l={o};return l.every((t,i)=>t.slot!=null&&(!i||t.slot>=l[i-1].slot+30))}})()"),q.evaluate(f"{o}.map(t=>t.slot)"))
    r=q.evaluate("(()=>{let bad=0,x=5;const rnd=n=>(x=(x*1103515245+12345)%2147483648)%n;for(let k=0;k<1000;k++){const id='c'+rnd(5),t=byId('tasks',id);save('tasks',{...t,slot:540+rnd(100)*5,slotDate:now().iso,est:[15,30,60][rnd(3)]});auto();const l="+o+";for(let i=1;i<5;i++)if(l[i].slot!=null&&(l[i-1].slot==null||l[i].slot<l[i-1].slot+need(l[i-1])))bad++;}return bad})()");ok('the order survives 1000 random moves',r==0,r)
    q.evaluate("S.task('c1')");run(q);v=q.eval_on_selector_all('#sheet [name=after] option','l=>l.map(x=>x.value)');ok('a circle cannot be chosen',set(v)=={'','c0'},v);q.evaluate('shut()')
    q.evaluate("S.task('c1')");run(q);q.fill('#sheet [name=date]',day(2));q.click('#sheet [type=submit]');run(q);ok('those that wait move with it, the first one stays',[L(q,'tasks')[f'c{i}']['date'] for i in range(5)]==[D]+[day(2)]*4 and 'moved too' in q.inner_text('#toast'));q.click('#toast button');run(q);ok('one undo brings all back',all(L(q,'tasks')[f'c{i}']['date']==D for i in range(5)))
    q.evaluate("go('tasks')");run(q);ok('the list says what a task waits for','after: Step 0' in q.inner_text('#tBody'));q.evaluate("setStatus('c0','done')");run(q);ok('and when it is free','Now free: Step 1' in q.inner_text('#toast') and 'after: Step 0' not in q.inner_text('#tBody'))
    q.evaluate("save('tasks',{...byId('tasks','c1'),after:'c4'});auto();paint();S.task('c2')");run(q);ok('a circle in damaged data stops nothing',not q.errs and q.is_visible('#sheet'),q.errs[:2]);q.context.close()
    # ---- nothing is for sale
    import re
    for g in ['en','ru','tg']:
        q=page(b,{},{'ui':g},when=at(10));t=''
        for v in ['today','prayer','review','account']:q.evaluate(f"go('{v}')");run(q);t+=q.inner_text('body')
        q.evaluate("V.pt='hifz';go('prayer')");q.wait_for_selector('[data-act=hzPlan]');t+=q.inner_text('body');q.evaluate('ACT.settings()');run(q);t+=q.inner_text('#sheet');ok('no word of Pro, a licence or a payment: '+g,not re.search(r'\bPro\b|licen|лиценз|литсенз|подписк|обуна',t));q.context.close()
print(sum(R),'of',len(R));sys.exit(sum(R)!=len(R))
