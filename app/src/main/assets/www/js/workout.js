/* Forge — live workout: set logging, rest timer, watch link (HR, reps, tempo), finishing & rewards. */
(function () {
  'use strict';
  const E = window.Engine, G = window.Game, B = window.Bridge, F = window.F, A = F.actions;
  const S = () => F.S();
  let tick = null, restTick = null, lastHrSave = 0, liveHr = null, liveHrAt = 0;

  // ---------- Start ----------
  F.buildSession = (day, opts) => {
    opts = opts || {};
    const st = S(); const fat = F.fatigue();
    const real = !opts.addon && !opts.oneoff;
    const deload = real && F.deloadActive && F.deloadActive();
    const painNotes = [];
    const src = real && F.applyPain ? F.applyPain(day.items, st, painNotes) : day.items;
    const items = src.map(it => {
      const sug = E.suggest(st.sessions, it, F.u(), st);
      const e = E.ex(it.exId);
      const ps = window.Load && !opts.addon && !opts.oneoff ? window.Load.prescribeSets(st, it, fat) : { sets: it.sets, why: [] };
      let sets = ps.sets; const why = ps.why.slice();
      const pmF = e ? Math.max(...e.pm.map(m => fat[m] || 0)) : 0;
      let adapted = false;
      if (opts.adapt && pmF >= 55 && sets > 2 && !why.some(x => x.includes('recovering'))) { sets -= 1; adapted = true; why.push('−1: adaptive mode'); }
      const lowReady = opts.adapt && F.readiness().score < 55;
      const w = sug.w != null && lowReady ? E.round(sug.w * 0.9, E.increment(e, F.u()) || 1) : sug.w;
      if (deload && sets > 2) { sets = Math.max(2, Math.round(sets * 0.6)); why.push('deload week: fewer sets'); }
      if (it.painSore && sets > 2) { sets--; why.push('−1: ' + it.painSore + ' is sore'); }
      let wD = w; if (wD != null && (deload || it.painSore)) wD = E.round(wD * 0.9, E.increment(e, F.u()) || 1);
      const item = {
        exId: it.exId, repMin: it.repMin, repMax: it.repMax, rest: it.rest, unit: it.unit, alias: it.alias, ss: it.ss || undefined, painNote: it.painNote || undefined, calib: !!sug.calib, basis: sug.basis || null, eased: lowReady || !!it.painSore || undefined, e1rm: sug.e1rm || null, rec: { w, r: sug.r, why }, note: it.unit === 'sec' ? (it.finisher ? 'Conditioning finisher — go hard for the full time.' : 'Timed hold — tap ✓ to start the countdown.') : sug.note,
        sets: Array.from({ length: sets }, () => ({ w: it.unit === 'sec' ? null : wD, r: it.unit === 'sec' ? it.repMax : sug.r, done: false })),
      };
      if (deload && item.rec && item.rec.w != null) { item.rec.w = wD; item.note = 'Deload week — ~10% lighter, fewer sets. Leave 3–4 reps in the tank. ' + (item.note || ''); }
      if (it.painSore && item.rec && item.rec.w != null) { item.rec.w = wD; item.note = it.painSore + ' is flagged sore — eased 10%. Stop if it hurts. ' + (item.note || ''); }
      if (it.painNote) item.note = it.painNote + ' ' + (item.note || '');
      return item;
    });
    if (real && F.addWarmups) F.addWarmups(items, st);
    return { id: 's' + Date.now().toString(36), date: Date.now(), deload: deload || undefined, painNotes: painNotes.length ? painNotes : undefined, title: day.title, dayIdx: opts.dayIdx, planned: !!opts.planned, addon: opts.addon || null, oneoff: !!opts.oneoff, u: F.u(), items, cur: 0, hr: [], rest: null, watch: { reps: 0, tempo: [], peaks: [] }, setStart: Date.now() };
  };

  F.startWorkout = (dayIdx, opts) => {
    const st = S();
    if (st.active) { F.push({ t: 'workout' }); return; }
    const day = st.plan.days[dayIdx];
    st.active = F.buildSession(day, Object.assign({ dayIdx, planned: F.todayIdx() === dayIdx && !F.doneToday() }, opts || {}));
    F.save(true);
    F.push({ t: 'workout' });
    F.resumeWorkout();
    B.vibrate(60);
  };
  A.start = d => F.startWorkout(+d.idx, { adapt: d.adapt === '1' });
  A.resume = () => { F.push({ t: 'workout' }); F.resumeWorkout(); };

  F.resumeWorkout = () => {
    clearInterval(tick);
    tick = setInterval(() => {
      const a = S().active; if (!a) { clearInterval(tick); return; }
      const c = document.getElementById('wk-clock'); if (c) c.textContent = F.clock(Date.now() - a.date);
      const h = document.getElementById('wk-hr'); if (h) { const fresh = liveHr && Date.now() - liveHrAt < 15000; h.classList.toggle('off', !fresh); const v = h.querySelector('.v'); if (v) v.textContent = fresh ? liveHr : '--'; }
    }, 1000);
    if (S().settings.keepAwake) B.keepAwake(true);
    if (S().active) B.call('workout.service', { on: true, title: S().active.title }).catch(() => { }); // keeps timers and watch heart rate alive with the screen off
    if (S().active && S().active.rest) startRestTicker();
    F.syncWatch();
  };
  F.minimizeWorkout = () => { F.UI.stack = F.UI.stack.filter(x => x.t !== 'workout'); F.render(); };
  A.minimize = () => F.minimizeWorkout();

  // ---------- Set editing ----------
  function cur() { const a = S().active; return a && a.items[a.cur]; }
  function curSetIdx(it) { const i = it.sets.findIndex(s => !s.done); return i < 0 ? it.sets.length : i; }
  F.curSetIdx = curSetIdx;
  F.liveHrNow = () => (liveHr && Date.now() - liveHrAt < 15000 ? liveHr : null);

  A.wStep = d => {
    const a = S().active; const it = a.items[+d.i]; const s = it.sets[+d.j]; const e = E.ex(it.exId);
    const inc = E.increment(e, F.u()) || (F.u() === 'lb' ? 5 : 2.5);
    s.w = Math.max(0, E.round((s.w || 0) + (+d.dir) * inc, inc / 2)); s.wEdited = true;
    // propagate to following undone sets
    it.sets.slice(+d.j + 1).forEach(x => { if (!x.done) { x.w = s.w; x.wEdited = true; } });
    F.save(); F.render();
  };
  A.bandStep = d => { const it = S().active.items[+d.i]; const s = it.sets[+d.j]; s.band = Math.max(0, Math.min(F.BANDS.length - 1, (s.band != null ? s.band : 2) + (+d.dir))); it.sets.slice(+d.j + 1).forEach(x => { if (!x.done) x.band = s.band; }); F.save(); F.render(); };
  A.rStep = d => {
    const it = S().active.items[+d.i]; const s = it.sets[+d.j];
    s.r = Math.max(0, (s.r || 0) + (+d.dir)); s.rEdited = true; F.save(); F.render();
  };
  A.wIn = (d, el) => { const it = S().active.items[+d.i]; const v = parseFloat(el.value); it.sets[+d.j].w = isNaN(v) ? null : v; it.sets[+d.j].wEdited = true; it.sets.slice(+d.j + 1).forEach(x => { if (!x.done) { x.w = it.sets[+d.j].w; x.wEdited = true; } }); F.save(); };
  A.rIn = (d, el) => { const it = S().active.items[+d.i]; const v = parseInt(el.value, 10); it.sets[+d.j].r = isNaN(v) ? null : v; it.sets[+d.j].rEdited = true; F.save(); };
  A.rpe = d => { const it = S().active.items[+d.i]; const s = it.sets[+d.j]; s.rpe = s.rpe === +d.v ? null : +d.v; retune(it, +d.j); F.save(); F.render(); };
  A.rir = d => { const it = S().active.items[+d.i]; const s = it.sets[+d.j]; s.rpe = 10 - (+d.v); s.calibrated = true; retune(it, +d.j); if (F.UI.sheet && F.UI.sheet.t === 'rateSet') F.UI.sheet = null; F.save(); F.render(); };
  A.feel = d => { const it = S().active.items[+d.i]; it.feel = it.feel === d.k ? null : d.k; F.save(); F.render(); };
  A.rateLater = d => F.sheet({ t: 'rateSet', i: +d.i, j: +d.j });
  A.logSet = () => { const a = S().active; const it = a.items[a.cur]; const j = curSetIdx(it); if (j >= it.sets.length) return; A.toggleSet({ i: a.cur, j }); };
  A.nextUndone = () => { const a = S().active; const nx = a.items.findIndex((x, k) => k > a.cur && x.sets.some(y => !y.done)); a.cur = nx >= 0 ? nx : a.items.findIndex(x => x.sets.some(y => !y.done)); if (a.cur < 0) a.cur = 0; F.save(); F.render(); F.syncWatch(); const b = document.querySelector('.wk-body'); if (b) b.scrollTop = 0; };
  function retune(it, j) {
    if (!window.Load) return;
    const msg = window.Load.autoregulate(S(), it, j);
    if (msg) { it.note = msg + (it.e1rmLive ? ' (est. 1RM ' + it.e1rmLive + ' ' + F.u() + ')' : ''); F.toast(msg); F.syncWatch(); }
  }

  A.toggleSet = d => {
    const a = S().active; const it = a.items[+d.i]; const s = it.sets[+d.j];
    if (s.done) { s.done = false; delete s.t; F.save(); F.render(); F.syncWatch(); return; }
    if (F.repUnit(it.exId, it) === 'sec') {
      if (hold && hold.i === +d.i && hold.j === +d.j) { const secs = Math.max(1, Math.round((Date.now() - hold.start) / 1000)); clearInterval(hold.timer); hold = null; s.r = secs; s.rEdited = true; completeSet(+d.i, +d.j); return; }
      startHold(+d.i, +d.j, s.r || it.repMax || 30); return;
    }
    completeSet(+d.i, +d.j);
  };

  function completeSet(i, j, fromWatch) {
    const a = S().active; const it = a.items[i]; const s = it.sets[j];
    if (s.w == null && E.ex(it.exId).eq !== 'bodyweight' && E.ex(it.exId).eq !== 'band') s.w = 0;
    if (E.ex(it.exId).eq === 'band' && s.band == null) s.band = 2;
    if (!s.r) s.r = a.watch.reps || it.repMin;
    s.done = true; s.t = Date.now();
    // Heart-rate during the set
    const win = a.hr.filter(x => x[0] >= (a.setStart || a.date) && x[0] <= s.t).map(x => x[1]);
    if (win.length) { s.hrAvg = Math.round(win.reduce((x, y) => x + y, 0) / win.length); s.hrMax = Math.max(...win); }
    s.hrEnd = liveHr && Date.now() - liveHrAt < 15000 ? liveHr : null;
    // Watch motion: tempo + velocity-loss proxy
    if (a.watch.tempo.length >= 2) {
      s.tempo = a.watch.tempo.slice(0, 30);
      const pk = a.watch.peaks; const n = Math.min(2, Math.floor(pk.length / 2));
      if (n >= 1) {
        const first = pk.slice(0, n).reduce((x, y) => x + y, 0) / n; const last = pk.slice(-n).reduce((x, y) => x + y, 0) / n;
        s.vloss = first > 0 ? Math.max(0, Math.min(0.8, 1 - last / first)) : null;
      }
    }
    a.watch = { reps: 0, tempo: [], peaks: [] };
    if (s.r < it.repMin && !s.rpe && !(it.calib && j === 0)) retune(it, j);
    else if (it.calib && j === 0 && !s.rpe && E.noLoad(E.ex(it.exId))) retune(it, j);
    // Live PR check
    const hist = E.exHistory(S().sessions, it.exId);
    if (hist.length && s.w > 0) {
      const prev = Math.max(...hist.map(h => h.best));
      if (E.e1rm(s.w, s.r) > prev * 1.005 && !it.prToast) { it.prToast = true; setTimeout(() => { F.toast('🏆 New PR on ' + E.ex(it.exId).n + '!'); F.confetti(); }, 150); }
    }
    B.vibrate(fromWatch ? 40 : 60);
    const moreHere = it.sets.some(x => !x.done);
    const lastOverall = !moreHere && a.items.slice(i + 1).every(x => x.sets.every(y => y.done)) && a.items.slice(0, i).every(x => x.sets.every(y => y.done));
    if (!moreHere && !lastOverall) { const nx = a.items.findIndex((x, k) => k > i && x.sets.some(y => !y.done)); a.cur = nx >= 0 ? nx : a.items.findIndex(x => x.sets.some(y => !y.done)); }
    let restSec = it.rest;
    if (it.ss && !lastOverall) {
      // Superset: A1 → B1 (short transition) → full rest → A2 → B2 …
      const g = a.items.map((x, k) => k).filter(k => a.items[k].ss === it.ss);
      const dc = k => a.items[k].sets.filter(y => y.done).length; const open = k => a.items[k].sets.some(y => !y.done);
      const nxt = g.slice(g.indexOf(i) + 1).find(k => open(k) && dc(k) < dc(i));
      if (nxt != null) { a.cur = nxt; restSec = Math.min(15, it.rest); }
      else { const first = g.filter(open).sort((x, y) => dc(x) - dc(y))[0]; if (first != null) { a.cur = first; restSec = Math.max(...g.map(k => a.items[k].rest || 60)); } }
    }
    if (!lastOverall) startRest(restSec, { i, j }); else a.rest = null;
    F.save(true); F.render(); F.syncWatch();
    if (!fromWatch) F.snack('Set ' + (j + 1) + ' logged', 'Undo', () => { const a2 = S().active; if (!a2) return; const s2 = a2.items[i].sets[j]; s2.done = false; delete s2.t; a2.rest = null; a2.cur = i; clearInterval(restTick); B.call('rest.clear', {}).catch(() => { }); F.save(true); F.render(); F.syncWatch(); });
    if (lastOverall) setTimeout(() => F.sheet({ t: 'finish' }), 300);
  }

  // ---------- Timed holds ----------
  let hold = null;
  F.hold = () => hold;
  function startHold(i, j, secs) {
    if (hold) clearInterval(hold.timer);
    B.vibrate(40);
    hold = { i, j, start: Date.now(), secs, timer: null };
    hold.timer = setInterval(() => {
      if (!hold) return;
      const left = hold.secs - (Date.now() - hold.start) / 1000;
      const el = document.getElementById('hold-t'); if (el) el.textContent = Math.max(0, Math.ceil(left)) + 's';
      if (left <= 3 && left > 2.75) B.vibrate(30);
      if (left <= 0) { const h = hold; clearInterval(h.timer); hold = null; const s = S().active && S().active.items[h.i] && S().active.items[h.i].sets[h.j]; if (s) { s.r = h.secs; completeSet(h.i, h.j); } }
    }, 250);
    F.render();
  }

  // ---------- Rest timer ----------
  function startRest(sec, from) {
    const a = S().active; a.rest = { until: Date.now() + sec * 1000, total: sec, from, hrStart: liveHr };
    startRestTicker(); notifyRest();
  }
  function notifyRest() {
    const a = S().active; if (!a || !a.rest) return;
    if (S().settings.restNotify !== false) {
      const nx = a.items[a.cur]; const ne = nx && E.ex(nx.exId); const nj = nx ? curSetIdx(nx) : 0; const ns = nx && nx.sets[Math.min(nj, nx.sets.length - 1)];
      const nextTxt = ne ? 'Next: ' + (nx.alias || ne.n) + ' · set ' + (nj + 1) + '/' + nx.sets.length + (ns && ns.w ? ' · ' + F.fmtW(ns.w) + ' ' + a.u : '') + (ns && ns.r ? ' × ' + ns.r : '') : '';
      B.call('rest.show', { until: a.rest.until, title: a.title, next: nextTxt }).catch(() => { });
    }
  }
  function startRestTicker() {
    clearInterval(restTick);
    restTick = setInterval(() => {
      const a = S().active; if (!a || !a.rest) { clearInterval(restTick); return; }
      const left = a.rest.until - Date.now();
      const t = document.getElementById('rest-t'); if (t) t.textContent = F.clock(left);
      const ring = document.getElementById('rest-ring'); if (ring) { const C = 2 * Math.PI * 108; ring.style.strokeDashoffset = String(C * (1 - Math.max(0, left) / (a.rest.total * 1000))); }
      // HR recovery at 60 s
      if (a.rest.hrStart && !a.rest.hrr && Date.now() - (a.rest.until - a.rest.total * 1000) >= 60000 && liveHr) {
        a.rest.hrr = a.rest.hrStart - liveHr;
        const f = a.rest.from; const s = a.items[f.i] && a.items[f.i].sets[f.j]; if (s) s.hrr = a.rest.hrr;
      }
      if (left <= 0) endRest(true);
    }, 250);
  }
  function endRest(auto) {
    const a = S().active; if (!a || !a.rest) return;
    a.rest = null; a.setStart = Date.now(); clearInterval(restTick);
    if (!auto) B.call('rest.clear', {}).catch(() => { });
    if (auto && S().settings.restVibrate) B.vibrate(450);
    F.save(); F.render(); F.syncWatch();
    // Interval programs (Tabata etc.): roll straight into the next timed set
    if (auto && a.interval) {
      const it = a.items[a.cur]; const j = it ? it.sets.findIndex(x => !x.done) : -1;
      if (it && j >= 0 && F.repUnit(it.exId, it) === 'sec') startHold(a.cur, j, it.sets[j].r || it.repMax || 20);
    }
  }
  A.skipRest = () => endRest(false);
  A.addRest = d => { const a = S().active; if (a.rest) { a.rest.until += (+d.s) * 1000; a.rest.total += (+d.s); notifyRest(); F.save(); F.render(); } };

  // ---------- Exercise navigation & edits ----------
  A.curEx = d => { const a = S().active; a.cur = +d.i; F.UI.sheet = null; F.save(); F.render(); F.syncWatch(); const b = document.querySelector('.wk-body'); if (b) b.scrollTop = 0; };
  A.nextEx = d => { const a = S().active; a.cur = Math.max(0, Math.min(a.items.length - 1, a.cur + (+d.dir))); F.save(); F.render(); F.syncWatch(); const b = document.querySelector('.wk-body'); if (b) b.scrollTop = 0; };
  A.addSet = () => { const it = cur(); const last = it.sets[it.sets.length - 1] || {}; it.sets.push({ w: last.w, r: last.r || it.repMin, done: false }); F.save(); F.render(); };
  A.delSet = () => { const it = cur(); const i = it.sets.map(s => s.done).lastIndexOf(false); if (i >= 0 && it.sets.length > 1) it.sets.splice(i, 1); F.save(); F.render(); };
  A.wkList = () => F.sheet({ t: 'wkList' });
  A.wkSwap = () => F.sheet({ t: 'swap', mode: 'workout', i: S().active.cur });
  A.wkAdd = () => F.sheet({ t: 'pick', mode: 'workout' });

  // ---------- Watch link ----------
  F.syncWatch = () => {
    const a = S().active;
    if (!a) { B.call('watch.send', { phase: 'idle' }).catch(() => { }); return; }
    const it = a.items[a.cur]; const e = it && E.ex(it.exId); const j = it ? curSetIdx(it) : 0; const s = it && it.sets[Math.min(j, it.sets.length - 1)];
    const next = a.rest ? a.items[a.cur] : null;
    B.call('watch.send', {
      phase: a.rest ? 'rest' : 'work', title: a.title,
      ex: e ? e.n : '', set: Math.min(j + 1, it ? it.sets.length : 1), sets: it ? it.sets.length : 0,
      w: s ? s.w : null, r: s ? s.r : null, unit: a.u + (e && E.implCount(e) === 2 ? ' ea' : ''), restEnd: a.rest ? a.rest.until : 0,
      nextEx: next && E.ex(next.exId) ? E.ex(next.exId).n : '', started: a.date,
      exIdx: a.cur + 1, exCount: a.items.length,
    }).catch(() => { });
  };

  B.on('watch', msg => {
    const a = S().active; if (!msg) return;
    if (msg.type === 'hr') {
      liveHr = msg.bpm; liveHrAt = Date.now();
      if (a && (msg.t || Date.now()) - lastHrSave >= 2000) { a.hr.push([msg.t || Date.now(), msg.bpm]); lastHrSave = msg.t || Date.now(); if (a.hr.length % 15 === 0) F.save(); }
      const h = document.getElementById('wk-hr'); if (h) { h.classList.remove('off'); const v = h.querySelector('.v'); if (v) v.textContent = msg.bpm; }
      const rh = document.getElementById('rest-hr'); if (rh && window.Signals) rh.textContent = window.Signals.restText(a, msg.bpm, S());
    } else if (msg.type === 'hrb' && msg.s) { // readings the watch stored while it couldn't reach the phone
      const st = S(); const last = st.sessions[st.sessions.length - 1]; const from = msg.s[0] && msg.s[0][0]; const tgt = a && from >= a.date - 5000 ? a : last && from >= last.date - 5000 && from <= last.end + 5000 ? last : null;
      if (tgt) { tgt.hr = window.Signals.mergeHr(tgt.hr, msg.s.filter(x => x[0] >= tgt.date - 5000 && (!tgt.end || x[0] <= tgt.end + 90e3))); window.Signals.attachSets(tgt); if (tgt !== a) { tgt.hrSource = 'watch'; tgt.energy = window.Energy.strengthEnergy(tgt, st); } F.save(); }
    } else if (msg.type === 'rep' && a && !a.rest) {
      { const ci = a.items[a.cur]; if (ci && F.repUnit(ci.exId, ci) === 'sec') return; } // timed holds: motion isn't reps
      a.watch.reps = msg.n; if (msg.dur) a.watch.tempo.push(msg.dur); if (msg.peak) a.watch.peaks.push(msg.peak);
      const it = a.items[a.cur]; const j = curSetIdx(it);
      if (it.sets[j] && !it.sets[j].rEdited) it.sets[j].r = msg.n;
      const box = document.getElementById('wk-reps'); if (box) box.textContent = msg.n;
      const inp = document.querySelector('[data-rin="' + a.cur + '-' + j + '"]'); if (inp && !it.sets[j].rEdited) inp.value = msg.n;
    } else if (msg.type === 'setDone' && a) {
      const it = a.items[a.cur]; const j = curSetIdx(it);
      if (msg.reps != null && it.sets[j] && F.repUnit(it.exId, it) !== 'sec') { it.sets[j].r = msg.reps; it.sets[j].rEdited = true; }
      if (it.sets[j]) completeSet(a.cur, j, true);
    } else if (msg.type === 'skipRest' && a) { endRest(false); }
    else if (msg.type === 'hello') { F.syncWatch(); }
  });

  // ---------- Finish ----------
  A.finishAsk = () => F.sheet({ t: 'finish' });
  A.discard = () => {
    if (!confirm('Discard this workout? Nothing will be saved.')) return;
    if (hold) { clearInterval(hold.timer); hold = null; } B.call('rest.clear', {}).catch(() => { }); B.call('workout.service', { on: false }).catch(() => { }); const st = S(); st.active = null; F.save(true); clearInterval(tick); clearInterval(restTick); B.keepAwake(false); F.syncWatch();
    F.UI.stack = []; F.UI.sheet = null; F.render();
  };
  A.finish = async () => {
    const st = S(); const a = st.active; if (!a) return;
    clearInterval(tick); clearInterval(restTick); B.keepAwake(false); if (hold) { clearInterval(hold.timer); hold = null; }
    B.call('workout.service', { on: false }).catch(() => { });
    a.end = Date.now(); a.rest = null;
    // keep only exercises with done sets
    a.items = a.items.filter(it => it.sets.some(s => s.done)).map(it => ({ exId: it.exId, repMin: it.repMin, repMax: it.repMax, rest: it.rest, unit: it.unit, alias: it.alias, feel: it.feel || null, rec: it.rec && it.rec.r ? { w: it.rec.w != null ? it.rec.w : null, r: it.rec.r } : undefined, eased: it.eased || undefined, sets: it.sets.filter(s => s.done).map(s => { const o = Object.assign({}, s); delete o.rEdited; return o; }) }));
    const session = { id: a.id, date: a.date, end: a.end, deload: a.deload, title: a.title, dayIdx: a.dayIdx, planned: a.planned, addon: a.addon, oneoff: a.oneoff || undefined, u: a.u, items: a.items, hr: a.hr, hrSource: a.hr.length ? 'watch' : null, synced: {} };
    if (!session.items.length) { st.active = null; F.save(true); F.UI.stack = []; F.UI.sheet = null; F.render(); F.syncWatch(); F.toast('No sets logged — workout discarded'); return; }
    session.prs = E.detectPRs(st.sessions, session);
    session.energy = window.Energy.strengthEnergy(session, st);
    if (a.addon) { const pr = st.addons[a.addon.prog] = st.addons[a.addon.prog] || { done: [] }; if (!pr.done.includes(a.addon.idx)) pr.done.push(a.addon.idx); pr.last = Date.now(); const ap = (window.ADDONS || []).find(x => x.id === a.addon.prog); if (ap && ap.adapt) session.ladder = ap.adapt(session); }
    const before = G.levelOf(st.game.xp).level;
    const xp = G.sessionXp(session, session.prs, session.planned);
    session.xp = xp.total; session.xpLines = xp.lines;
    st.game.xp += xp.total;
    session.learned = window.Coach ? window.Coach.learnFromSession(st, session) : []; // before it joins the history
    st.sessions.push(session); st.active = null; B.call('rest.clear', {}).catch(() => { });
    G.addMuscleXp(st, session);
    if (F.checkSkills) session.skills = F.checkSkills(st).map(x => x.l.id + ':' + x.i);
    session.newAch = G.checkAchievements(st, session).map(x => x.id);
    session.quests = G.claimQuests(st).map(q => q.id);
    const after = G.levelOf(st.game.xp).level;
    // clear 'new' flags on exercises just done, then rotate anything that has run its course
    if (st.plan) st.plan.days.forEach(d => d.items.forEach(it => { if (it.isNew && session.items.some(x => x.exId === it.exId && x.sets.some(y => y.done))) delete it.isNew; }));
    if (!a.addon && !a.oneoff && F.rotate) setTimeout(() => F.rotate(), 2600);
    F.save(true); F.syncWatch();
    F.UI.stack = [{ t: 'summary', id: session.id }]; F.UI.sheet = null; F.render();
    setTimeout(() => { if (after > before) F.levelUp(after); else F.confetti(); }, 350);
    // integrations
    const res = await F.syncSession(session, S().settings.autoStrava ? 'all' : 'hc');
    if (res.hc || res.strava) { G.checkAchievements(S(), session).forEach(a2 => { session.newAch.push(a2.id); }); F.save(); }
    if (res.hcErr) F.toast('Samsung Health: ' + res.hcErr);
    if (res.stravaErr) F.toast('Strava: ' + res.stravaErr);
    F.render();
  };
  A.syncNow = async d => {
    const s = S().sessions.find(x => x.id === d.id); if (!s) return;
    F.toast('Syncing…');
    const r = await F.syncSession(s, d.which);
    G.checkAchievements(S(), s); F.save();
    F.toast(r.hc || r.strava ? 'Synced ✓' : (r.hcErr || r.stravaErr || 'Nothing to sync'));
    F.render();
  };
})();
