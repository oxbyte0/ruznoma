"""Years of data on a slow computer (the processor is slowed down six times): how long each screen takes to appear, and typing."""
import sys,json
from page import *
R=[];D='2026-12-28';day=lambda n:(datetime.date(2026,12,28)+datetime.timedelta(days=n)).isoformat()
s={}
for i in range(6000):s[B+f'tasks/t{i}']={'t':f'Task {i} with some words','status':'done' if i%4 else 'todo','date':day(-(i%700) if i%4 else (i%60)-10),'est':30,'pri':i%4,'proj':['work','home',''][i%3],'subs':[],'created':1,'done':1798000000000-(i%700)*864e5 if i%4 else None}
for i in range(3000):s[B+f'notes/n{i}']={'t':f'Note {i}','b':(f'Words about [[Note {(i*7)%3000}]] and #tag{i%40}\n\n- [ ] item\n\n')*(1+i%12),'dir':['Work','Home/A',''][i%3],'created':1,'upd':1798000000000-i*1000}
for i in range(8000):s[B+f'money/m{i}']={'kind':'spend','t':f'Shop {i%50}','amt':10+i%90,'cat':['food','cafe','car'][i%3],'date':day(-(i%900)),'created':1}
for i in range(300):s[B+f'people/p{i}']={'name':f'Person {i}','circle':'Close','every':14,'last':day(-i%30),'city':'Dushanbe'}
VIEWS_=[('today',''),('tasks',"V.tf='open'"),('tasks',"V.tf='done'"),('tasks',"V.tf='board'"),('tasks',"V.tf='cal'"),('notes',"NOTES.state.view='list'"),('notes',"NOTES.state.view='table'"),('notes',"NOTES.state.view='graph'"),('money',"V.mt='over'"),('money',"V.mt='list'"),('people',''),('review',"V.rt='week'"),('review',"V.rt='prog'"),('focus','')]
with sync_playwright() as p:
    b=browser(p);q=page(b,s,when=at(10));q.wait_for_timeout(2500);q.evaluate("for(const v in TIPS)onDevice('tip_'+v,'1')");c=q.context.new_cdp_session(q);c.send('Emulation.setCPUThrottlingRate',{'rate':6})
    for v,js in VIEWS_:
        ms=q.evaluate("([v,js,set])=>{const t=performance.now();return t}",[v,js,0]);ms=q.evaluate("(v)=>{%s;const t=performance.now();go('focus');go(v);document.body.offsetHeight;return performance.now()-t}"%js,v);n=q.evaluate("document.getElementsByTagName('*').length");R.append(ms<1500);print('ok  ' if ms<1500 else 'SLOW',v,js,round(ms),'ms',n,'elements',flush=True)
    ms=q.evaluate("()=>{go('tasks');V.tf='open';drawTasks();const e=$('tSearch');const t=performance.now();for(const x of ['T','Ta','Tas','Task','Task 5']){e.value=x;e.dispatchEvent(new Event('input'))}document.body.offsetHeight;return (performance.now()-t)/5}");R.append(ms<300);print('typing in the search of tasks',round(ms),'ms a letter')
    ms=q.evaluate("()=>{const t=performance.now();save('tasks',{...byId('tasks','t0'),t:'changed'});document.body.offsetHeight;return performance.now()-t}");R.append(ms<1500);print('one change',round(ms),'ms');print(q.errs);R.append(not q.errs);b.close()
print(sum(R),'of',len(R));sys.exit(0 if all(R) else 1)
