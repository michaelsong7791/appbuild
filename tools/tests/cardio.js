global.window={};const fs=require('fs');const W='/home/claude/appbuild/app/src/main/assets/www/';
for(const f of ['data/exercises.js','js/engine.js','js/musclemap.js','js/energy.js','js/cardioload.js','js/recovery.js']) eval(fs.readFileSync(W+f,'utf8'));
const E=window.Engine,CL=window.CardioLoad,R=window.Recovery;E.loadDb(window.EXDB,[]);
const p={age:32,experience:'intermediate',bodyweight:78,units:'kg',sex:'m'},h={restingHr:54};const t0=Date.now()-36e5;
const mk=(type,min,hrf,vf,gf,x)=>{const time=[],heartrate=[],distance=[],altitude=[];let d=0,a=100;for(let s=0;s<=min*60;s+=5){const v=vf?vf(s/60):0,g=gf?gf(s/60):0;d+=v*5;a+=v*5*g;time.push(s);if(hrf)heartrate.push(Math.round(hrf(s/60)));distance.push(d);altitude.push(a);}
 const st={time};if(hrf)st.heartrate=heartrate;if(vf){st.distance=distance;if(gf)st.altitude=altitude;}
 const av=hrf?heartrate.reduce((a,b)=>a+b)/heartrate.length:null;return Object.assign({id:Math.random(),type,min,start:t0-min*6e4,end:t0,distKm:vf?d/1000:null,hrAvg:av,seg:CL.segments(st)},x||{});};
const fmt=(o,k)=>k.map(m=>m.slice(0,6)+' '+(o[m]||0).toFixed(1)).join('  ');
const show=(l,c,k)=>{const a=CL.analyse(c,p,h);const base=[{type:'run',min:300,start:t0-10*864e5,end:t0-10*864e5+18e6}];const f=x=>R.muscleFatigue([],t0+x*36e5,h,base.concat(c),p,{});
 console.log(l.padEnd(34),a.src.padEnd(9),'I',a.I.toFixed(2),'z',a.zones.map(z=>Math.round(z)).join('/'),'|',fmt(a.sets,k),'| rec quads/calves/lats 0h',[0,24,48].map(x=>{const y=f(x);return (100-y.quadriceps)+'/'+(100-y.calves)+'/'+(100-y.lats)}).join('  '),'trimp',Math.round(a.trimp));return a;};
const L=['quadriceps','calves','glutes','hamstrings'],U=['quadriceps','lats','middle back','lower back','biceps','glutes'];
show('easy run 45',mk('run',45,()=>132,()=>2.6),L);
show('tempo run 45',mk('run',45,()=>165,()=>3.6),L);
show('intervals 45 same avg as tempo-ish',mk('run',45,m=>m%4<2?178:140,m=>m%4<2?4.6:2.2),L);
show('long easy 120',mk('run',120,()=>135,()=>2.7),L);
show('uphill 40 (8%)',mk('run',40,()=>160,()=>2.2,()=>.08),L);
show('downhill 40 (-8%) low HR',mk('run',40,()=>130,()=>3.4,()=>-.08),L);
show('run no HR, pace',mk('run',45,null,()=>3.1,()=>0),L);
show('run avgHR only',{type:'run',min:45,start:t0-27e5,end:t0,hrAvg:150,distKm:8},L);
show('run manual rpe7',{type:'run',min:45,start:t0-27e5,end:t0,rpe:7,distKm:8.5},L);
show('row easy 30',mk('row',30,()=>125),U); show('row hard 30',mk('row',30,()=>172),U);
show('row manual 30m 7.2km no HR',{type:'row',min:30,start:t0-18e5,end:t0,rpe:7,distKm:7.2},U);
show('ride 60 easy',mk('cycle',60,()=>125),L); show('ride 60 hard',mk('cycle',60,()=>165),L);
show('swim 40',mk('swim',40,()=>150),['lats','shoulders','triceps','chest']);
show('walk 60',mk('walk',60,()=>95,()=>1.4),L);
// invariants
let bad=0;for(const type of Object.keys(CL.SPORT))for(const min of [1,3,10,300])for(const hr of [null,40,250])for(const x of [{},{rpe:9},{watts:200},{distKm:5,elevM:900}]){const c=Object.assign({type,min,start:t0-min*6e4,end:t0,hrAvg:hr},x);const a=CL.analyse(c,p,null);for(const m in a.sets){if(!isFinite(a.sets[m])||a.sets[m]<0||!E.MUSCLES[m]){bad++;console.log('BAD',type,min,hr,m,a.sets[m]);}}if(!isFinite(a.trimp)||Math.abs(a.zones.reduce((q,b)=>q+b)-min)>.01)bad++;}
console.log('invariant failures',bad);
// DST streak
process.env.TZ;const G=(()=>{eval(fs.readFileSync(W+'js/game.js','utf8'));return window.Game})();
const ss=[];for(let w=0;w<12;w++)ss.push({date:E.addDays(E.startOfWeek(Date.now()),-7*w)+36e5*10,items:[]});
console.log('12-week streak across clock change:',G.weekStreak({profile:{perWeek:1,days:[1]},sessions:ss}).streak, process.env.TZ);
