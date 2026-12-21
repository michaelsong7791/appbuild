/* Forge — smart scheduler.
   Simulates the next 7 days: projects each muscle's recovery from ALL training (weights, add-ons, runs, rides,
   swims…), sleep/HRV readiness and planned cardio, then picks which days to lift and which workout to do,
   so each session lands when its target muscles are recovered while still hitting your weekly session count. */
(function () {
  'use strict';
  const E = () => window.Engine, F = () => window.F;
  const DAY = 864e5, H = 36e5;
  let cache = { key: '', val: null };

  function synthSession(day, t, idx) {
    return { id: 'sim' + t, date: t, end: t + 55 * 60e3, dayIdx: idx, sim: true, items: day.items.filter(it => it.unit !== 'sec').map((it, k) => ({ exId: it.exId, sets: Array.from({ length: it.sets }, (_, j) => ({ done: true, w: 1, r: it.repMax, rpe: 8, t: t + (k * 4 + j) * 60e3 })) })) };
  }

  /** Weighted recovery (0–100) of a workout's target muscles at time t. */
  function readinessFor(day, fat) {
    const v = F().dayMuscles(day); let num = 0, den = 0, worst = 100, worstM = null; const parts = [];
    for (const m in v) {
      const w = v[m] * v[m]; const rec = 100 - (fat[m] || 0); num += w * rec; den += w;
      if (v[m] >= 0.6) { parts.push({ m, rec, w: v[m] }); if (rec < worst) { worst = rec; worstM = m; } }
    }
    parts.sort((a, b) => b.w - a.w);
    return { score: den ? num / den : 100, worst, worstM, parts };
  }

  function compute(st) {
    const p = st.profile, plan = st.plan; if (!p || !plan) return null;
    const now = Date.now(); const today0 = E().startOfDay(now); const dayAt = n => E().addDays(today0, n);
    const key = [today0, Math.floor(now / (30 * 60e3)), st.sessions.length, (st.cardio || []).length, plan.created, plan.seed, JSON.stringify(p.days), p.perWeek, p.smartSched, p.cardioTarget, p.cardioFocus, p.cardioSport, JSON.stringify([p.rec, p.soreNow]), (st.deload || {}).end, p.experience, (st.health || {}).at, (st.cardio || []).slice(-12).map(c => c.id + c.min + (c.rpe || '') + (c.feel || '') + (c.seg ? 's' : '') + (c.hrAvg || '')).join(), (st.sessions.slice(-1)[0] || {}).id, JSON.stringify(p.pain || 0), p.hrMax, p.hrMaxObs, plan.days.map(d => d.items.map(i => i.exId + i.sets).join()).join()].join('|');
    if (cache.key === key) return cache.val;

    const avail = new Set(p.days || []);
    const perWeek = Math.min(p.perWeek || avail.size, avail.size || 7);
    const maxConsec = p.experience === 'beginner' ? 2 : 3;
    const nT = plan.days.length;
    const real = st.sessions.filter(s => !s.addon && !s.oneoff);
    const liftDays = new Set(real.map(s => E().startOfDay(s.date)));
    const lastDone = {}; real.forEach(s => { if (s.dayIdx != null) lastDone[s.dayIdx] = Math.max(lastDone[s.dayIdx] || 0, s.date); });
    const lastIdx = (() => { const r = real.filter(s => s.dayIdx != null).sort((a, b) => b.date - a.date)[0]; return r ? r.dayIdx : null; })();

    function run(cardioPlan) {
      const sim = st.sessions.slice(); const simCardio = (st.cardio || []).slice();
      cardioPlan.forEach(c => simCardio.push({ type: c.s.type, start: c.t, end: c.t + c.s.min * 60e3, min: c.s.min, rpe: c.s.rpe, style: c.s.style, sim: true }));
      const ld = Object.assign({}, lastDone); let prevIdx = lastIdx; const liftSet = new Set(liftDays);
      const days = [];
      const remainAvailCount = kk => { let n = 0; const wk1 = E().addDays(E().startOfWeek(dayAt(kk)), 7); for (let j = kk; j < 7 && dayAt(j) < wk1; j++) if (avail.has(new Date(dayAt(j)).getDay())) n++; return n; };
      for (let k = 0; k < 7; k++) {
        const d0 = dayAt(k); const dow = new Date(d0).getDay();
        const evalT = k === 0 ? Math.max(now, d0 + 7 * H) : d0 + 17.5 * H;
        const wk0 = E().startOfWeek(d0); const wk1 = E().addDays(wk0, 7);
        const doneThisWeek = [...liftSet].filter(t => t >= wk0 && t < wk1 && t < dayAt(k + 1)).length;
        const entry = { t: d0, dow, k, cardio: false }; const cp = cardioPlan.find(c => c.k === k); if (cp) { entry.cardio = true; entry.session = cp.s; entry.cardioType = cp.s.type; }
        if (k === 0 && liftDays.has(today0)) { entry.kind = 'done'; entry.reason = 'Workout done today'; days.push(entry); continue; }
        if (!avail.has(dow)) { entry.kind = 'rest'; entry.reason = 'Not a training day for you'; days.push(entry); continue; }
        // remaining availability this week (including today)
        let remainAvail = 0; for (let j = k; j < 7 && dayAt(j) < wk1; j++) if (avail.has(new Date(dayAt(j)).getDay())) remainAvail++;
        const need = perWeek - doneThisWeek;
        if (need <= 0) { entry.kind = 'rest'; entry.reason = 'Weekly target of ' + perWeek + ' already reached'; days.push(entry); continue; }
        let consec = 0; for (let j = 1; j <= maxConsec; j++) if (liftSet.has(E().addDays(d0, -j))) consec++; else break;
        if (consec >= maxConsec) { entry.kind = 'rest'; entry.reason = consec + ' lifting days in a row — recovery day'; days.push(entry); continue; }
        const l48 = window.Recovery.load48(Object.assign({}, st, { sessions: sim, cardio: simCardio }), evalT);
        // Whole-body readiness gate (today only — sleep/HRV for future days aren't known yet)
        if (k === 0) {
          const sys = E().readiness(st.health, { load48: l48 }).score;
          if (sys < 45 && remainAvailCount(k) > need) { entry.kind = 'rest'; entry.reason = 'Whole-body readiness is low (' + sys + ') — recovery day; your lifts move later in the week'; days.push(entry); continue; }
        }
        const fat = E().muscleFatigue(sim, evalT, st.health, simCardio, p, { load48: l48 });
        const order = [...Array(nT).keys()].sort((x, y) => (ld[x] || 0) - (ld[y] || 0));
        const evals = order.map(i => Object.assign({ i }, readinessFor(plan.days[i], fat)));
        const okFn = r => r.worst >= 72 && r.score >= 80;
        const must = remainAvail <= need;
        // rotation first: the workout waiting longest whose muscles are ready (never the same one twice in a row)
        let best = evals.find(r => okFn(r) && (r.i !== prevIdx || nT === 1));
        const ok = !!best;
        if (!best) best = evals.slice().sort((x, y) => (y.score * 0.6 + y.worst * 0.4 - (y.i === prevIdx && nT > 1 ? 25 : 0)) - (x.score * 0.6 + x.worst * 0.4 - (x.i === prevIdx && nT > 1 ? 25 : 0)))[0];
        if (!must && !ok) { entry.kind = 'rest'; entry.reason = 'Waiting for ' + F().mLabel(best.worstM || 'quadriceps') + ' to recover (' + Math.round(best.worst) + '%)'; entry.alt = best.i; days.push(entry); continue; }
        entry.kind = 'lift'; entry.idx = best.i; entry.recovery = Math.round(best.score); entry.worst = Math.round(best.worst);
        entry.parts = best.parts.slice(0, 3).map(x => ({ m: x.m, rec: Math.round(x.rec) }));
        entry.reason = (ok ? '' : 'Needed to hit ' + perWeek + '/week — ') + entry.parts.map(x => F().mLabel(x.m) + ' ' + x.rec + '%').join(' · ') + ' recovered';
        entry.forced = !ok;
        days.push(entry);
        sim.push(synthSession(plan.days[best.i], evalT, best.i)); ld[best.i] = evalT; prevIdx = best.i; liftSet.add(d0);
      }
      return days;
    }

    // pass 1: lifting without future cardio → choose cardio days and session types → pass 2 with cardio included
    let days = run([]);
    const nC = p.cardioTarget || 0; const K = window.Coach; let blocked = null;
    if (nC) {
      const wk0 = E().startOfWeek(now), wkEnd = E().addDays(wk0, 7); const counted = (st.cardio || []).filter(c => K.countsToTarget(c, p));
      const doneWk = counted.filter(c => c.start >= wk0); const doneToday = counted.some(c => c.start >= today0); const sport = K.sportOf(st);
      const vLeg = i => { const v = F().dayMuscles(plan.days[i]); return (v.quadriceps || 0) + (v.hamstrings || 0) + (v.glutes || 0) > 1.4; };
      const legK = (D, k) => { const d = D[k]; if (!d) return false; if (d.kind === 'lift') return vLeg(d.idx); if (d.kind === 'done') return real.some(s => s.date >= today0 && s.dayIdx != null && plan.days[s.dayIdx] && vLeg(s.dayIdx)); return false; };
      const yest = E().addDays(today0, -1); const legYest = real.some(s => s.date >= yest && s.date < today0 && s.dayIdx != null && plan.days[s.dayIdx] && vLeg(s.dayIdx));
      const hardYest = counted.some(c => c.start >= yest && c.start < today0 && K.isHard(c, st));
      const sys = E().readiness(st.health, { load48: window.Recovery.load48(st, now) }).score; const legSore = p.soreNow && p.soreNow.t >= today0 && K.LEGS.some(m => p.soreNow.m[m] >= 2);
      // which days: rest days first, not right before legs
      const cand = days.filter(d => !(d.k === 0 && doneToday)).map(d => ({ k: d.k, t: d.t, s: (d.kind === 'rest' ? 10 : 2) - (legK(days, d.k + 1) ? 5 : 0) - (legK(days, d.k) ? 3 : 0) - (d.k === 0 && new Date(now).getHours() >= 21 ? 20 : 0) })).sort((a, b) => b.s - a.s || a.k - b.k);
      let needThis = Math.max(0, nC - doneWk.length), needNext = nC; const picks = [[], []]; const taken = new Set();
      // spread out: prefer days not next to one already chosen
      const choose = (w, n) => { while (n > 0) { const c = cand.filter(x => (x.t < wkEnd) === (w === 0) && !taken.has(x.k)).map(x => ({ x, s: x.s - (taken.has(x.k - 1) || taken.has(x.k + 1) ? 3 : 0) })).sort((a, b) => b.s - a.s || a.x.k - b.x.k)[0]; if (!c || c.s < -10) return; taken.add(c.x.k); picks[w].push(c.x.k); n--; } };
      choose(0, needThis); choose(1, Math.round(needNext * days.filter(d => d.t >= wkEnd).length / 7)); // only part of next week is visible
      blocked = K.gate(st);
      const ctx = (D, k, kind, hard) => { let v = 5; if (legK(D, k + 1)) v -= 9; if (legK(D, k)) v -= 6; if (k === 0 ? legYest : legK(D, k - 1)) v -= 3; if (D[k].kind === 'rest') v += 2; if (hard.has(k - 1) || hard.has(k + 1) || (k === 0 && hardYest)) v -= 7; if (k === 0 && (sys < 60 || legSore)) v -= 9; if (kind === 'long' && [0, 6].includes(D[k].dow)) v += 2; return v; };
      const assign = D => {
        const out = []; const hard = new Set();
        [[0, doneWk], [1, []]].forEach(([w, done]) => {
          const kinds = K.weekKinds(st, picks[w].length, done); const free = picks[w].slice();
          kinds.sort((a, b) => ['long', 'intervals', 'tempo', 'easy'].indexOf(a) - ['long', 'intervals', 'tempo', 'easy'].indexOf(b)).forEach(kind => {
            let kd = kind; let best = free.slice().sort((a, b) => (K.hardKind(kd) ? ctx(D, b, kd, hard) - ctx(D, a, kd, hard) : a - b))[0]; let why = null;
            if (K.hardKind(kd) && blocked) { why = blocked; kd = 'easy'; } else if (K.hardKind(kd) && ctx(D, best, kd, hard) < 0) { why = 'too close to a leg workout or another hard day'; kd = 'easy'; }
            if (K.hardKind(kd)) hard.add(best); free.splice(free.indexOf(best), 1);
            const s = K.make(st, kd, sport); if (why) s.why = why; out.push({ k: best, t: best === 0 ? Math.max(now + H, dayAt(0) + 7.5 * H) : dayAt(best) + 7.5 * H, s });
          });
        });
        return out;
      };
      let cardioPlan = [], sig = '';
      for (let it = 0; it < 3; it++) { cardioPlan = assign(days); const g = cardioPlan.map(c => c.k + c.s.kind).sort().join(); if (g === sig) break; sig = g; days = run(cardioPlan); }
      // lifting may have moved in response: never leave a hard session the day before legs
      for (let it = 0, fixed = true; fixed && it < 5; it++) {
        fixed = false; cardioPlan.forEach(c => { if (K.hardKind(c.s.kind) && legK(days, c.k + 1)) { c.s = Object.assign(K.make(st, 'easy', sport), { why: 'leg workout the next day' }); fixed = true; } });
        if (fixed) days = run(cardioPlan);
      }
    }
    const val = { days, perWeek, today: days[0], next: days.find(d => d.kind === 'lift' && d.k > 0) || null, cardioDows: days.filter(d => d.cardio).map(d => d.dow), cardioBlocked: blocked };
    cache = { key, val };
    return val;
  }

  window.Schedule = { compute, invalidate: () => { cache.key = ''; } };
})();
