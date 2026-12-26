from page import *
bad=[]
with sync_playwright() as p:
    b=browser(p)
    for w,h in [(340,700),(390,844),(820,1100),(1280,800),(2560,1300)]:
        for g in ['en','ru','tg']:
            q=page(b,when=at(10,40,16),pre='window.__GUEST=1;localStorage.setItem("ruznoma.ui","%s");'%g,set_=False,w=w,h=h)
            def chk(n):
                r=q.evaluate("""()=>{const W=innerWidth,o=[];if(document.documentElement.scrollWidth>W+1)o.push('page '+document.documentElement.scrollWidth);for(const e of document.querySelectorAll('main button,main h1,main h2,#sheet button,#gbar *,.guide *,.ct span')){if(!e.offsetParent||e.closest('.tabs,.seg,.skyw,.brd,.ptab,.ck,.yearw,.surahs')||e.matches('.tb')||(()=>{for(let p=e.parentElement;p&&p!==document.body;p=p.parentElement){const o=getComputedStyle(p).overflowX;if((o==='auto'||o==='scroll')&&p.scrollWidth>p.clientWidth)return true}return false})())continue;const r=e.getBoundingClientRect();if(r.right>W+1||r.left<-1)o.push((e.className||e.tagName)+' '+e.textContent.slice(0,20)+' '+Math.round(r.right));if(e.scrollWidth>e.clientWidth+2&&e.tagName==='BUTTON'&&getComputedStyle(e).display!=='inline')o.push('clip '+e.className+' '+e.textContent.slice(0,20))}return o.slice(0,3)}""")
                if r:bad.append((w,g,n,r))
            for v,js in [('today',''),('money',''),('money',"V.mt='cats'"),('money',"V.mt='list'"),('news',''),('news',"V.nt='src'"),('news',"V.nt='pick'"),('vault',''),('account',''),('review',"V.rt='prog'"),('prayer',"V.pt='times'"),('prayer',"V.pt='hifz'")]:
                q.evaluate(f"{js};go('{v}')");q.clock.run_for(300);q.wait_for_timeout(40);chk(v+js)
            q.evaluate("S.cat('food')");chk('catform')
            q.evaluate("shut();S.spend('s1')");chk('spend');q.context.close()
            q=page(b,{B+'hifz/113':{'v':{str(i):{'due':1,'stability':5,'difficulty':5,'reps':2,'lapses':2,'state':2,'steps':0,'days':5,'last':1,'born':1} for i in range(1,6)}}},{'ui':g,'hifz':{'list':[114,113,112],'mins':20,'from':'2026-12-01','sp':None}},at(10,40),pre="window.__A={backup:()=>({dir:'/x/usb',name:'usb',last:1,bad:'noFolder',since:1})};",w=w,h=h);q.evaluate("V.pt='hifz';go('prayer')");q.wait_for_selector('[data-act=simGo]');q.clock.run_for(300);chk('hifz');q.evaluate('S.hifz()');q.clock.run_for(300);chk('hifzform');q.evaluate('shut();HIFZ.act.hzGo();HIFZ.act.hzShow()');q.clock.run_for(300);chk('session');q.evaluate('HIFZ.act.hzStop();HIFZ.act.simGo()');q.clock.run_for(300);q.click('.opts button >> nth=0');chk('sim');q.evaluate("shut();S.pray('2026-12-27',1)");chk('pray');q.evaluate("shut();go('account')");q.clock.run_for(500);q.wait_for_timeout(100);chk('account2');
            if w in(390,1280):q.screenshot(path=f'/tmp/f_{w}_{g}.png',full_page=True)
            q.context.close()
for x in bad:print(x)
print('bad',len(bad))
import sys;sys.exit(bool(bad))
