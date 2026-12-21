/* Forge — v1.12: learns your recovery speed (morning check-in + lifting performance), flags sudden cardio jumps,
   and plans cardio by session type around leg days. Logic only; the screens are in coachui.js. */
(function () {
  'use strict';
  const E = window.Engine, N = window.Energy, CL = window.CardioLoad; const H = 36e5, DAY = 864e5;
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x)); const r5 = x => Math.round(x / 5) * 5, f5 = x => Math.floor(x / 5) * 5;
  const med = a => { const v = a.slice().sort((x, y) => x - y); return v.length ? v[Math.floor(v.length / 2)] : null; };
  const LEGS = ['quadriceps', 'hamstrings', 'glutes', 'calves'];

  // =====================================================================
  // PERSONAL RECOVERY SPEED  (profile.rec = { mul:{muscle:×}, all:×, n:{muscle:count} };  × > 1 = slower than typical)
  // =====================================================================
  const LO = 0.75, HI = 1.35;
  const rec = p => { p.rec = p.rec || {}; p.rec.mul = p.rec.mul || {}; p.rec.n = p.rec.n || {}; p.rec.all = p.rec.all || 1; return p.rec; };
  const speed = (p, m) => (p && p.rec ? clamp(((p.rec.mul || {})[m] || 1) * (p.rec.all || 1), 0.7, 1.45) : 1);
  /** err > 0: less recovered than the model expected. Small steps: one odd morning shouldn't move the plan. */
  function learn(p, m, err, step) { const R = rec(p); R.mul[m] = clamp((R.mul[m] || 1) * Math.exp(step * clamp(err, -2, 2)), LO, HI); R.n[m] = (R.n[m] || 0) + 1; }

  const detail = (st, t) => E.muscleFatigue(st.sessions, t || Date.now(), st.health, st.cardio, st.profile, { load48: window.Recovery.load48(st, t), detail: true, raw: true });
  const expected = slow => clamp(slow / 13, 0, 3);     // structural fatigue % → soreness level the model expects (0–3)

  /** What the model expected before today's/last night's training. Soreness needs most of a day to show up, so muscles
      loaded in the last 16 h are asked about but never learned from. */
  function morning(st) {
    const cut = Date.now() - 16 * H; const all = detail(st).slow;
    const old = detail(Object.assign({}, st, { sessions: st.sessions.filter(s => (s.end || s.date) < cut), cardio: (st.cardio || []).filter(c => (c.end || c.start) < cut) })).slow;
    const recent = {}; Object.keys(all).forEach(m => { recent[m] = all[m] - old[m] > 5; }); return { all, old, recent };
  }
  /** Muscles worth asking about this morning. */
  function askList(st) {
    const ends = st.sessions.map(s => s.end || s.date).concat((st.cardio || []).map(c => c.end || c.start)).filter(t => t > Date.now() - 96 * H && t < E.startOfDay(Date.now()) + 4 * H);
    if (!ends.length) return [];
    const d = morning(st); return Object.keys(d.old).filter(m => m !== 'neck' && d.old[m] >= 8).sort((a, b) => d.old[b] - d.old[a]).slice(0, 6);
  }
  const today = st => (st.checkins || []).find(c => E.startOfDay(c.t) === E.startOfDay(Date.now()));
  function checkin(st, levels) {
    const p = st.profile; const R = rec(p); st.checkins = st.checkins || []; const old = today(st); const d = old ? { old: old.exp, recent: old.recent } : morning(st);
    if (old) { // answer changed: take back exactly what this morning's first answer taught
      Object.keys(old.did).forEach(m => { R.mul[m] = (R.mul[m] || 1) / old.did[m]; R.n[m] = Math.max(0, (R.n[m] || 1) - 1); }); R.all /= old.didAll || 1; st.checkins = st.checkins.filter(c => c !== old);
    }
    const did = {}, errs = []; let didAll = 1;
    Object.keys(levels).forEach(m => {
      const lvl = levels[m]; if (lvl == null || !(m in d.old) || d.recent[m]) return; if (lvl === 0 && d.old[m] < 10) return; // "fine" when we expected fine teaches nothing
      const raw = lvl - expected(d.old[m]); const err = Math.sign(raw) * Math.max(0, Math.abs(raw) - 0.25); // four coarse answers: a near match is a match
      errs.push(err); const b = R.mul[m] || 1; learn(p, m, err, 0.1); did[m] = R.mul[m] / b;
    });
    if (errs.length >= 2) { const b = R.all; R.all = clamp(b * Math.exp(0.015 * errs.reduce((a, x) => a + x, 0) / errs.length), 0.88, 1.15); didAll = R.all / b; }
    st.checkins.push({ t: Date.now(), m: levels, exp: d.old, recent: d.recent, did, didAll }); st.checkins = st.checkins.slice(-60); st.checkins.slice(0, -2).forEach(c => { delete c.exp; delete c.recent; });
    p.soreNow = { t: Date.now(), m: Object.fromEntries(Object.entries(levels).filter(x => x[1] >= 2)) };
  }
  /** Second, more objective signal: did you beat or miss your target on a muscle the model said was still tired? */
  function learnFromSession(st, session) {
    if (session.addon || session.oneoff || session.deload) return [];
    const p = st.profile; const d = detail(st, session.date); const goalRir = (E.GOALS[p.goal] || {}).rir || 2; const by = {};
    session.items.forEach(it => {
      const e = E.ex(it.exId); if (!e || it.eased || it.unit === 'sec' || !it.rec || !it.rec.r) return;
      if (E.exHistory(st.sessions.filter(s => s.id !== session.id), it.exId).length < 3) return;   // target itself must be trustworthy
      const s = it.sets.find(x => x.done && (it.rec.w == null || !(x.w > 0) || Math.abs(x.w - it.rec.w) < 0.01)); if (!s) return;
      const rir = s.rpe ? 10 - s.rpe : null; const diff = rir != null ? (s.r + rir) - (it.rec.r + goalRir) : Math.min(0, s.r - it.rec.r); // unrated sets can only show a miss
      const m = e.pm[0]; if ((d.slow[m] || 0) < 12) return; (by[m] = by[m] || []).push(diff);
    });
    const out = []; Object.keys(by).forEach(m => { const x = by[m].reduce((a, b) => a + b, 0) / by[m].length; const err = x <= -2 ? 1.5 : x <= -1 ? 0.7 : x >= 2 ? -1.2 : 0; if (err) { learn(p, m, err, 0.05); out.push(m); } });
    return out;
  }

  // =====================================================================
  // CARDIO HISTORY, JUMPS
  // =====================================================================
  const KIND = t => (t === 'run' || t === 'run_tread' ? 'run' : t === 'walk' || t === 'hike' ? 'walk' : t.startsWith('cycle') ? 'cycle' : t);
  const KL = { run: 'running', cycle: 'cycling', row: 'rowing', swim: 'swimming', elliptical: 'elliptical', stairs: 'stair climbing', hiit: 'HIIT', sport: 'sport', walk: 'walking & hiking' };
  const NOTPLAN = ['walk', 'yoga', 'other'];
  const countsToTarget = (c, p) => !NOTPLAN.includes(KIND(c.type)) || (p.cardioSport && KIND(p.cardioSport) === KIND(c.type));
  const metric = (list, c) => (c.distKm && list.every(x => x.distKm) ? 'distKm' : 'min');

  /** Sudden jumps: [{ key, kind, sev, title, text }] */
  function jumps(st, now) {
    now = now || Date.now(); const out = []; const by = {};
    (st.cardio || []).filter(c => c.start > now - 42 * DAY && c.start <= now && !['yoga', 'other', 'hiit'].includes(c.type)).forEach(c => { const k = KIND(c.type); (by[k] = by[k] || []).push(c); });
    const u = window.F && window.F.u ? window.F.u() : 'kg'; const fmt = (v, m) => (m === 'min' ? Math.round(v) + ' min' : (u === 'lb' ? v / 1.609 : v).toFixed(1) + (u === 'lb' ? ' mi' : ' km'));
    for (const k in by) {
      if (k === 'walk') continue; const L = by[k].sort((a, b) => a.start - b.start);
      // one session vs the longest of the previous 30 days
      L.filter(c => c.start > now - 3 * DAY).forEach(c => {
        const prev = L.filter(x => x.start < c.start && x.start > c.start - 30 * DAY); if (prev.length < 3) return;
        const m = metric(prev.concat(c), c); const mx = Math.max(...prev.map(x => x[m])); const up = c[m] / mx - 1;
        if (k === 'run' ? up > 0.1 && c.min >= 20 : up > 0.4 && c.min >= 40) out.push({ key: 's' + c.id, kind: k, sev: up > 0.3 ? 2 : 1, pct: Math.round(up * 100), title: 'Big jump in ' + KL[k], text: fmt(c[m], m) + ' is ' + Math.round(up * 100) + '% more than your longest in the last 30 days (' + fmt(mx, m) + '). Keep the next few days easy.' });
      });
      // rolling week vs the average of the weeks before it
      const wk = i => L.filter(c => c.start > now - (i + 1) * 7 * DAY && c.start <= now - i * 7 * DAY).reduce((a, c) => a + c.min, 0); const cur = wk(0); const prev = [1, 2, 3, 4].map(wk); const act = prev.filter(x => x > 0).length;
      if (act >= 2) { const avg = prev.reduce((a, b) => a + b, 0) / 4; if (cur > avg * 1.5 && cur - avg >= 40) out.push({ key: 'w' + k + E.startOfWeek(now), kind: k, sev: cur > avg * 2 ? 2 : 1, weekly: true, pct: Math.round((cur / avg - 1) * 100), title: 'A lot more ' + KL[k] + ' than usual', text: Math.round(cur) + ' min in 7 days, against about ' + Math.round(avg) + ' min a week over the last month. Hold or cut back this week.' }); }
    }
    return out.sort((a, b) => b.sev - a.sev);
  }
  /** Longest sensible next session for a sport (10% over the last 30 days' longest). */
  function ceiling(st, type) { const k = KIND(type); const L = (st.cardio || []).filter(c => KIND(c.type) === k && c.start > Date.now() - 30 * DAY); if (L.length < 3) return null; const c = L.reduce((a, b) => (b.min > a.min ? b : a)); const m = metric(L, c); return { m, v: Math.max(...L.map(x => x[m])) * 1.1, longest: Math.max(...L.map(x => x[m])) }; }

  // =====================================================================
  // CARDIO SESSION TYPES
  // =====================================================================
  const FOCUS = { easy: { label: 'Easy base', desc: 'Everything at a comfortable pace, with one longer session from 3 a week. Least interference with lifting.' }, balanced: { label: 'Balanced', desc: 'Mostly easy, plus one interval session from 2 a week and one long session from 3 a week.' }, perf: { label: 'Performance', desc: 'Intervals and a long session first, then tempo and easy work. Hardest on your legs.' } };
  const MIX = { easy: n => Array.from({ length: n }, (_, i) => (i === 0 && n >= 3 ? 'long' : 'easy')), balanced: n => (n < 2 ? ['easy'] : n === 2 ? ['intervals', 'easy'] : ['intervals', 'long'].concat(n >= 5 ? ['tempo'] : [], Array(n - (n >= 5 ? 3 : 2)).fill('easy'))), perf: n => ['intervals', 'long', 'tempo'].slice(0, n === 3 ? 2 : Math.min(3, n)).concat(n === 3 ? ['easy'] : Array(Math.max(0, n - 3)).fill('easy')) };
  const KN = { easy: 'Easy', long: 'Long', intervals: 'Intervals', tempo: 'Tempo' };
  const hardKind = k => k !== 'easy';

  function sportOf(st) {
    const p = st.profile; if (p.cardioSport && N.CARDIO[p.cardioSport]) return p.cardioSport;
    const c = {}; (st.cardio || []).filter(x => !NOTPLAN.includes(KIND(x.type)) && x.type !== 'hiit' && x.type !== 'sport').slice(-15).forEach(x => { c[x.type] = (c[x.type] || 0) + 1; });
    return Object.keys(c).sort((a, b) => c[b] - c[a])[0] || 'run';
  }
  function hist(st, type) { const k = KIND(type); const L = (st.cardio || []).filter(c => KIND(c.type) === k && c.start > Date.now() - 42 * DAY); return { n: L.length, med: med(L.map(c => c.min)) || 0, longest: Math.max(0, ...L.filter(c => c.start > Date.now() - 30 * DAY).map(c => c.min)) }; }
  /** Why hard cardio is off the table right now, or null. */
  function gate(st) {
    const p = st.profile; const n28 = (st.cardio || []).filter(c => c.start > Date.now() - 28 * DAY && countsToTarget(c, p)).length;
    if (st.deload && Date.now() < st.deload.end) return 'deload week';
    if (p.pain && LEGS.some(m => p.pain[m] && p.pain[m].lvl === 'injured')) return 'a leg muscle is flagged injured';
    if (jumps(st).length) return 'your cardio just jumped';
    if (n28 < 4) return 'build a base of 4 sessions in a month first';
    return null;
  }
  function make(st, kind, type) {
    const p = st.profile; const h = hist(st, type); const rest = N.hrRest(p, st.health), max = N.hrMax(p); const hr = f => Math.round(rest + f * (max - rest)); const lbl = N.CARDIO[type].label.replace(/ \(.*\)/, '');
    const base = h.n ? h.med : 25; const cap = h.n >= 3 && h.longest ? Math.max(15, h.longest * 1.1) : 45; // never prescribe what we'd then warn about
    let min, rpe, style = null, how, range;
    if (kind === 'long') { min = Math.min(150, Math.max(h.longest * 1.05, base * 1.3, 35)); min = Math.max(15, min > cap ? Math.floor(cap + 1e-6) : f5(min)); rpe = 4; range = [0.5, 0.7]; how = 'One steady block. You should be able to talk in full sentences the whole way.'; }
    else if (kind === 'intervals') {
      let [n, w, r] = h.n < 6 ? [6, 1, 2] : h.n < 14 ? [5, 3, 2] : [4, 4, 3]; let wu = 10; const tot = () => wu + n * w + (n - 1) * r + 5; while (tot() > cap && n > 3) n--; if (tot() > cap) wu = 5; if (tot() > cap) { n = 4; w = 1; r = 1; }
      min = tot(); rpe = 8; style = 'intervals'; range = [0.85, 0.95]; how = wu + ' min easy, then ' + n + ' × ' + w + ' min hard with ' + r + ' min easy between, then 5 min easy. Hard means a few words at most. The heart-rate range applies to the hard parts.';
    }
    else if (kind === 'tempo') { let t = h.n < 14 ? 15 : 20; const wu = cap < 30 ? 5 : 10; t = Math.max(5, Math.min(t, f5(cap - wu - 5))); min = wu + t + 5; rpe = 7; range = [0.75, 0.85]; how = wu + ' min easy, ' + t + ' min comfortably hard, 5 min easy. Short sentences only during the hard block.'; }
    else { min = clamp(r5(base), 15, 60); if (min > cap) min = Math.max(15, f5(cap)); rpe = 3; range = [0.5, 0.7]; how = 'Relaxed the whole way. If you can’t chat, slow down.'; }
    return { kind, type, min: Math.round(min), rpe, style, name: kind === 'intervals' ? lbl + ' intervals' : KN[kind] + ' ' + lbl.toLowerCase(), hr: type === 'swim' ? null : range.map(hr), how, icon: N.CARDIO[type].icon };
  }
  const isHard = (c, st) => { const a = CL.analyse(c, st.profile, st.health); return a.zones[3] + a.zones[4] >= 8 || a.I > 0.8; };
  const classify = (c, st) => { const h = hist(st, c.type); return isHard(c, st) ? 'intervals' : h.n >= 3 && c.min >= 1.25 * h.med ? 'long' : 'easy'; };
  /** Session types still to do this week. */
  function weekKinds(st, need, done) {
    const p = st.profile; const n = p.cardioTarget || 0; const L = MIX[p.cardioFocus || 'balanced'](n);
    done.forEach(c => { let i = L.indexOf(classify(c, st)); if (i < 0 && isHard(c, st)) i = L.indexOf('tempo'); if (i < 0) i = L.lastIndexOf('easy'); if (i < 0) i = L.length - 1; if (i >= 0) L.splice(i, 1); });
    while (L.length > need) L.pop(); while (L.length < need) L.push('easy'); return L;
  }

  window.Coach = { speed, learn, askList, checkin, todayCheckin: today, learnFromSession, expected, detail, jumps, ceiling, KIND, KL, FOCUS, MIX, KN, hardKind, sportOf, make, gate, isHard, weekKinds, countsToTarget, hist, LEGS };
})();
