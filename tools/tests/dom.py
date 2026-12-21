# After every action, the patched screen must equal a clean render of the same state.
import asyncio
from playwright.async_api import async_playwright
JS="""async()=>{let s=11;const r=()=>(s=(s*1103515245+12345)&0x7fffffff)/0x7fffffff;window.confirm=()=>false;
const skip='resetAll connectHealth stravaSetup stravaConnect stravaOff exportData bkRestoreOne'.split(' ');const bad={};let n=0,ch=0;
const norm=h=>{const d=document.createElement('div');d.innerHTML=h;d.querySelectorAll('input,textarea').forEach(i=>i.removeAttribute('value'));d.querySelectorAll('#wk-clock,#rest-t,#hold-t,#rest-ring,#wk-hr').forEach(e=>e.remove());return d.innerHTML.replace(/\\s?style=""/g,'')};
for(let i=0;i<900;i++){const els=[...document.querySelectorAll('[data-a]')].filter(e=>!skip.includes(e.dataset.a)&&e.offsetParent);
 if(!els.length||r()<.04){F.UI.stack=[];F.UI.sheet=null;F.go(['home','plan','library','progress','profile'][Math.floor(r()*5)]);if(r()<.35)F.actions.logCardio();else if(r()<.2)F.actions.planSettings&&F.actions.planSettings();continue;}
 const e=els[Math.floor(r()*els.length)],a=e.dataset.a;e.click();n++;await new Promise(q=>setTimeout(q,2));if(document.activeElement)document.activeElement.blur();F.render();
 const got=norm(document.getElementById('root').innerHTML),want=norm(F.views.root());ch++;if(got!==want){bad[a]=(bad[a]||0)+1;if(!window.__ex){let k=0;while(got[k]===want[k])k++;window.__ex=a+' GOT '+got.slice(k-80,k+120)+' WANT '+want.slice(k-80,k+120)}}}
return JSON.stringify({taps:n,checked:ch,mismatch:bad,ex:window.__ex||null})}"""
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await (await b.new_context(viewport={'width':412,'height':915})).new_page(); errs=[]
        pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto('http://127.0.0.1:8765/index.html'); await pg.wait_for_timeout(400)
        for i in range(7): await pg.click('[data-a="obNext"]'); await pg.wait_for_timeout(100)
        await pg.wait_for_timeout(1500); print((await pg.evaluate(JS))[:1500], errs[:3]); 
        await pg.evaluate("F.S().active=null;F.UI.stack=[];F.go('home');document.querySelectorAll('.levelup,.confetti,.toast').forEach(x=>x.remove());F.actions.logCardio()"); await pg.wait_for_timeout(200)
        await pg.click('[data-a="cdSet"][data-v="row"]'); await pg.click('[data-a="cdSet"][data-v="intervals"]'); await pg.wait_for_timeout(200); await pg.screenshot(path='/home/claude/test/shots/v111-log.png'); await b.close()
asyncio.run(main())
