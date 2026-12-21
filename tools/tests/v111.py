import asyncio, json, sys
from playwright.async_api import async_playwright
R=[]
def ck(n,ok,info=''): R.append(ok); print(('PASS ' if ok else 'FAIL ')+n, info)
async def ob(pg):
    await pg.goto('http://127.0.0.1:8765/index.html'); await pg.wait_for_timeout(400)
    for i in range(7): await pg.click('[data-a="obNext"]'); await pg.wait_for_timeout(100)
    await pg.wait_for_timeout(1500)
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); errs=[]
        ctx=await b.new_context(viewport={'width':412,'height':915}, device_scale_factor=2, timezone_id='America/New_York'); pg=await ctx.new_page()
        pg.on('pageerror', lambda e: errs.append('PE '+str(e))); pg.on('console', lambda m: errs.append(m.text) if m.type=='error' else None)
        pg.on('dialog', lambda d: asyncio.ensure_future(d.accept()))
        ev=pg.evaluate; await ob(pg)
        # 1. progression after a real unrated workout
        await ev("F.S().settings.warmups=false; F.startWorkout(0)"); await pg.wait_for_timeout(300)
        t=json.loads(await ev("JSON.stringify(F.S().active.items.map(i=>[i.exId,i.unit||'',i.rec.w,i.rec.r,i.repMax]))"))
        ck('workout service on', await ev("window.__forgeMock.last['workout.service'].on===true"))
        await ev("(()=>{const a=F.S().active;a.items.forEach(i=>i.sets.forEach(s=>{s.done=true;s.t=Date.now()}));})()")
        await ev("F.actions.finish()"); await pg.wait_for_timeout(600)
        ck('saved target survives finish', await ev("F.S().sessions.at(-1).items.every(i=>i.unit==='sec'||(i.rec&&i.rec.r))"))
        ck('workout service off', await ev("window.__forgeMock.last['workout.service'].on===false"))
        nx=json.loads(await ev("JSON.stringify(F.S().plan.days[0].items.map(i=>{const r=Engine.suggest(F.S().sessions,i,F.u(),F.S());return [i.exId,r.w,r.r]}))"))
        prog=[(a[0],a[2],a[3],n[1],n[2]) for a,n in zip(t,nx) if a[1]!='sec']
        ck('unrated -> +1 rep or more weight', all((n4==r+1) or (n3 or 0)>(w or 0) for _,w,r,n3,n4 in prog), prog[:4])
        # bodyweight missed target: must not add a rep
        r=await ev("(()=>{const st=F.S();st.sessions.push({id:'bw',date:Date.now(),u:'kg',items:[{exId:'Pullups',repMin:8,repMax:12,rec:{w:null,r:8},sets:[{r:8,done:true},{r:5,done:true},{r:4,done:true}]}]});return Load.prescribe(st,{exId:'Pullups',repMin:8,repMax:12,sets:3}).r})()"); ck('missed pull-up target lowers it', r<8, r)
        # eased day does not carry over
        r=await ev("(()=>{const st=JSON.parse(JSON.stringify(F.S()));const id='Barbell_Bench_Press_-_Medium_Grip';const S=(d,w,e)=>({id:'e'+d,date:Date.now()-d*864e5,u:'kg',items:[{exId:id,repMin:8,repMax:12,eased:e||undefined,rec:{w,r:10},sets:[1,2,3].map(()=>({w,r:10,done:true}))}]});st.sessions=[S(9,70),S(6,70),S(3,62.5,1)];return Load.prescribe(st,{exId:id,repMin:8,repMax:12,sets:3}).w})()"); ck('eased day ignored', r>=70, r)
        ck('add-on does not mark day done', await ev("(()=>{const s=F.S().sessions;const k=s.slice();s.length=0;s.push({id:'ad',date:Date.now(),addon:{prog:'core',idx:0},items:[]});const r=F.doneToday();s.length=0;s.push(...k);return r===false})()"))
        # 2. import: Samsung first, then the same run on Strava → one merged activity
        await ev("F.UI.stack=[]; F.go('home'); document.querySelectorAll('.levelup').forEach(x=>x.remove())")
        await ev("""(()=>{const M=window.__forgeMock,o=M.call.bind(M);const s0=Date.now()-20*3600e3;window.__skip=null;
          M.call=(m,a)=>{ if(m==='hc.readSessions'){window.__skip=a; return Promise.resolve({sessions:[{id:'S1',type:'run',start:s0,end:s0+50*60e3,distM:9100,hrAvg:150,hrMax:171,title:'Samsung run',hr:Array.from({length:200},(_,i)=>[s0+i*15e3,140+(i%20)])}].filter(x=>!(a.skip||[]).includes(x.id))});}
            if(m==='strava.activities') return Promise.resolve({activities:[{id:77,type:'run',start:s0+4*60e3,elapsed:2760,moving:2700,distM:9000,elevM:240,hrAvg:151,hrMax:173,name:'Strava run'}]}); return o(m,a);};
          F.S().cardio=[];F.S().settings.hcGranted=true;F.UI.integrations.strava={connected:true};})()""")
        await ev("F.importCardio(true)"); await pg.wait_for_timeout(300)
        c=json.loads(await ev("JSON.stringify(F.S().cardio.map(c=>[c.id,c.sid,c.elevM,!!(c.seg&&c.seg.hr),!!(c.seg&&c.seg.grade),c.seg.s.length]))")); ck('merged once with Strava detail', len(c)==1 and c[0][1]==77 and c[0][3] and c[0][4], c)
        xp=await ev("F.S().game.xp"); await ev("F.importCardio(true)"); await pg.wait_for_timeout(200)
        ck('re-sync idempotent', await ev("F.S().cardio.length")==1 and await ev("F.S().game.xp")==xp, await ev("JSON.stringify(window.__skip.skip)"))
        ck('observed max HR sane', await ev("(F.S().profile.hrMaxObs||0)<=200"), await ev("F.S().profile.hrMaxObs"))
        cid=c[0][0]; await ev(f"F.push({{t:'cardio',id:'{cid}'}})"); await pg.wait_for_timeout(500); await pg.screenshot(path='/home/claude/test/shots/v111-cardio.png', full_page=False)
        q=await ev("CardioLoad.analyse(F.S().cardio[0],F.S().profile).sets.quadriceps"); await pg.click('[data-a="cdFeel"][data-v="harder"]'); await pg.wait_for_timeout(150)
        ck('feel adjusts load', abs(await ev("CardioLoad.analyse(F.S().cardio[0],F.S().profile).sets.quadriceps")/q-1.25)<.01)
        await ev("(()=>{const b=document.querySelector('[data-scroll=cd]');b.scrollTop=620})()"); await pg.wait_for_timeout(200); await pg.screenshot(path='/home/claude/test/shots/v111-cardio2.png')
        await pg.click('[data-a="delCardio"]'); await pg.wait_for_timeout(200); await ev("F.importCardio(true)"); await pg.wait_for_timeout(300)
        ck('deleted activity stays deleted', await ev("F.S().cardio.length")==0)
        # 3. manual rowing, intervals
        await ev("F.actions.logCardio()"); await pg.wait_for_timeout(200); await pg.click('[data-a="cdSet"][data-v="row"]'); await pg.wait_for_timeout(150); await pg.click('[data-a="cdSet"][data-v="intervals"]'); await pg.wait_for_timeout(150); await pg.screenshot(path='/home/claude/test/shots/v111-log.png')
        await pg.click('[data-a="cdSave"]'); await pg.wait_for_timeout(300); ck('manual row saved with back load', await ev("CardioLoad.analyse(F.S().cardio.at(-1),F.S().profile).sets.lats>0.5"))
        # 4. restore backup with a custom exercise
        ck('restore registers custom exercises', await ev("(()=>{const s=JSON.parse(JSON.stringify(F.S()));s.custom=[{id:'c_zz',n:'My curl',base:'Barbell_Curl',eq:'band'}];delete s.settings;F.setState(s);return !!Engine.ex('c_zz')&&F.S().settings.autoHc===true})()"))
        # 5. rest +30 updates the lock-screen alert; discard clears
        await ev("F.S().active=null;F.S().settings.warmups=false;F.startWorkout(1)"); await pg.wait_for_timeout(200); await ev("F.actions.logSet()"); await pg.wait_for_timeout(200)
        u=await ev("window.__forgeMock.last['rest.show'].until"); await ev("F.actions.addRest({s:'30'})"); ck('+30 s moves the alert', await ev("window.__forgeMock.last['rest.show'].until")-u==30000)
        await ev("window.__forgeMock.last['rest.clear']=null; F.actions.discard()"); ck('discard clears alert', await ev("!!window.__forgeMock.last['rest.clear']"))
        # 6. all screens + monkey
        for tab in ['home','plan','library','progress','profile']:
            await ev(f"F.UI.stack=[];F.UI.sheet=null;F.go('{tab}')"); await pg.wait_for_timeout(120)
        for s in ['overview','body','energy','photos','report']: await ev(f"F.UI.prog='{s}';F.go('progress')")
        for s in ['weights','addons','cardio']: await ev(f"F.go('plan');F.actions.planSeg({{s:'{s}'}})"); await pg.wait_for_timeout(100)
        await pg.screenshot(path='/home/claude/test/shots/v111-panel.png')
        n0=len(errs); skip='resetAll importData connectHealth stravaSetup stravaConnect stravaOff exportData bkRestoreOne photoAdd'.split()
        n=await ev("""async(skip)=>{let s=7;const r=()=>(s=(s*1103515245+12345)&0x7fffffff)/0x7fffffff;window.confirm=()=>r()<.5;let n=0;for(let i=0;i<1500;i++){const els=[...document.querySelectorAll('[data-a]')].filter(e=>!skip.includes(e.dataset.a)&&e.offsetParent);if(!els.length||r()<.03){F.UI.stack=[];F.UI.sheet=null;F.go(['home','plan','library','progress','profile'][Math.floor(r()*5)]);continue;}els[Math.floor(r()*els.length)].click();n++;if(i%25===0)await new Promise(q=>setTimeout(q,15));}return n}""",skip)
        ck('1500 random taps, no errors', len(errs)==n0, f'{n} taps; {errs[n0:n0+4]}')
        ck('state still valid', await ev("(()=>{const s=F.S();F.fatigue();return !!s.plan&&Object.values(F.fatigue()).every(isFinite)})()"))
        # persistence
        await ev("F.save(true)"); await pg.reload(); await pg.wait_for_timeout(1500); ck('reload ok', await ev("!!F.S().profile"))
        print('ERRS',errs[:6]); print(sum(R),'/',len(R)); await b.close()
asyncio.run(main())
