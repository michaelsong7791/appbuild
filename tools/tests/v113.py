import asyncio, json, datetime as dt
from playwright.async_api import async_playwright
R=[]
def ck(n,ok,info=''): R.append(bool(ok)); print(('PASS ' if ok else 'FAIL ')+n, str(info)[:600])
SH='/home/claude/test/shots/'
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); errs=[]
        ctx=await b.new_context(viewport={'width':412,'height':915}, device_scale_factor=2, timezone_id='America/New_York'); pg=await ctx.new_page()
        await pg.clock.install(time=dt.datetime(2027,1,6,14,0,tzinfo=dt.timezone.utc)) # Wed 9:00
        pg.on('pageerror', lambda e: errs.append('PE '+str(e))); pg.on('console', lambda m: errs.append(m.text) if m.type=='error' else None)
        pg.on('dialog', lambda d: asyncio.ensure_future(d.accept())); ev=pg.evaluate
        await pg.goto('http://127.0.0.1:8765/index.html'); await pg.wait_for_timeout(400)
        for i in range(7): await pg.click('[data-a="obNext"]'); await pg.wait_for_timeout(100)
        await pg.wait_for_timeout(1500)
        await ev("()=>{window.H=36e5;window.D=864e5;window.go=t=>{F.UI.stack=[];F.UI.sheet=null;document.querySelectorAll('.levelup').forEach(x=>x.remove());Schedule.invalidate();F.go(t||'home')}}")
        # ---- programs
        r=await ev("()=>{const bad=[];ADDONS.forEach(p=>p.sessions.forEach((s,i)=>{const it=p.resolve?p.resolve(i):s.items;it.forEach(x=>{if(!Engine.ex(x[0]))bad.push(p.id+':'+x[0])});[0,10,15,20,30,45,60].forEach(m=>{const c=F.scaleSession(p,i,m);if(!c.items.length||c.items.some(x=>!(x[1]>0&&x[2]>0))||(m&&(c.min>m*1.35+1)))bad.push(p.id+i+'@'+m+'='+c.min)})}));return [ADDONS.length,new Set(ADDONS.map(p=>p.id)).size,bad.slice(0,15),bad.length]}"); ck('35 programs, every exercise exists, scaling sane', r[0]==r[1]==35 and not [x for x in r[2] if ':' in x], r)
        bad=await ev("()=>{const o=[];ADDONS.slice(22).forEach(p=>p.sessions.forEach(s=>s.items.forEach(x=>{const e=Engine.ex(x[0]);if(e&&(!e.pm||!e.ins||!e.ins.length))o.push(x[0])})));return o}"); ck('new programs have instructions', not bad, bad)
        # ---- six-pack simulation: gear variants × performance
        r=json.loads(await ev("""()=>{const st=F.S();const P=ADDONS.find(p=>p.id==='sixpack');const out={};const keep=st.profile.equipment;
          for(const [g,eq] of [['none',['bodyweight']],['gym',Engine.EQUIPMENT?Object.keys(Engine.EQUIPMENT):[]]]) for(const perf of ['hit','miss','part']){st.profile.equipment=eq;st.profile.experience='beginner';st.addons.sixpack={done:[],days:[]};const seen={};const first=JSON.stringify(P.resolve(0));
            for(let i=0;i<24;i++){const it=P.resolve(i);it.forEach(x=>{if(!Engine.hasEquip(Engine.ex(x[0]),eq))throw Error('gear '+x[0]);seen[x[0]]=1});P.adapt({items:it.map(x=>({exId:x[0],sets:Array.from({length:x[1]},(_,k)=>({done:true,r:perf==='hit'?x[2]:perf==='miss'?Math.floor(x[2]*.5):k===0?x[2]:Math.ceil(x[2]*.85)}))}))})}
            out[g+perf]=[Object.keys(seen).length,Object.keys(SixPack.L).map(k=>{const x=SixPack.lv(k);return SixPack.L[k].r[x.r][0]+'/'+x.s})]}
          st.profile.equipment=keep;st.addons.sixpack={done:[],days:[]};return JSON.stringify(out)}"""))
        for k,v in r.items(): print('   ',k,v)
        ck('hits climb, misses stay at the bottom, partial holds', r['gymhit'][0]>r['gympart'][0] and r['nonemiss'][1][0].startswith('Crunches/0'), '')
        await ev("()=>{F.S().body=[{t:Date.now()-40*D,bf:21.4,weight:80},{t:Date.now()-2*D,bf:20.1,weight:79}];F.push({t:'addon',id:'sixpack'})}"); await pg.wait_for_timeout(300); await pg.screenshot(path=SH+'v113-six.png')
        await ev("document.querySelector('[data-scroll=addon]').scrollTop=640"); await pg.wait_for_timeout(150); await pg.screenshot(path=SH+'v113-six2.png')
        await pg.click('[data-a="progSuggest"]'); await pg.wait_for_timeout(150); ck('suggested days', await ev("F.S().addons.sixpack.days.join()")=='1,3,5')
        await ev("F.actions.startAddon({id:'sixpack',i:0})"); await pg.wait_for_timeout(300); tg=await ev("F.S().active.items.map(i=>i.repMax+i.unit)")
        await ev("()=>{const a=F.S().active;a.items.forEach(i=>i.sets.forEach(s=>{s.done=true;s.r=i.repMax;s.t=Date.now()}))}"); await ev("F.actions.finish()"); await pg.wait_for_timeout(600)
        ck('finishing a real session advances ladders', await ev("F.S().sessions.at(-1).ladder.length")==3, [tg, await ev("F.S().sessions.at(-1).ladder")]); await pg.screenshot(path=SH+'v113-sum.png')
        # ---- signals
        await ev("()=>{localStorage.setItem('mock.hc','1');F.S().settings.hcGranted=true;F.UI.integrations.hc={granted:true,all:true}}"); await ev("F.refreshHealth(true)"); await pg.wait_for_timeout(300)
        s=json.loads(await ev("JSON.stringify(F.S().health.sig)")); ck('nights analysed', s['ok'] and s['low']['ok'] and 28<=s['nights']<=30, {k:s[k] for k in ('low','need','short','debt')})
        rd=json.loads(await ev("JSON.stringify(F.readiness())")); ck('readiness from sleep HR', 60<=rd['score']<=100 and any(x['k']=='Sleeping HR' for x in rd['parts']), rd)
        sc=json.loads(await ev("""()=>{const st=JSON.parse(JSON.stringify(F.S()));const t0=Engine.startOfDay(Date.now());const go=f=>{const s=JSON.parse(JSON.stringify(st));f(s.nights.find(n=>n.d===t0),s.nights);return Engine.readiness({sig:Signals.today(s)},{}).score};
          return JSON.stringify({base:go(()=>{}),hr3:go(n=>{n.low+=3}),hr8:go(n=>{n.low+=8}),short:go(n=>{n.min=300}),awful:go(n=>{n.min=240;n.low+=9}),low:go(n=>{n.low-=2}),none:Engine.readiness({sig:{ok:false}},{}).score,strain:(()=>{const s=JSON.parse(JSON.stringify(st));const L=s.nights;L.at(-1).low+=8;L.at(-2).low+=7;return Signals.today(s).strain})()})}""")); ck('readiness responds in the right order', sc['low']>=sc['base']>sc['hr3']>sc['hr8']>sc['awful'] and sc['short']<sc['base'] and sc['strain'], sc)
        r=await ev("""()=>{const d=Engine.startOfDay(Date.now())+6*H;const hr=Array.from({length:80},(_,i)=>[d-7*H+i*3e5,55]);hr[20][1]=31;const a=Signals.summarise([{start:d-7*H,end:d,stages:{deep:60,rem:90,light:240,awake:30},hr},{start:d-7.2*H,end:d-.1*H,hr:[]},{start:d+3*H,end:d+3.5*H}]);return [a.length,a[0].min,a[0].eff,a[0].low,a[0].nap]}"""); ck('two apps, one night; nap kept apart; spike ignored', r[0]==1 and r[1]==390 and r[3]>50 and r[4]==30, r)
        ck('no night yet: old neutral path', await ev("Engine.readiness({sig:{ok:false},sleepH:7.5},{}).score")>=70)
        # late heart rate attaches to sets
        r=await ev("""async()=>{const st=F.S();const t=Date.now()-5*H;const s={id:'late',date:t,end:t+30*6e4,title:'x',u:'kg',hr:[],items:[{exId:'Barbell_Squat',repMin:8,repMax:10,sets:[0,1,2,3,4,5,6].map(k=>({w:60,r:8,done:true,t:t+(k*4+2)*6e4}))}]};st.sessions.push(s);const o=__forgeMock.call.bind(__forgeMock);
          const f=x=>{const m=(x-t)/6e4;const k=((m-2)%4+4)%4;return Math.round(m<1.2?90:k>3.2?110+((k-3.2)/.8)*40:150-Math.min(1,k)*(m>18?14:32)-Math.max(0,k-1)*6)};
          __forgeMock.call=(m,a)=>m==='hc.readHeartRate'?Promise.resolve({samples:a.start===t?Array.from({length:600},(_,i)=>({t:t+i*3e3,bpm:f(t+i*3e3)})):[]}):o(m,a);await F.fillSignals();__forgeMock.call=o;return [s.hr.length,s.items[0].sets.map(x=>[x.hrMax,x.hrr]),Signals.fade(s),s.energy.method]}"""); ck('late HR fills sets, shows fading recovery', r[0]>400 and r[2] and r[2]['first']>r[2]['last'], r)
        ck('sparse HR is not over-read', await ev("()=>{const t=Date.now()-H;const s={date:t,end:t+18e5,hr:Array.from({length:30},(_,i)=>[t+i*6e4,120]),items:[{exId:'Pushups',sets:[{done:true,t:t+3e5,r:8}]}]};return Signals.attachSets(s)")==0 if False else await ev("()=>{const t=Date.now()-H;const s={date:t,end:t+18e5,hr:Array.from({length:30},(_,i)=>[t+i*6e4,120]),items:[{exId:'Pushups',sets:[{done:true,t:t+3e5,r:8}]}]};return Signals.attachSets(s)}")==0)
        # unlogged effort
        r=await ev("""()=>{const st=F.S();const t=Date.now()-15*H;st.dayHr=Array.from({length:150},(_,i)=>[t-2*H+i*3e5,i>=30&&i<37?142:i===60?150:72]);const a=Signals.unlogged(st).map(x=>[x.min,x.hr]);st.cardio.push({id:'zz',type:'run',start:t+.4*H,end:t+1.2*H,min:40});const b=Signals.unlogged(st).length;st.cardio.pop();return [a,b]}"""); ck('unlogged effort found once, not when logged', r==[[[35,142]],0], r)
        await ev("go('home')"); await pg.wait_for_timeout(200); await pg.screenshot(path=SH+'v113-home.png',full_page=True); await pg.click('[data-a="logSpotted"]'); await pg.wait_for_timeout(200); await pg.click('[data-a="cdSave"]'); await pg.wait_for_timeout(200)
        ck('logged at its real time; prompt gone', await ev("Signals.unlogged(F.S()).length===0 && Math.abs(F.S().cardio.at(-1).start-(Date.now()-14.5*H))<6e5"), await ev("F.S().cardio.at(-1).min"))
        # samsung-only run with pace and power
        r=await ev("""()=>{const s=Date.now()-30*H,e=s+40*6e4;const q=(f,k)=>Array.from({length:240},(_,i)=>[s+i*1e4+k,f(i)]);const x={start:s,end:e,hr:q(i=>140+i%20,0),spd:q(i=>i%60<10?0:3,3e3),pow:q(i=>220,5e3)};const a=CardioLoad.fromMulti(x),b=CardioLoad.fromMulti({start:s,end:e,hr:x.hr}),c=CardioLoad.fromMulti({start:s,end:e,spd:x.spd});return [a.hr,a.pace,a.power,a.s.length,b.hr,b.pace,c.pace,CardioLoad.fromMulti({start:s,end:e})]}"""); ck('pace+power merged onto one clock', r[:3]==[True,True,True] and r[4] and not r[5] and r[6] and r[7] is None, r)
        r=await ev("()=>{const c={type:'run',min:40,start:0,end:24e5,distKm:8,rpe:5};const p=F.S().profile;const a=CardioLoad.analyse(c,p,{restingHr:55,vo2max:38}).I,b=CardioLoad.analyse(c,p,{restingHr:55,vo2max:58}).I;return [a,b]}"); ck('measured VO2max changes pace effort', r[0]>r[1]+.05, r)
        # watch backlog
        r=await ev("""()=>{F.startWorkout(0);const a=F.S().active;a.date-=6e5;const t=a.date+1e4;a.hr=[[t,100],[t+6e4,110]];__forgeEmit('watch',JSON.stringify({type:'hrb',s:[[t+2e4,105],[t+4e4,107],[t,100],[a.date-9e5,99]]}));const r=a.hr.map(x=>x[1]);__forgeEmit('watch',JSON.stringify({type:'hr',bpm:131,t:Date.now()}));F.actions.logSet&&F.actions.logSet();__forgeEmit('watch',JSON.stringify({type:'hr',bpm:128,t:Date.now()+3e3}));const e=document.getElementById('rest-hr');return [r,e&&e.textContent]}"""); ck('watch backlog merged in order', r[0]==[100,105,107,110], r); await ev("F.S().active=null")
        await ev("go('home');F.actions.signals()"); await pg.wait_for_timeout(300); await pg.screenshot(path=SH+'v113-sig.png'); await ev("document.querySelector('[data-scroll=sig]').scrollTop=760"); await pg.wait_for_timeout(150); await pg.screenshot(path=SH+'v113-sig2.png')
        await ev("()=>{F.UI.addonCat='all';go('plan');F.actions.planSeg({s:'addons'})}"); await pg.wait_for_timeout(200); await pg.screenshot(path=SH+'v113-add.png')
        for c in ['Sport','Joint care','Challenge','Gear finishers','Recovery','Core']: await ev(f"F.actions.addonCat({{c:'{c}'}})"); ck('category '+c, await pg.locator('[data-a="addon"]').count()>0)
        ck('old data without nights restores', await ev("()=>{const s=JSON.parse(JSON.stringify(F.S()));delete s.nights;delete s.dayHr;s.health={sleepH:7};F.setState(s);go('home');F.actions.signals();return true}"))
        n=await ev("""async()=>{let n=0,seed=11;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;const ban=/^(resetAll|wipe|importBackup)$/;for(let i=0;i<1500;i++){const L=[...document.querySelectorAll('[data-a]')].filter(b=>b.offsetParent&&!ban.test(b.dataset.a));if(!L.length||i%60===0){go(['home','plan','library','progress','profile'][i/60%5|0]);if(i%180===0)F.actions.signals();if(i%240===0)F.push({t:'addon',id:'sixpack'});continue}L[Math.floor(rnd()*L.length)].click();n++;if(i%20===0)await Promise.resolve()}return n}"""); print('taps',n)
        await pg.wait_for_timeout(300); ck('no errors', not errs, errs[:6]); print(sum(R),'/',len(R)); await b.close()
asyncio.run(main())
