/* Forge — weight prescription.
   1) First time on an exercise: estimate from your own related lifts (strength transfer between exercises),
      or from bodyweight × strength standards × experience × sex. Deliberately conservative (≈4 reps in reserve).
   2) Calibration: rate the first set ("how many more reps could you do?") → remaining sets re-set to the exact target.
   3) After that: estimated 1-rep max (e1RM) from recent sessions (reps + reps-in-reserve, recency-weighted,
      detraining-adjusted) → weight for today's target reps at the goal's target effort, with progressive overload.
   4) In-session autoregulation: every rated set re-tunes the following sets. */
(function () {
  'use strict';
  const E = () => window.Engine;
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const DAY = 864e5;

  // Epley with reps-in-reserve: e1RM = w · (1 + (reps + RIR) / 30)
  const e1rm = (w, r, rir) => (w > 0 && r > 0) ? w * (1 + Math.min(r + (rir || 0), 20) / 30) : 0;
  const weightFor = (oneRm, reps, rir) => oneRm / (1 + Math.min(reps + rir, 20) / 30);
  const rirOf = s => s.rpe ? clamp(10 - s.rpe, 0, 6) : s.vloss != null ? clamp(10 - E().estRpeFromVloss(s.vloss), 0, 4) : null;

  // Load relative to a barbell for the same movement (per hand for dumbbells/kettlebells).
  const EQF = { barbell: 1, ezbar: 0.95, machine: 0.95, cable: 0.75, dumbbell: 0.42, kettlebell: 0.38 };
  const MIN = { kg: { barbell: 20, ezbar: 10, dumbbell: 2, kettlebell: 8, cable: 5, machine: 10 }, lb: { barbell: 45, ezbar: 20, dumbbell: 5, kettlebell: 18, cable: 10, machine: 20 } };

  /** Movement "family" + bodyweight ratio of an intermediate man's barbell-equivalent 1RM. */
  function standard(e) {
    const n = e.n.toLowerCase(); const has = (...k) => k.some(x => n.includes(x)); const pm = e.pm[0];
    if (has('leg press')) return { fam: 'legpress', r: 2.0, lower: 1 };
    if (has('hack squat')) return { fam: 'hack', r: 1.2, lower: 1 };
    if (has('front squat', 'goblet')) return { fam: 'frontsquat', r: 1.0, lower: 1 };
    if (e.pat === 'squat') return { fam: 'squat', r: 1.25, lower: 1 };
    if (has('romanian', 'stiff', 'good morning')) return { fam: 'rdl', r: 1.1, lower: 1 };
    if (has('hip thrust', 'glute bridge')) return { fam: 'thrust', r: 1.5, lower: 1 };
    if (has('swing')) return { fam: 'swing', r: 0.45, lower: 1 };
    if (e.pat === 'hinge') return { fam: 'deadlift', r: 1.5, lower: 1 };
    if (e.pat === 'lunge') return { fam: 'lunge', r: 0.65, lower: 1 };
    if (has('leg extension')) return { fam: 'legext', r: 0.75, lower: 1, ref: 'machine' };
    if (has('leg curl', 'glute ham')) return { fam: 'legcurl', r: 0.55, lower: 1, ref: 'machine' };
    if (pm === 'calves') return { fam: 'calf', r: has('seated') ? 0.8 : 1.2, lower: 1, ref: 'machine' };
    if (pm === 'adductors' || pm === 'abductors') return { fam: 'hipmachine', r: 0.8, lower: 1, ref: 'machine' };
    if (e.pat === 'hpush') return { fam: has('incline') ? 'incline' : has('decline') ? 'decline' : 'bench', r: has('incline') ? 0.85 : has('decline') ? 1.05 : 1.0 };
    if (e.pat === 'vpush') return { fam: 'ohp', r: 0.62 };
    if (e.pat === 'hpull') return { fam: 'row', r: 0.8 };
    if (e.pat === 'vpull') return { fam: 'pulldown', r: 0.75, ref: 'cable_as_bar' };
    if (has('fly', 'flye', 'crossover', 'butterfly')) return { fam: 'fly', r: 0.18, ref: 'dumbbell' };
    if (has('pullover')) return { fam: 'pullover', r: 0.3, ref: 'dumbbell' };
    if (has('face pull')) return { fam: 'facepull', r: 0.35, ref: 'cable' };
    if (has('rear delt', 'reverse fly', 'reverse flyes', 'reverse machine')) return { fam: 'reardelt', r: 0.09, ref: 'dumbbell' };
    if (has('upright')) return { fam: 'upright', r: 0.45 };
    if (has('shrug')) return { fam: 'shrug', r: 1.0 };
    if (has('lateral', 'deltoid raise')) return { fam: 'lateral', r: 0.11, ref: 'dumbbell' };
    if (has('raise') && pm === 'shoulders') return { fam: 'frontraise', r: 0.12, ref: 'dumbbell' };
    if (pm === 'biceps') return has('hammer') ? { fam: 'hammer', r: 0.2, ref: 'dumbbell' } : { fam: 'curl', r: 0.42 };
    if (pm === 'triceps') return has('pushdown') ? { fam: 'pushdown', r: 0.4, ref: 'cable' } : has('overhead', 'extension') ? { fam: 'triext', r: 0.3, ref: 'ezbar' } : has('kickback') ? { fam: 'kickback', r: 0.08, ref: 'dumbbell' } : { fam: 'skull', r: 0.35, ref: 'ezbar' };
    if (pm === 'forearms') return { fam: 'wrist', r: 0.35 };
    if (pm === 'abdominals') return { fam: 'abs', r: has('cable') ? 0.6 : 0.45, ref: has('cable') ? 'cable' : 'machine' };
    if (pm === 'traps') return { fam: 'shrug', r: 1.0 };
    return { fam: 'other:' + pm, r: 0.3 };
  }

  /** Factor converting this exercise's per-implement load to the family's reference load. */
  function eqFactor(e, st) {
    if (st.ref === 'dumbbell' || st.ref === 'cable' || st.ref === 'ezbar' || st.ref === 'machine') return (EQF[e.eq] || 1) / (EQF[st.ref] || 1);
    if (st.ref === 'cable_as_bar') return e.eq === 'cable' || e.eq === 'machine' ? 1 : EQF[e.eq] || 1;
    let f = EQF[e.eq] || 1;
    if (e.req.includes('smith')) f = 0.95;
    if (/one-arm|one arm|single|alternat/i.test(e.n) && (e.eq === 'cable' || e.eq === 'machine')) f *= 0.5;
    return f;
  }

  function roundW(w, e, units) {
    const inc = E().increment(e, units) || (units === 'lb' ? 5 : 2.5);
    const step = e.eq === 'dumbbell' ? (units === 'lb' ? 5 : (w < 10 ? 1 : 2)) : e.eq === 'barbell' || e.eq === 'ezbar' ? (units === 'lb' ? 5 : 2.5) : inc;
    const min = (MIN[units] || MIN.kg)[e.eq] || 0;
    return Math.max(min, Math.floor(w / step + 0.3) * step);
  }

  // Clean rep targets: people train to 5, 6, 8, 10, 12, 15… — not 9, 11 or 13 because of how the plates rounded.
  const CLEAN = [3, 5, 6, 8, 10, 12, 15, 20, 25, 30];
  function aimFor(lo, hi) {
    const t = lo + (hi - lo) * 0.4; const c = CLEAN.filter(x => x >= lo && x <= hi);
    return c.length ? c.reduce((a, b) => Math.abs(b - t) < Math.abs(a - t) ? b : a) : Math.round(t);
  }
  const cleanAtMost = (n, lo) => { const c = CLEAN.filter(x => x <= n && x >= lo); return c.length ? Math.max(...c) : n; };
  function stepOf(w, e, units) {
    const inc = E().increment(e, units) || (units === 'lb' ? 5 : 2.5);
    return e.eq === 'dumbbell' ? (units === 'lb' ? 5 : (w < 10 ? 1 : 2)) : e.eq === 'barbell' || e.eq === 'ezbar' ? (units === 'lb' ? 5 : 2.5) : inc;
  }
  /** Weight + reps for a strength estimate: hold the clean rep target and pick the loadable weight that fits it;
      only when the weight jump is too big (light dumbbells) do the reps move — and then to another clean number. */
  function pick(one, rirEff, lo, hi, e, units) {
    const aim = aimFor(lo, hi); const cap = w => 30 * (one / w - 1) - rirEff;
    const ideal = weightFor(one, aim, rirEff); const st = stepOf(ideal, e, units); const min = (MIN[units] || MIN.kg)[e.eq] || 0;
    const down = Math.max(min, Math.floor(ideal / st + 1e-6) * st); const up = down + st;
    if (cap(up) >= aim - 0.35) return { w: up, r: aim };            // rounding noise: the next plate up still fits
    const cd = cap(down);
    if (cd - aim <= 2.5 || down <= min) return { w: down, r: down <= min && cd - aim > 2.5 ? Math.min(hi, cleanAtMost(ffloor(cd), aim)) : aim };
    const cu = cap(up);
    if (cu >= lo) return { w: up, r: Math.max(lo, cleanAtMost(ffloor(cu), lo)) };
    return { w: down, r: Math.min(hi, cleanAtMost(ffloor(cd), aim)) };
  }
  const goalRir = prof => (E().GOALS[prof.goal] || {}).rir || 2;
  const fatigueAdj = it => Math.max(0, ((Array.isArray(it.sets) ? it.sets.length : it.sets) || 3) - 1) / 2;
  const ffloor = x => Math.floor(x + 1e-6); // guard against 11.999… → 11
  // Convert a logged weight from the session's units to the profile's units (history survives a kg ⇄ lb switch)
  const cv = (w, from, to) => (!w || !from || !to || from === to) ? w : from === 'kg' ? w * 2.20462 : w / 2.20462;
  /** Latest logged item for an exercise: { s, it, sets (done, converted), workW, rec } */
  function lastItem(sessions, exId, units) {
    for (let i = sessions.length - 1; i >= 0; i--) {
      const s = sessions[i]; const it = s.items.find(x => x.exId === exId && x.sets.some(y => y.done)); if (!it) continue;
      const sets = it.sets.filter(x => x.done).map(x => Object.assign({}, x, { w: cv(x.w, s.u, units) }));
      const cnt = {}; sets.forEach(x => { if (x.w > 0) cnt[x.w] = (cnt[x.w] || 0) + 1; });
      const workW = +Object.keys(cnt).sort((a, b) => cnt[b] - cnt[a] || b - a)[0] || 0;
      return { s, it, sets, workW, rec: it.rec && it.rec.r ? { w: cv(it.rec.w, s.u, units), r: it.rec.r } : null };
    }
    return null;
  }
  const bwKg = prof => E().toKg(prof.bodyweight || (prof.sex === 'f' ? 62 : 78), prof.units);

  /** Recency-weighted e1RM from own history. */
  function ownE1rm(sessions, exId, units) {
    const out = [];
    sessions.forEach(s => s.items.forEach(it => {
      if (it.exId !== exId) return;
      let best = 0, rated = false;
      it.sets.forEach(x => { if (!x.done || !(x.w > 0) || !(x.r > 0)) return; const r = rirOf(x); if (r != null || x.r < it.repMin) rated = true; best = Math.max(best, e1rm(cv(x.w, s.u, units), x.r, r != null ? r : (x.r < it.repMin ? 0 : 2))); });
      if (best) out.push({ t: s.date, v: best, rated });
    }));
    if (!out.length) return null;
    out.sort((a, b) => a.t - b.t);
    const recent = out.slice(-4).reverse(); const wts = [1, 0.55, 0.3, 0.15];
    let num = 0, den = 0; recent.forEach((x, i) => { num += x.v * wts[i]; den += wts[i]; });
    let v = num / den;
    const days = (Date.now() - out[out.length - 1].t) / DAY;
    const detrain = days > 14 ? clamp((days - 14) / 7 * 0.012, 0, 0.12) : 0;
    v *= 1 - detrain;
    // trend over the last 5 sessions (for plateau detection)
    // Plateau = no e1RM gain over the last 5 sessions *with real effort data* (ratings or missed reps). Unrated sessions
    // only echo the prescription back, so they can't show a plateau.
    const last = out.slice(-5); const nRated = last.filter(x => x.rated).length;
    const slope = last.length >= 4 && nRated >= 3 ? (last[last.length - 1].v - last[0].v) / last[0].v : null;
    return { v, n: out.length, days: Math.round(days), detrain, slope, lastRated: out[out.length - 1].rated };
  }

  /** e1RM transferred from related exercises you've done (same family / same main muscle & movement). */
  function transferE1rm(st, e) {
    const fam = standard(e); const ff = eqFactor(e, fam); let best = null;
    const ids = new Set(); st.sessions.forEach(s => s.items.forEach(it => ids.add(it.exId)));
    ids.forEach(id => {
      if (id === e.id) return; const o = E().ex(id); if (!o || o.eq === 'bodyweight' || o.eq === 'band') return;
      const of = standard(o); let sim = 0;
      if (of.fam === fam.fam) sim = 1;
      else if (o.pm[0] === e.pm[0] && o.pat === e.pat && e.pat !== 'iso') sim = 0.8;
      else return;
      const h = ownE1rm(st.sessions, id, st.profile.units || 'kg'); if (!h) return;
      // convert: their load → barbell-equivalent → this exercise's implement (and family ratio if different family)
      let v = h.v / eqFactor(o, of) * ff * (of.fam === fam.fam ? 1 : fam.r / of.r);
      const conf = sim * Math.min(1, h.n / 3);
      if (!best || conf > best.conf) best = { v: v * (sim < 1 ? 0.92 : 0.97), conf, from: o.n };
    });
    return best;
  }

  function standardE1rm(prof, e) {
    const s = standard(e); const kg = bwKg(prof);
    const exp = { beginner: 0.6, intermediate: 1, advanced: 1.3 }[prof.experience] || 1;
    const sex = prof.sex === 'f' ? (s.lower ? 0.72 : 0.55) : 1;
    const age = (prof.age || 30) > 50 ? 0.88 : (prof.age || 30) > 40 ? 0.95 : 1;
    const one = kg * s.r * exp * sex * age * eqFactor(e, s);
    return { v: prof.units === 'lb' ? one * 2.20462 : one };
  }

  /** Main entry: { w, r, note, basis, calib, e1rm, rir } — or null for exercises without external load. */
  // Deload-week sessions are deliberately easy: keep them out of strength estimates and progression.
  // Same for sets eased on a low-readiness or sore day, as long as there is normal history for that exercise.
  const noDeload = (st, exId) => {
    const all = st.sessions || []; const has = i => i.exId === exId;
    let ss = all.some(s => s.deload) ? all.filter(s => !s.deload) : all;
    if (ss.some(s => s.items.some(i => has(i) && i.eased)) && ss.some(s => s.items.some(i => has(i) && !i.eased)))
      ss = ss.map(s => s.items.some(i => has(i) && i.eased) ? Object.assign({}, s, { items: s.items.filter(i => !(has(i) && i.eased)) }) : s);
    return ss === all ? st : Object.assign({}, st, { sessions: ss });
  };
  function prescribe(st, item) {
    st = noDeload(st, item.exId);
    const e = E().ex(item.exId); if (!e) return null;
    if (item.unit === 'sec' || e.f === 'stat' || e.cat === 'st') return null;
    if (E().noLoad(e)) return prescribeBW(st, item, e);
    const prof = st.profile; const units = prof.units || 'kg'; const rir = goalRir(prof);
    const repMin = item.repMin, repMax = item.repMax; const own = ownE1rm(st.sessions, e.id, units);
    const fit = (one, rirT) => pick(one, rirT, repMin, repMax, e, units);
    if (own) {
      const lowerBody = !!standard(e).lower;
      const L = lastItem(st.sessions, e.id, units); const prevW = L.workW;
      const work = L.sets.filter(x => x.w >= prevW * 0.97);
      const lastRirs = work.map(rirOf).filter(x => x != null);
      const avgRir = lastRirs.length ? lastRirs.reduce((a, b) => a + b, 0) / lastRirs.length : null;
      const topHit = work.filter(x => x.r >= repMax).length >= Math.ceil(work.length / 2);
      const missed = work.some(x => x.r < repMin);
      let w, r, why = '';
      // (workouts saved before v1.11 have no stored target: treat an unrated session inside the rep range as on target)
      if (avgRir == null && !missed && !topHit && !L.it.eased && work.length && (!L.rec || (L.rec.w && Math.abs(L.rec.w - prevW) < 0.01 && work.every(x => x.r >= L.rec.r)))) {
        // Unrated but every set hit the target → double progression: same weight, +1 rep; weight goes up at the top of the range
        w = roundW(prevW, e, units); r = clamp(Math.min(...work.map(x => x.r)) + 1, repMin, repMax);
        why = 'hit every target last time → +1 rep (weight goes up at ' + repMax + ')';
      } else {
        let bump = 0;
        if ((avgRir != null && avgRir >= rir + 1) || (avgRir == null && topHit)) { bump = lowerBody ? 0.025 : 0.015; why = avgRir != null ? 'last time felt easy' : 'you reached ' + repMax + ' reps'; }
        else if (avgRir != null && avgRir < rir - 1) { bump = -0.02; why = 'last time was near failure → slight back-off'; }
        const one = own.v * (1 + bump);
        // Sets get harder as fatigue builds (~1 rep per set), so aim the first set a bit easier: across N sets the
        // average effort then lands on the goal's reps-in-reserve.
        ({ w, r } = fit(one, rir + fatigueAdj(item)));
        // same weight as last time and effort was on target → keep the reps you actually did (no arbitrary drop)
        if (bump === 0 && Math.abs(w - prevW) < 0.01 && work.length) r = clamp(Math.min(...work.map(x => x.r)), repMin, repMax);
        // after an easy / top-of-range session, never hand back the same (or a lighter) weight
        if (bump > 0 && w <= prevW) {
          const nextW = roundW(prevW + (E().increment(e, units) || 2.5), e, units);
          if ((nextW - prevW) / Math.max(1, prevW) > 0.06 && !topHit && !(avgRir != null && avgRir >= rir + 3)) {
            // big jump relative to the load (e.g. 16 → 18 kg dumbbells): earn it with reps first
            w = roundW(prevW, e, units); r = clamp(Math.min(...work.map(x => x.r)) + 1, repMin, repMax); why += ' → more reps before the next weight jump';
          } else { w = nextW; r = Math.max(repMin, cleanAtMost(clamp(ffloor(30 * (one / w - 1) - rir - fatigueAdj(item)), repMin, repMax), repMin)); }
        }
      }
      const d = Math.round((w - prevW) * 10) / 10;
      let note = d > 0 ? '↑ ' + w + ' ' + units + ' (+' + d + ')' : d < 0 ? '↓ ' + w + ' ' + units + ' (' + d + ')' : 'Same weight';
      note += (why ? ' — ' + why + '. Aim for ' : ' — aim for ') + r + ' reps with ~' + rir + ' left in the tank';
      if (own.detrain > 0.02) note = 'Welcome back (' + own.days + ' days) — eased ' + Math.round(own.detrain * 100) + '% for the layoff. ' + note;
      if (own.slope != null && own.slope <= 0.005 && own.n >= 5) note += '. Stalled for 5 rated sessions — consider a deload week or a variation.';
      return { w, r, note, basis: 'history', e1rm: Math.round(own.v), rir, calib: !own.lastRated && own.n < 2 };
    }
    // first time: transfer from related lifts, else strength standards; start conservative (≈4 RIR) and calibrate
    const tr = transferE1rm(st, e);
    const base = tr && tr.conf >= 0.5 ? tr : standardE1rm(prof, e);
    const startRir = tr && tr.conf >= 0.8 ? 3 : 4;
    const { w, r } = fit(base.v, startRir);
    const why = tr && tr.conf >= 0.5 ? 'based on your ' + tr.from : 'estimated from your bodyweight (' + (prof.bodyweight || '?') + ' ' + units + ') and ' + prof.experience + ' level';
    return { w, r, note: 'First time — start at ' + w + ' ' + units + ' (' + why + '). Rate set 1 and Forge sets the rest.', basis: tr && tr.conf >= 0.5 ? 'transfer' : 'standard', e1rm: Math.round(base.v), rir, calib: true };
  }

  /** Bodyweight & band exercises: reps are the only dial. First time = calibrate on set 1; then +1 rep when every set hit target. */
  const HARD = /pull-?ups?\b|pullups|chin|dips?\b|pistol|handstand|muscle.?up|one.?arm|l-sit|nordic|dragon|lever|archer|planche|inverted row/i;
  function prescribeBW(st, item, e) {
    const prof = st.profile; const rir = goalRir(prof); const lo = item.repMin, hi = item.repMax; const exp = prof.experience || 'intermediate';
    const L = lastItem(st.sessions, e.id, prof.units || 'kg');
    if (!L) {
      const hard = HARD.test(e.n) || e.lv === 'e';
      let r = hard ? { beginner: 3, intermediate: 6, advanced: 10 }[exp] || 6
        : Math.max(5, cleanAtMost(aimFor(lo, hi) + ({ beginner: -4, intermediate: 0, advanced: 3 }[exp] || 0), 5));
      if (e.lv === 'i' && !hard && exp === 'beginner') r = Math.max(5, r - 2);
      return { w: null, r, calib: true, basis: 'standard',
        note: 'First time — set 1: do as many clean reps as you can with ~' + rir + ' left (aim ≈' + r + '). Forge sets the remaining sets from it.' + (hard ? ' Use a band or the easier variation if you can\'t get 3.' : '') };
    }
    const work = L.sets.filter(x => x.r > 0); const reps = work.map(x => x.r);
    const rirs = work.map(rirOf).filter(x => x != null);
    let r, why;
    if (rirs.length) {
      // capacity of a fresh set ≈ reps + reps-in-reserve (+1 per earlier set for fatigue)
      const cap = work.reduce((a, x, k) => a + x.r + (rirOf(x) != null ? rirOf(x) : rir) + Math.min(k, 3), 0) / work.length;
      r = Math.max(1, Math.round(cap - rir - fatigueAdj(item))); why = 'from how hard last time felt';
    } else if (L.rec && L.rec.r && reps.length && reps.every(x => x >= L.rec.r)) { r = L.rec.r + 1; why = 'hit every set last time → +1 rep'; }
    else if (L.rec && L.rec.r && reps.some(x => x < L.rec.r - 1)) { r = Math.max(1, Math.round(reps.reduce((a, b) => a + b, 0) / reps.length)); why = 'matching what you managed last time'; }
    else if (L.rec && L.rec.r) { r = L.rec.r; why = 'repeat last time\'s target'; }
    else { r = Math.round(reps.reduce((a, b) => a + b, 0) / reps.length) + 1; why = '+1 rep on last time'; }
    let note = 'Aim for ' + r + ' reps per set — ' + why + '.';
    if (r > hi + 5) note += ' That\'s a lot of reps: try a harder variation (slower tempo, elevated feet, a band or added weight).';
    return { w: null, r, note, basis: 'history', calib: false };
  }

  /** Re-tune the remaining sets of an exercise from a rated (or failed) set. Returns a message or null. */
  function autoregulate(st, it, j) {
    const e = E().ex(it.exId); const s = it.sets[j]; if (!e || !s || !s.done || !(s.r > 0)) return null;
    if (E().noLoad(e)) {
      // bodyweight/band: only reps change. Calibration set (or a rating / missed target) sets the rest.
      const rirT0 = goalRir(st.profile); let q = rirOf(s);
      if (q == null) { if (it.calib && j === 0) q = rirT0; else if (s.r < it.repMin) q = 0; else return null; }
      const cap = s.r + q;
      const rest0 = it.sets.map((x, k) => ({ x, k })).filter(o => o.k > j && !o.x.done && !o.x.rEdited);
      if (!rest0.length) return null;
      let changed = false;
      rest0.forEach(o => { const nr = Math.max(1, Math.round(cap - rirT0 - 0.6 * (o.k - j))); if (nr !== o.x.r) { o.x.r = nr; o.x.auto = true; changed = true; } });
      if (!changed) return null;
      const f = rest0[0].k + 1, l = rest0[rest0.length - 1].k + 1;
      return (it.calib && j === 0 ? 'Calibrated' : 'Adjusted') + ': set' + (f === l ? ' ' + f : 's ' + f + '–' + l) + ' → ' + rest0.map(o => o.x.r).join(', ') + ' reps';
    }
    if (!(s.w > 0)) return null;
    const units = st.profile.units || 'kg'; const rirT = goalRir(st.profile);
    let r = rirOf(s); if (r == null) { if (s.r < it.repMin) r = 0; else return null; }
    const adj = fatigueAdj(it); const expected = rirT + adj - j;   // set 1 of 3 should feel ~1 rep easier than target, set 3 ~1 harder
    const one = e1rm(s.w, s.r, r + Math.min(j, 3));                // fresh-equivalent strength (undo ~1 rep of fatigue per earlier set)
    const rest = it.sets.map((x, k) => ({ x, k })).filter(o => o.k > j && !o.x.done && !o.x.wEdited);
    if (!rest.length) return null;
    let { w, r: reps } = pick(one, rirT + adj, it.repMin, it.repMax, e, units);
    const cur = rest[0].x.w || 0;
    // Only re-tune when effort was clearly off target (±2 reps in reserve) or reps were missed. A 1-rep difference is
    // normal set-to-set fatigue; reacting to it just makes the weight bounce around.
    const diffEffort = r - expected; const failed = s.r < it.repMin;
    if (!failed && Math.abs(diffEffort) < 2 && !(it.calib && j === 0)) return null;
    if (Math.abs(w - cur) < (E().increment(e, units) || 2.5) * 0.99 && cur > 0) {
      // same weight: just set the reps that fit it
      w = cur; reps = clamp(cleanAtMost(ffloor(30 * (one / cur - 1) - rirT - adj), it.repMin), it.repMin, it.repMax);
      if (reps === rest[0].x.r) return null;
    }
    // later sets lose ~1 rep each to fatigue: don't raise the weight for the final set off one moderately easy rating
    if (w > cur && rest.length === 1 && !it.calib && diffEffort < 3) return null;
    if (!it.calib && Math.abs(w - cur) / Math.max(1, cur) > 0.2) w = roundW(cur * (w > cur ? 1.2 : 0.8), e, units); // cap jumps for known lifts
    rest.forEach(o => { o.x.w = w; o.x.r = reps; o.x.auto = true; });
    it.e1rmLive = Math.round(one);
    const first = rest[0].k + 1, lastK = rest[rest.length - 1].k + 1;
    return (it.calib && j === 0 ? 'Calibrated' : 'Adjusted') + ': set' + (first === lastK ? ' ' + first : 's ' + first + '–' + lastK) + ' → ' + w + ' ' + units + ' × ' + reps;
  }

  /** Realistic weekly sets for a muscle: each plan exercise at the set count you last actually did. */
  function plannedWeekly(st, m) {
    const plan = st.plan; if (!plan || !plan.days.length) return null;
    const per = (st.profile.perWeek || (st.profile.days || []).length || 3) / plan.days.length; let tot = 0;
    plan.days.forEach(d => d.items.forEach(it => {
      const e = E().ex(it.exId); if (!e) return; const inv = E().involvement(e)[m] || 0; if (!inv) return;
      const h = E().exHistory(st.sessions, e.id); const n = h.length ? h[h.length - 1].nSets : (it.sets || 3);
      tot += n * inv * per;
    }));
    return tot;
  }

  /** Working sets for today: standard 3 for a new exercise, then tuned from that exercise's latest history
      (how it felt, rep drop-off, plateaus, realistic weekly volume for the muscle, current recovery). Max ±1 per session. */
  function prescribeSets(st, item, fat) {
    st = noDeload(st, item.exId);
    const base = item.sets || 3; const e = E().ex(item.exId);
    if (!e || item.unit === 'sec' || item.finisher || e.cat === 'st') return { sets: base, why: [] };
    const h = E().exHistory(st.sessions, e.id); const why = [];
    const lbl0 = (E().MUSCLES[e.pm[0]] || { label: e.pm[0] }).label;
    // today's state: muscle still fatigued, or already hammered by cardio/walking this week (applies to new exercises too)
    const recoveryAdj = (n, why) => {
      if (fat && Math.max(...e.pm.map(x => fat[x] || 0)) >= 60 && n > 2) { n--; why.push('−1: ' + lbl0 + ' still recovering'); }
      if (window.Recovery && n > 2) { const el = window.Recovery.weeklyEnduranceLoad(st); const top = Math.max(...e.pm.map(x => el[x] || 0)); if (top >= 8) { n--; why.push('−1: ' + lbl0 + ' already worked hard by cardio/walking this week'); } }
      return n;
    };
    if (!h.length) { const w0 = ['standard 3 sets for a new exercise']; return { sets: recoveryAdj(3, w0), why: w0 }; }
    const last = h[h.length - 1]; const lastN = clamp(last.nSets || base, 2, 5); let n = lastN;
    const lbl = (E().MUSCLES[e.pm[0]] || { label: e.pm[0] }).label;
    if (last.feel === 'easy') { n = lastN + 1; why.push('+1: felt easy last time'); }
    else if (last.feel === 'max') { n = lastN - 1; why.push('−1: felt like too much last time'); }
    else {
      const sameW = last.sets.filter(x => x.w === last.sets[0].w);
      if (sameW.length >= 3 && sameW[sameW.length - 1].r < sameW[0].r * 0.7) { n = lastN - 1; why.push('−1: reps dropped off sharply last time'); }
    }
    if (n === lastN) {
      const own = ownE1rm(st.sessions, e.id, st.profile.units || 'kg');
      const g = E().GOALS[st.profile.goal] || E().GOALS.general; const pw = plannedWeekly(st, e.pm[0]);
      if (own && own.slope != null && own.slope <= 0.005 && own.n >= 5 && lastN < base + 2) { n = lastN + 1; why.push('+1: progress has stalled — adding volume'); }
      else if (pw != null && pw < g.weekly[0] - 1 && lastN < base + 1) { n = lastN + 1; why.push('+1: ' + lbl + ' weekly volume below target (' + Math.round(pw) + '/' + g.weekly[0] + ' sets)'); }
      else if (pw != null && pw > g.weekly[1] + 4 && lastN > base - 1) { n = lastN - 1; why.push('−1: ' + lbl + ' weekly volume already high'); }
    }
    n = clamp(n, Math.max(2, lastN - 1), Math.min(5, lastN + 1));
    n = recoveryAdj(n, why);
    if (!why.length) why.push('same as last time');
    return { sets: n, why };
  }

  window.Load = { prescribe, prescribeSets, plannedWeekly, autoregulate, e1rm, weightFor, ownE1rm, standard, rirOf };
})();
