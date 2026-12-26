import re,json
from page import *
R=[]
def ok(n,v,x=''):R.append(bool(v));print('PASS' if v else 'FAIL',n,'' if v else str(x)[:700])
D='2026-12-28'
def T(t,**k):return dict({'t':t,'status':'todo','date':D,'subs':[],'created':1,'pri':0},**k)
run=lambda q,ms=150:(q.clock.run_for(ms),q.wait_for_timeout(50));nav=lambda q,v,x='':(q.evaluate("([v,x])=>{(0,eval)(x);go(v);paint()}",[v,x]),run(q))
L=lambda q,l:{k.split('/',2)[2]:v for k,v in q.evaluate('__D').items() if k.startswith('lists/'+l+'/')}
toast=lambda q:q.inner_text('#toast') if q.locator('#toast').is_visible() else ''
send=lambda q:(q.click('#sheet [type=submit]'),run(q))
with sync_playwright() as p:
    br=browser(p);b=br;q=page(b,when=at(10));E=q.evaluate
    for s,a,c in [('45 lunch',45,'cafe'),('обед 45,5',45.5,'cafe'),('1 250 аренда',1250,'home'),('такси 24',24,'car'),('300 дорухона',300,'health'),('99 xyz',99,'other')]:
        r=E("s=>MONEY.read(s)",s);ok('read '+s,r and r['a']==a and r['cat']==c,r)
    ok('no amount',E("MONEY.read('lunch')") is None and E("MONEY.read('0 x')") is None)
    for s,i in [('Milk 2 x 12.5',['Milk',2,12.5]),('Молоко 2 х 12,5',['Молоко',2,12.5]),('Bread 4',['Bread',1,4]),('Eggs',['Eggs',1,0]),('Coca Cola 1.5 × 11',['Coca Cola',1.5,11])]:
        r=E("s=>MONEY.readItem(s)",s);ok('item '+s,[r['t'],r['q'],r['p']]==i,r)
    N=lambda f,rep:E("b=>{let o=[],x=b;for(let i=0;i<4;i++){const d=MONEY.nextDue(x);o.push(d);x={...x,date:d}}return o}",{'first':f,'date':f,'rep':rep})
    ok('bill on the 31st',N('2026-12-31','month')==['2027-01-31','2027-02-28','2027-03-31','2027-04-30']);ok('leap year',N('2028-02-29','year')[:2]==['2029-02-28','2030-02-28']);ok('quarter',N('2026-11-30','quarter')[0]=='2027-02-28')
    # money
    nav(q,'money',"V.mt='over'");q.fill('#mIn','abc');q.press('#mIn','Enter');run(q);ok('text without a sum refused',not L(q,'money'))
    q.fill('#mIn','45 lunch');q.press('#mIn','Enter');run(q);m=list(L(q,'money').values());ok('spend saved, examples gone',len(m)==1 and m[0]['amt']==45,m);q.click('#toast button');run(q);ok('undo',not L(q,'money'))
    q.evaluate("ACT.income()");run(q);q.fill('[name=t]','Salary');q.fill('[name=amt]','6500');send(q);inc=list(L(q,'money').values());ok('income saved',inc and inc[0]['kind']=='income' and inc[0]['amt']==6500,inc);t=q.inner_text('#v-money');ok('salary in weeks, days, hours, minutes, seconds','a week' in t and 'an hour' in t and 'a second' in t,t[:600])
    nav(q,'money',"V.mt='bills'");q.evaluate('ACT.bill()');run(q);q.fill('[name=t]','Loan');q.fill('[name=amt]','abc');v0=q.input_value('[name=amt]');ok('letters cannot be typed into a sum',v0=='',v0);send(q);ok('and an empty sum is refused',not [1 for x in L(q,'money').values() if x['kind']=='bill'],toast(q))
    q.fill('[name=amt]','1 200,50');q.fill('[name=date]','2026-12-29');send(q);BL=[v for v in L(q,"money").values() if v["kind"]=="bill"];ok("bill saved",BL and BL[0]["amt"]==1200.5 and BL[0]["rep"]=="month",BL)
    nav(q,'today');ok('bill on Today','Loan' in q.inner_text('#tList'));q.click('#tList [data-act=pay]');run(q);x=L(q,'money').values();ok('paid: next month, and in spending',[v['date'] for v in x if v['kind']=='bill']==['2027-01-29'] and [v['amt'] for v in x if v['kind']=='spend']==[1200.5]);q.click('#toast button');run(q);ok('undo pay',[v['date'] for v in L(q,'money').values() if v['kind']=='bill']==['2026-12-29'])
    ok('left = income - spent - bills',re.search(r'5\D?(299[.,]50?|300)',(nav(q,'money',"V.mt='over'"),q.inner_text('#v-money'))[1]),q.inner_text('#v-money')[:500])
    nav(q,'money',"V.mt='goals'");q.evaluate("ACT.goal()");run(q);q.fill('[name=t]','Laptop');q.fill('[name=amt]','9000');q.fill('[name=date]','2027-05-28');send(q);g=[(k,v) for k,v in L(q,'money').items() if v['kind']=='goal'];ok('goal saved',len(g)==1,toast(q))
    q.click('#v-money [data-act=goalAdd]');run(q);q.fill('#sheet [inputmode=decimal]','2700');send(q);ok('money put aside','30%' in q.inner_text('#v-money'),q.inner_text('#v-money')[-400:])
    # shopping
    nav(q,'money',"V.mt='shop'");q.evaluate("ACT.shop({dataset:{}})");run(q);q.fill('[name=t]','Week');send(q)
    for s in ('Milk 2 x 12.5','Bread 4','Salt'):q.fill('#sIn',s);q.press('#sIn','Enter');run(q)
    it=lambda:list(L(q,'shops').values())[0]['items'];ok('three items',len(it())==3,L(q,'shops'));q.evaluate("document.querySelector('#v-money [data-act=sTick]').click()");run(q);q.click('[data-act=sBuy]');run(q);ok('bought only what is ticked',25 in [v['amt'] for v in L(q,'money').values() if v['kind']=='spend'],toast(q));q.fill('#sIn','milk');q.press('#sIn','Enter');run(q);ok('price remembered',it()[-1]['p']==12.5,it())
    ok('money: no errors',not q.errs,q.errs[:2])
    # guard over every field of every form
    bad='Ab\u200b\u202e\u2800\u0007c<script>alert(1)</script>\'"`${7*7}{{7*7}}'+'x'*30000
    for name,call in [('task','S.task(all("tasks")[0]?.id)'),('person','S.person()'),('bill','ACT.bill?.({dataset:{}})'),('goal','ACT.goal()'),('income','ACT.income()'),('shop','ACT.shop({dataset:{}})'),('settings','ACT.settings()'),('habits','ACT.habits()'),('profile','ACT.fprof({dataset:{}})'),('deck','ACT.deck()'),('feed','ACT.feedAdd()'),('budget','S.budget?.()')]:
        q.evaluate("c=>{try{shut()}catch{};(0,eval)(c)}",call);run(q)
        r=q.evaluate("""b=>{const o=[];for(const e of document.querySelectorAll('#sheet input,#sheet textarea')){if(['file','checkbox','radio','range','date','time','hidden','color'].includes(e.type)||e.dataset.raw!=null)continue;e.value=b;e.dispatchEvent(new Event('input',{bubbles:true}));const v=e.value;if(/[\\u200b\\u202e\\u2800\\u0007]/.test(v)||v.length>20000||(/decimal|numeric/.test(e.inputMode)&&/[a-z<]/i.test(v)))o.push(e.name+' '+v.slice(0,40))}return[document.querySelectorAll('#sheet input,#sheet textarea').length,o]}""",bad)
        ok(f'form {name}: {r[0]} fields refuse hidden, foreign and endless text',not r[1] and r[0],r);q.evaluate("shut()");run(q)
    ok('forms: no errors, no script ran',not q.errs and not q.evaluate('window.__pwn'),q.errs[:2]);q.context.close()
    # focus
    q=page(b,{B+'tasks/a':T('Write report')},{'prayer':False,'city':'Dushanbe'},at(9));nav(q,'focus',"V.ft='timer'")
    q.click('#v-focus [data-act=fprof]');run(q);q.fill('[name=name]','Sprint');q.fill('[name=work]','20');q.fill('[name=short]','4');q.fill('[name=long]','12');q.fill('[name=rounds]','2') if q.locator('input[name=rounds]').count() else q.select_option('[name=rounds]','2');send(q);s=L(q,'settings')['main'];ok('own profile saved and chosen',s.get('fprofs') and s['fprofs'][0]['work']==20 and s['fprof']==s['fprofs'][0]['id'],s)
    big=lambda:q.inner_text('#fBig');ok('clock shows it',big()=='20:00',big());q.select_option('#fTask',label='Write report');q.fill('#fWantI','Draft of part one');q.press('#fWantI','Tab');q.click('#v-focus [data-act=fgo]');run(q,60000);ok('runs',big() in('19:00','19:01','18:59'),big())
    q.reload();q.clock.run_for(1500);q.wait_for_timeout(200);nav(q,'focus');ok('still runs after a restart of the page',big() in('18:55','18:56','18:57','18:58','18:59','19:00'),big());q.fill('#fMindI','Buy a cable');q.press('#fMindI','Enter');run(q);ok('stray thought saved as a task',any(v['t']=='Buy a cable' for v in L(q,'tasks').values()))
    run(q,20*60000);f=L(q,'days')[D]['focus'];ok('whole block logged with its aim',f[0]['m']==20 and f[0].get('want')=='Draft of part one',f);q.click('#v-focus [data-act=frate][data-id="3"]');run(q);ok('rating saved',L(q,'days')[D]['focus'][0].get('q')==3);ok('time goes to the task',[v for v in L(q,'tasks').values() if v['t']=='Write report'][0]['spent']==20)
    q.click('#v-focus [data-act=fbreak]');run(q,241000);ok('break ends, next block',q.evaluate('fRound')==2 and q.evaluate('foc') is None,(q.evaluate('fRound'),q.evaluate('foc')));q.click('#v-focus [data-act=fgo]');run(q,1204000);ok('long break after the last block','12' in q.inner_text('#fStage .fbtns'),q.inner_text('#fStage .fbtns'))
    q.click('#v-focus [data-act=fskip]');run(q);q.click('#v-focus [data-act=fpick][data-id=flow]');run(q);q.click('#v-focus [data-act=fgo]');run(q,600000);q.clock.set_system_time(at(15));run(q,2000);ok('open block does not count sleep',q.evaluate('fPassed()')<700,q.evaluate('fPassed()'));q.click('#v-focus [data-act=fstop]');run(q);ok('open block logged',L(q,'days')[D]['focus'][-1]['m']==10,L(q,'days')[D]['focus'][-1]);ok('focus: no errors',not q.errs,q.errs[:2]);q.context.close()
    q=page(b,{B+'tasks/a':T('W')},None,at(12,10));nav(q,'focus');q.click('#v-focus [data-act=fpick][data-id=deep]');run(q);q.click('#v-focus [data-act=fgo]');run(q);ok('stops 5 minutes before the prayer',q.evaluate('foc.len') in(24*60,25*60),q.evaluate('foc'));q.context.close()
    # cards
    q=page(b,{B+'tasks/a':T('W')},None,at(9));nav(q,'focus',"V.ft='cards'");q.click('#v-focus [data-act=deck]');run(q);q.fill('[name=t]','Tajik');send(q)
    did=list(L(q,'decks'))[0];q.evaluate("d=>{const e=document.createElement('b');e.dataset.id=d;STUDY.act.cOpen(e)}",did);run(q)
    for a,c in [('китоб','book'),('об','water'),('The capital is {{Dushanbe}}','')]:q.fill('#cF',a);q.fill('#cB',c);q.click('#cAdd [type=submit]');run(q)
    ok('three cards',len(L(q,'cards'))==3);q.fill('#cF','no back');q.click('#cAdd [type=submit]');run(q);ok('half a card refused',len(L(q,'cards'))==3)
    q.evaluate("d=>{const e=document.createElement('b');e.dataset.id=d;STUDY.act.cStudy(e)}",did);run(q);t=q.inner_text('#fBody');ok('answer is hidden first','book' not in t and 'water' not in t);q.keyboard.press('Space');run(q);ok('space shows it',q.locator('.g3').count()==1);q.keyboard.press('3');run(q);c=[v for v in L(q,'cards').values() if v['s']];ok('graded, due later',len(c)==1 and c[0]['s']['due']>at(9).timestamp()*1000,c)
    q.click('[data-act=cUndo]');run(q);ok('undo puts the card and the count back',not [v for v in L(q,'cards').values() if v['s']] and q.evaluate("onDevice('cards')") in('',None),q.evaluate("onDevice('cards')"));q.keyboard.press('Space')
    n=0
    while q.locator('.g3').count() or q.locator('[data-act=cShow]').count():
        if q.locator('[data-act=cShow]').count():q.keyboard.press('Space');run(q)
        q.keyboard.press('4');run(q);n+=1
        if n>9:break
    ok('session ends',n==3,n);d1=[v['s']['due'] for v in L(q,'cards').values()];q.clock.set_system_time(max(d1)+1000 if 0 else at(9,0,31).replace(month=12));run(q,500)
    r=q.evaluate("STUDY.readCards('a;b\\nc;d\\n\"x;y\"')");ok('list from a file',len(r)>=2 and r[0]=={'f':'a','b':'b'},r)
    ms=q.evaluate("()=>{const l=[];for(let i=0;i<5000;i++)l.push({f:'q'+i,b:'a'+i});const t=performance.now();STUDY.addCards(V.deck,l);paint();return performance.now()-t}");ok('5000 cards added at once',ms<3000,ms);run(q,500);ok('cards: no errors',not q.errs,q.errs[:2]);q.context.close()
    # speed with a big life
    big_={B+f'tasks/t{i}':T(f'Task {i}',date='2026-%02d-%02d'%(1+i%12,1+i%28),status='done' if i%3 else 'todo',doneAt=1760000000000+i*1e6) for i in range(5000)};big_.update({B+f'money/m{i}':{'kind':'spend','t':'x%d'%i,'amt':10+i%90,'cur':'TJS','date':'2026-%02d-%02d'%(1+i%12,1+i%28),'cat':'cafe','created':i} for i in range(10000)})
    q=page(b,big_,None,at(10));r={v:q.evaluate("v=>{const t=performance.now();go(v);paint();document.body.offsetHeight;return Math.round(performance.now()-t)}",v) for v in ['today','tasks','focus','money','prayer','review']};ok('5000 tasks and 10000 entries: every tab opens in under 0.4 s',max(r.values())<400,r);print('   ms',r)
print(sum(R),'of',len(R))
import sys;sys.exit(sum(R)!=len(R))
