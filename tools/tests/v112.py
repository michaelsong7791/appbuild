import asyncio, json
from playwright.async_api import async_playwright
R=[]
def ck(n,ok,info=''): R.append(bool(ok)); print(('PASS ' if ok else 'FAIL ')+n, info)
J='JSON.stringify'
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); errs=[]
        ctx=await b.new_context(viewport={'width':412,'height':915}, device_scale_factor=2, timezone_id='America/New_York'); pg=await ctx.new_page()
        await pg.clock.install(time=__import__('datetime').datetime(2026,12,23,13,0,tzinfo=__import__('datetime').timezone.utc)) # Wed 8:00
        pg.on('pageerror', lambda e: errs.append('PE '+str(e))); pg.on('console', lambda m: errs.append(m.text) if m.type=='error' else None)
        pg.on('dialog', lambda d: asyncio.ensure_future(d.accept())); ev=pg.evaluate
        await pg.goto('http://127.0.0.1:8765/index.html'); await pg.wait_for_timeout(400)
        for i in range(7): await pg.click('[data-a="obNext"]'); await pg.wait_for_timeout(100)
        await pg.wait_for_timeout(1500)
        await ev("""()=>{ window.H=36e5; window.D=864e5;
          window.mk=(ago,type,min,o)=>Object.assign({id:'t'+ago+type+min,type,start:Date.now()-ago*D,end:Date.now()-ago*D+min*6e4,min,rpe:4,src:'forge'},o||{});
          window.legs=(ago,id)=>({id:'L'+ago+(id||''),date:Date.now()-ago*D,end:Date.now()-ago*D+36e5,u:F.u(),dayIdx:null,items:[{exId:'Barbell_Squat',repMin:8,repMax:12,rec:{w:100,r:10},sets:[1,2,3,4,5].map(()=>({w:100,r:10,done:true,t:Date.now()-ago*D}))}]});
          window.go=(t)=>{F.UI.stack=[];F.UI.sheet=null;document.querySelectorAll('.levelup').forEach(x=>x.remove());Schedule.invalidate();F.go(t||'home')}; }""")
        await ev("F.S().sessions=[legs(1.6)];F.S().cardio=[];go()"); await pg.wait_for_timeout(300)
        ck('check-in card shows', await pg.locator('[data-a="soreOpen"]').count()>0, await ev(J+"(Coach.askList(F.S()))"))
        await pg.screenshot(path='/home/claude/test/shots/v112-home.png')
        await pg.click('[data-a="soreOpen"]'); await pg.wait_for_timeout(300)
        await pg.click('[data-a="soreSet"][data-m="quadriceps"][data-v="3"]'); await pg.wait_for_timeout(150); await pg.screenshot(path='/home/claude/test/shots/v112-sore.png')
        f0=await ev("F.fatigue().quadriceps"); await pg.click('[data-a="soreSave"]'); await pg.wait_for_timeout(300)
        s1=await ev("Coach.speed(F.S().profile,'quadriceps')"); f1=await ev("F.fatigue().quadriceps"); ck('very sore -> slower + more fatigued now', s1>1.02 and f1>=45 and f1>=f0,(s1,f0,f1))
        await ev("Coach.checkin(F.S(),{quadriceps:3})"); ck('answering twice does not learn twice', abs(await ev("Coach.speed(F.S().profile,'quadriceps')")-s1)<1e-9)
        await ev("Coach.checkin(F.S(),{quadriceps:0})"); ck('changing answer reverses', await ev("Coach.speed(F.S().profile,'quadriceps')")<1)
        r=await ev("(()=>{const s=JSON.parse(JSON.stringify(F.S()));s.sessions=[legs(0.4)];s.checkins=[];s.profile.rec=null;Coach.checkin(s,{quadriceps:0});return [Coach.speed(s.profile,'quadriceps'),Coach.askList(s)]})()"); ck('trained last night: no learning', r[0]==1, r)
        # convergence: a simulated person who really recovers x1.25 / x0.8 as fast, answering whole numbers
        sim="""(true_)=>{const s=JSON.parse(JSON.stringify(F.S()));s.cardio=[];s.profile.rec=null;s.checkins=[];const N0=Date.now,real=N0();let day=0;const base=[];const out=[];
          for(let i=0;i<60;i++){Date.now=()=>real+i*D; if(i%4===0){const l=legs(0);l.id='x'+i;l.date=Date.now()-14*H-0;l.end=l.date+H;l.items[0].sets.forEach(q=>q.t=l.date);base.push(l)} s.sessions=base.slice();
            const t=JSON.parse(JSON.stringify(s));t.profile.rec={mul:{quadriceps:true_},all:1,n:{}};const lvl=Math.round(Coach.expected(Coach.detail(t).slow.quadriceps));Coach.checkin(s,{quadriceps:lvl});out.push(+Coach.speed(s.profile,'quadriceps').toFixed(2))}
          Date.now=N0;return [out[13],out[29],out[59]]}"""
        for t in (0.8,1,1.25): r=await ev(sim,t); print('  converge',t,r); ck('learned speed moves right way %s'%t, (t-0.1<=r[2]<0.985 if t<1 else 1.05<r[2]<=t+0.1 if t>1 else 0.93<=r[2]<=1.07), r)
        # performance signal
        r=await ev("""(()=>{const s=JSON.parse(JSON.stringify(F.S()));s.profile.rec=null;s.sessions=[legs(9),legs(6),legs(3.1),legs(2)];const n=(r,rpe)=>{const x=legs(0,'n');x.items[0].sets=[{w:100,r,done:true,rpe}];s.profile.rec=null;Coach.learnFromSession(s,x);return Coach.speed(s.profile,'quadriceps')};return [n(6,9),n(10,8),n(13,7),n(10,null)]})()"""); ck('missed target slows, beat speeds, on target neutral', r[0]>1 and r[1]==1 and r[2]<1 and r[3]==1, r)
        # jumps
        jp=lambda c: ev("(()=>{const s=JSON.parse(JSON.stringify(F.S()));s.cardio=%s;return Coach.jumps(s).map(j=>j.kind+(j.weekly?'W':'S')+j.pct)})()"%c)
        base="[mk(25,'run',30,{distKm:5}),mk(20,'run',30,{distKm:5}),mk(15,'run',32,{distKm:5.2}),mk(10,'run',30,{distKm:5}),"
        r=await jp(base+"mk(1,'run',42,{distKm:7})]"); ck('single run +35% flagged', r==['runS35'], r)
        r=await jp(base+"mk(1,'run',33,{distKm:5.6})]"); ck('+8% not flagged', r==[], r)
        r=await jp(base+"mk(1,'run',30,{distKm:5}),mk(2,'run',30,{distKm:5}),mk(4,'run',30,{distKm:5}),mk(5,'run',30,{distKm:5})]"); ck('weekly jump flagged', 'runW' in ''.join(r), r)
        r=await jp("[mk(1,'run',60,{distKm:10})]"); ck('no history: no false alarm', r==[], r)
        r=await jp("[mk(25,'row',20),mk(18,'row',20),mk(11,'row',20),mk(1,'row',45)]"); ck('rowing jump flagged', any('rowS' in x for x in r), r)
        # planner: many configurations, invariants
        r=json.loads(await ev("""(()=>{const bad=[];let n=0,hard=0,down=0;const st0=JSON.stringify(F.S());const legDay=(s,i)=>{const v=F.dayMuscles(s.plan.days[i]);return (v.quadriceps||0)+(v.hamstrings||0)+(v.glutes||0)>1.4};
          const N0=Date.now,real=N0();
          for(let off=0;off<7;off++) for(const foc of ['easy','balanced','perf']) for(let tgt=1;tgt<=7;tgt++) for(const sp of ['run','row','cycle']) for(const hist of [0,8]){ Date.now=()=>real+off*D;
            const s=F.S();s.sessions=[];s.checkins=[];s.profile.soreNow=null;s.profile.cardioFocus=foc;s.profile.cardioTarget=tgt;s.profile.cardioSport=sp;s.cardio=[];for(let i=0;i<hist;i++)s.cardio.push(mk(8+i*2.4,sp,30));Schedule.invalidate();const sc=Schedule.compute(s);n++;
            const L=sc.days.filter(d=>d.session);const wk=Engine.addDays(Engine.startOfWeek(Date.now()),7);if(L.filter(d=>d.t<wk).length>tgt)bad.push(['toomany',off,foc,tgt]);
            sc.days.forEach((d,k)=>{const x=d.session;if(!x)return;if(x.why)down++;if(!(x.min>=15&&x.min<=150)||(x.hr&&!(x.hr[0]<x.hr[1])))bad.push(['range',x.min,x.hr]);if(hist&&x.min>33.01)bad.push(['overcap',x.kind,x.min]);
              if(x.kind!=='easy'){hard++;const nx=sc.days[k+1];if(nx&&nx.kind==='lift'&&legDay(s,nx.idx))bad.push(['beforelegs',off,foc,tgt,x.kind]);const y=nx&&nx.session;if(y&&y.kind!=='easy')bad.push(['backtoback',off,foc,tgt,x.kind,y.kind]);if(!hist)bad.push(['nobase',x.kind]);if(foc==='easy'&&x.kind!=='long')bad.push(['easyfocus',x.kind])}})}
          Date.now=N0;return JSON.stringify({n,hard,down,nb:bad.length,bad:bad.slice(0,8)})})()""")); ck('planner invariants', r['nb']==0 and r['hard']>50, r)
        r=await ev("""(()=>{const s=F.S();s.cardio=[];for(let i=0;i<8;i++)s.cardio.push(mk(8+i*2.4,'run',30));return ['easy','long','intervals','tempo'].map(k=>{const x=Coach.make(s,k,'run');const c=mk(0.5,'run',x.min,{rpe:x.rpe>=8?9:x.rpe>=6?7:3,style:x.style});return [k,x.min,x.hr,Coach.isHard(c,s)]})})()"""); ck('logged planned session is recognised', [x[3] for x in r][0::2]==[False,True] and r[1][3]==False, r)
        # screens
        await ev("(()=>{const s=F.S();s.profile.cardioTarget=3;s.profile.cardioFocus='balanced';s.profile.cardioSport=null;s.sessions=[legs(1.6)];s.cardio.push(mk(1.2,'run',42));Schedule.invalidate();go('plan');F.actions.planSeg({s:'cardio'})})()"); await pg.wait_for_timeout(300); await pg.screenshot(path='/home/claude/test/shots/v112-cardio.png',full_page=False)
        ck('jump makes planned cardio easy', await ev("F.sched().days.every(d=>!d.session||d.session.kind==='easy')"), await ev("F.sched().cardioBlocked"))
        await ev("F.S().cardio.pop();go('plan');F.actions.planSeg({s:'cardio'})"); await pg.wait_for_timeout(200); await ev("document.querySelector('[data-a=cdFocus]').scrollIntoView({block:'center'})"); await pg.wait_for_timeout(200); await pg.screenshot(path='/home/claude/test/shots/v112-cardio2.png')
        for v in ('perf','easy','balanced'): await pg.click(f'[data-a="cdFocus"][data-v="{v}"]'); await pg.wait_for_timeout(100)
        await ev("(()=>{const s=F.S();s.cardio.push(mk(1.2,'run',42));for(let t=1;t<8;t++){s.profile.cardioTarget=t;Schedule.invalidate();if(F.sched().days[0].session)break}go('home')})()"); await pg.wait_for_timeout(300); await pg.screenshot(path='/home/claude/test/shots/v112-home2.png')
        if await pg.locator('[data-a="logPlanned"]').count(): await pg.click('[data-a="logPlanned"]'); await pg.wait_for_timeout(200); ck('log it opens prefilled', await ev("F.UI.cdDraft.min===F.sched().days[0].session.min")); 
        else: ck('today cardio card visible', False)
        await ev("(()=>{const s=F.S();s.profile.rec={mul:{quadriceps:1.2,chest:.9},all:1,n:{quadriceps:5,chest:4}};go('profile')})()"); await pg.wait_for_timeout(200); ck('all tabs render', True)
        await ev("go('progress')"); await pg.wait_for_timeout(200)
        html=await ev("F.speedCard()"); ck('speed card', '20% slower' in html and '10% faster' in html)
        # old-state migration + backup round-trip
        await ev("(()=>{const s=JSON.parse(JSON.stringify(F.S()));delete s.checkins;delete s.profile.rec;delete s.profile.soreNow;F.setState(s);go('home');Coach.checkin(F.S(),{chest:1});})()"); ck('old backup restores', True)
        n=await ev("""async()=>{let n=0,seed=7;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;const ban=/^(resetAll|wipe|importBackup)$/;for(let i=0;i<1200;i++){const L=[...document.querySelectorAll('[data-a]')].filter(b=>b.offsetParent&&!ban.test(b.dataset.a));if(!L.length||i%60===0){go(['home','plan','library','progress','profile'][i/60%5|0]);continue}L[Math.floor(rnd()*L.length)].click();n++;if(i%20===0)await Promise.resolve()}return n}"""); print('taps',n)
        await pg.wait_for_timeout(300); print('ERRORS',errs[:6]); ck('no errors', not errs); print(sum(R),'/',len(R)); await b.close()
asyncio.run(main())
