import re,json,tempfile
from page import *
R=[]
def ok(n,v,x=''):R.append(bool(v));print('SAFE' if v else 'WEAK',n,'' if v else str(x)[:900])
D='2026-12-28';X='"><img src=x onerror=window.__pwn=1><svg onload=window.__pwn=1>\'`${1}'
def T(t,**k):return dict({'t':t,'status':'todo','date':D,'subs':[],'created':1,'pri':0},**k)
run=lambda q,ms=100:(q.clock.run_for(ms),q.wait_for_timeout(40))
def walk(q):
    for v,x in V:q.evaluate("([v,x])=>{V.sura=0;(0,eval)(x);go(v);paint()}",[v,x]);run(q)
    for a in ['settings','habits','palette','report','goal','income','deck','fgoal']:
        q.evaluate("a=>ACT[a]({dataset:{}})",a);run(q)
        if a=='palette':q.fill('#pq','im');run(q)
        q.evaluate('shut()');run(q,30)
    for a,l in [('task','tasks'),('person','people'),('bill','money'),('goal','money'),('shop','shops'),('deck','decks'),('card','cards'),('fprof','')]:
        for i in (q.evaluate("l=>l?all(l).slice(0,3).map(x=>x.id):(cfg().fprofs||[]).map(x=>x.id)",l)):
            q.evaluate("([a,i])=>{const e=document.createElement('b');e.dataset.id=i;ACT[a]?.(e)}",[a,i]);run(q,40);q.evaluate('shut()');run(q,20)
    q.evaluate("all('decks').slice(0,2).forEach(d=>{V.ft='cards';go('focus');const e=document.createElement('b');e.dataset.id=d.id;STUDY.act.cOpen(e);STUDY.act.cStudy(e);STUDY.act.cShow(e)})");run(q)
