import asyncio, json
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); errs=[]
        ctx=await b.new_context(viewport={'width':412,'height':915}, device_scale_factor=2); pg=await ctx.new_page()
        pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: errs.append(m.text) if m.type=='error' else None)
        await pg.goto('http://127.0.0.1:8765/index.html'); await pg.wait_for_timeout(500)
        for i in range(7): await pg.click('[data-a="obNext"]'); await pg.wait_for_timeout(120)
        await pg.wait_for_timeout(2000)
        for k in range(3):
            lv=await pg.query_selector('.levelup')
            if lv: await lv.click(); await pg.wait_for_timeout(200)
        await pg.evaluate("F.refreshHealth && F.refreshHealth()"); await pg.wait_for_timeout(500)
        base=await pg.evaluate("JSON.stringify(Schedule.compute(F.S()).days.slice(0,4).map(d=>[d.kind,d.idx!=null?F.S().plan.days[d.idx].title:'',d.reason]))")
        print('before run:', base)
        # long hard run this morning (2.5 h ago, 75 min)
        await pg.evaluate("(()=>{const st=F.S(); st.cardio.push({id:'c1',type:'run',start:Date.now()-4*36e5,end:Date.now()-2.75*36e5,min:75,rpe:7,distKm:14,src:'manual'}); window.Schedule.invalidate(); F.save(true); F.render();})()")
        after=await pg.evaluate("JSON.stringify(Schedule.compute(F.S()).days.slice(0,4).map(d=>[d.kind,d.idx!=null?F.S().plan.days[d.idx].title:'',d.reason]))")
        print('after run :', after)
        fat=await pg.evaluate("JSON.stringify((()=>{const f=F.fatigue();return {quads:100-f.quadriceps,calves:100-f.calves,chest:100-f.chest}})())")
        print('recovery now', fat, 'readiness', await pg.evaluate("F.readiness().score"), 'load48', await pg.evaluate("Math.round(F.load48())"))
        await pg.screenshot(path='/home/claude/test/shots/rec-today.png')
        await pg.evaluate("F.sheet({t:'muscle',m:'quadriceps'})"); await pg.wait_for_timeout(400)
        await pg.screenshot(path='/home/claude/test/shots/rec-sheet.png')
        print('sheet src', await pg.evaluate("(document.querySelector('.sheet')||document.body).innerText.match(/Fatigue from:[^\\n]*/)?.[0]"))
        await pg.evaluate("F.closeSheet()")
        # leg day sets after heavy running week
        await pg.evaluate("(()=>{const st=F.S(); for(let k=1;k<5;k++) st.cardio.push({id:'w'+k,type:'run',start:Date.now()-k*864e5-2*36e5,end:Date.now()-k*864e5,min:60,rpe:6,distKm:11}); F.save(true);})()")
        legIdx=await pg.evaluate("F.S().plan.days.findIndex(d=>{const v=F.dayMuscles(d);return (v.quadriceps||0)>0.5})")
        await pg.evaluate(f"F.startWorkout({legIdx})"); await pg.wait_for_timeout(500)
        print('leg day', await pg.evaluate("JSON.stringify(F.S().active.items.slice(0,4).map(i=>[Engine.ex(i.exId).n.slice(0,22),i.sets.length,(i.rec&&i.rec.why||[]).join('; ').slice(0,90)]))"))
        print(errs or 'NO ERRORS'); await b.close()
asyncio.run(main())
