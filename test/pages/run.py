"""python3 test/pages/run.py: opens the page in Chrome and goes through every suite. Needs Python 3, Playwright and Google Chrome."""
import os,subprocess,sys,time
here=os.path.dirname(os.path.abspath(__file__));bad=0
for f in sys.argv[1:] or ['basics','functions','accounts','growth','alerts','notes','hostile','fit']:
    t=time.time();r=subprocess.run([sys.executable,f+'.py'],cwd=here,capture_output=True,text=True);o=r.stdout.strip().split('\n');bad+=r.returncode!=0
    print(('ok  ' if r.returncode==0 else 'FAIL'),f,o[-1],f'{time.time()-t:.0f} s',flush=True)
    if r.returncode:print('\n'.join(x[:500] for x in o if x.startswith(('FAIL','WEAK')) or f=='fit'),r.stderr[-1500:],flush=True)
sys.exit(bad)