with sync_playwright() as p:
    b=browser(p)
    H={B+'tasks/x1':{**T(X),'proj':X,'notes':X,'person':X,'subs':[{'t':X,'d':0}],'pri':X,'status':X,'est':X,'rel':{'p':X,'side':X},'rep':X},B+'tasks/x2':T(X,status='waiting',since=1,proj=X),B+'tasks/x3':T(X,status='done',doneAt=1798440000000,proj=X),B+'tasks/x4':T('p',proj='__proto__'),B+'tasks/x5':T('p',proj='constructor'),
      B+'people/x':{'name':X,'role':X,'city':X,'circle':X,'every':7,'topic':X,'notes':X,'link':'javascript:window.__pwn=1','bday':X,'log':[{'d':'2026-12-01','x':X},{'d':X,'x':X}]},B+'people/y':{'name':'Y','city':'constructor','every':7,'log':[],'link':'https://x"onmouseover="window.__pwn=1'},B+'habits/h':{'t':X,'o':X},B+'days/'+D:{'prayed':X,'focus':[{'m':5,'task':X,'prof':X,'want':X,'at':X,'q':X},{'m':9,'task':'','prof':'constructor','at':1798440000000,'q':2}],'note':X,'habits':[X]},
      **{B+'money/m%d'%i:{'kind':k,'t':X,'amt':a,'cur':X,'date':'2026-12-28','cat':X,'notes':X,'parts':[{'d':'2026-12-01','a':1},X]} for i,(k,a) in enumerate([('bill',5),('spend',7),('debt',9),('income',1e300),('goal',99),(X,X)])},B+'shops/s':{'t':X,'items':[{'t':X,'q':X,'p':X},{'t':X,'q':2,'p':1}],'cur':X},
      B+'decks/d1':{'t':X,'keep':X,'perDay':X},B+'cards/c1':{'deck':'d1','f':X+'{{'+X+'}}','b':X,'s':{'due':X}},B+'cards/c2':{'deck':'d1','f':X,'b':X,'s':{'due':1,'stability':X,'state':X}},'feeds/news':{'at':X,'items':[{'t':X,'u':'javascript:window.__pwn=1','s':X,'d':X}]},'feeds/posts':{'at':1,'items':[{'x':X,'by':X,'v':X}]},
      'prayer/2026-12':{'rows':{X:[X],D:[X]*8}},'rates/latest':{'date':'2027-01-01','tjs':{'USD':X,'<b>':1}},'prefs/main':{'tools':json.dumps({'hist':[[X,X]],'cm':X,'len':'x','uk':'__proto__','ca':'constructor','ma':'__proto__','sw':{'on':1,'acc':'x','laps':['<b>']},'cd':[1]}),'focus':json.dumps({'kind':'work','len':60,'end':9e12,'prof':X,'task':X,'want':X,'cut':X}),'fround':X,'cards':X,'newcards':X,'auto':X}}
    st={'fprofs':[{'id':'a','name':X,'work':X,'sound':X},{'id':X,'name':X},X],'fprof':'a','goal':X,'khatm':{'days':X,'page':X,'from':X},'marks':[X],'qaza':[X],'feeds':[{'u':'javascript:1','n':X,'id':X},{'u':'https://e.com/'+X,'n':X}],'budget':{X:1,'all':X}}
    for l in ['en','ru','tg']:
        q=page(b,H,{'ui':l,**st},at(10));walk(q);ok(f'hostile saved data on every screen and form ({l}): nothing runs, nothing breaks',not q.evaluate('window.__pwn')and not q.errs,q.errs[:3]);ok('no unsafe link or foreign element',not q.evaluate("[...document.links].some(a=>!/^https:|^http:..localhost/.test(a.href))||!!document.querySelector('img[src=x],svg[onload]')"));q.context.close()
    for k,s in [('city "constructor"',{'city':'constructor'}),('method "__proto__"',{'method':'__proto__','city':'London'}),('clocks "constructor"',{'clocks':['constructor','__proto__']}),('text where numbers belong',{'from':X,'to':X,'reserve':X,'lead':X,'asr':X,'ui':X,'lang':X,'fprof':'__proto__'})]:
        q=page(b,{},s,at(10));walk(q);ok('settings with '+k,not q.errs and not q.evaluate('window.__pwn'),q.errs[:2]);q.context.close()
    q=page(b,{B+'tasks/a':T('A',proj='__proto__'),B+'tasks/b':T('B',proj='toString')},when=at(10));ok('project named __proto__ planned normally',q.evaluate("all('tasks').every(t=>need(t)===30)"))
    for h in ['constructor','__proto__','toString']:q.goto(f'http://localhost:{PORT}/index.html#{h}');q.reload();run(q,1500);ok('link #'+h+' opens a page',q.evaluate("[...document.querySelectorAll('main>section')].some(s=>!s.hidden)") and not q.errs,q.errs[:1])
    j={'ruznoma':1,'tasks':[{'id':'__proto__','t':X},{'id':'ok1','t':X,'date':D},{'id':'../../x','t':'bad'}],'people':[{'id':'p','name':X,'city':'constructor'}],'settings':[{'id':'main','city':'constructor','method':'__proto__','evil':X,'setup':True,'ui':'en'}],'days':'x','hifz':[{'id':'114','v':{'1':{'due':X},'__proto__':{'due':1},'2':{'due':1,'state':X,'born':X}}},{'id':X,'v':X}],'habits':None,'cards':[{'id':'c','deck':'__proto__','f':X}],'decks':[{'id':'__proto__','t':X}]}
    f=tempfile.mktemp('.json');open(f,'w').write(json.dumps(j));q=page(b,when=at(10));q.evaluate("t=>{window.__A={backup:()=>({dir:''}),backupOpen:()=>({plain:t})}}",json.dumps(j));q.evaluate("ACT.bkOpen()");run(q,400);walk(q);ok('hostile backup file',not q.evaluate('window.__pwn') and not q.errs,q.errs[:2]);ks=q.evaluate('Object.keys(__D)');ok('backup cannot write outside its place',not any('..' in k for k in ks),ks);ok('unknown fields dropped',not q.evaluate("Object.values(__D).some(v=>v&&v.evil)"))
    t=q.evaluate("()=>{const t=performance.now();PRAYER.parse('<'.repeat(1.5e7));parse('every '.repeat(80)+'a'.repeat(400));parse('1 h '.repeat(200));STUDY.readCards('\"'.repeat(3e5));STUDY.readCards(('a{{'.repeat(1e5))+';b');return performance.now()-t}");ok('huge hostile texts are read quickly',t<2500,t)
    t=q.evaluate("()=>{const t=performance.now();save('cards',{id:'z',deck:'zz',f:'{{'.repeat(2500),b:'x'});STORE.put('decks','zz',{t:'d'});const e=document.createElement('b');e.dataset.id='zz';V.ft='cards';go('focus');STUDY.act.cOpen(e);STUDY.act.cStudy(e);return performance.now()-t}");ok('a card made to slow the page down',t<600,t)
    s=q.evaluate("ics()");ok('calendar file is well formed',s.count('BEGIN:VEVENT')==s.count('END:VEVENT')>200 and all(len(l)<300 for l in s.split('\r\n')))
print(sum(R),'of',len(R))
import sys;sys.exit(sum(R)!=len(R))
