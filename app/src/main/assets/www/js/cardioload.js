/* Forge — segment-by-segment cardio → muscle load (v1.11).

   Every activity is reduced to short segments (≥20 s): [seconds, bpm, m/s, grade, watts, cadence]. For each one:
     intensity  = % heart-rate reserve → else power → else pace + slope (energy cost) → else average HR → else felt effort
     load rate  = rises exponentially with intensity (a hard minute costs several easy ones)
     muscles    = weights that shift between easy and hard for that sport, and with slope
     two pools  = fast (metabolic, clears in hours) and slow (structural, days). Impact and downhill braking go to slow.
     durability = minutes after the first hour cost progressively more.
   Output unit: "hard-set equivalents", the same currency lifting sets use in the recovery model.
   Muscle weights and curve constants are informed estimates, not measurements of the individual. */
(function () {
  'use strict';
  const E = window.Engine, N = window.Energy;
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const Q = 'quadriceps', H = 'hamstrings', G = 'glutes', C = 'calves', AB = 'abdominals', LB = 'lower back', MB = 'middle back';

  // lo / hi = relative muscle involvement at easy (~40% HRR) and very hard (~95%) effort; slow = structural share
  const SPORT = {
    run:          { slow: 0.6,  lo: { [C]: 1, [Q]: 0.85, [G]: 0.5, [H]: 0.5, [AB]: 0.2, abductors: 0.3 }, hi: { [C]: 1.1, [Q]: 1, [G]: 1, [H]: 1.05, [AB]: 0.4, abductors: 0.45, [LB]: 0.2 } },
    walk:         { slow: 0.5,  lo: { [C]: 0.6, [Q]: 0.45, [G]: 0.35, [H]: 0.3, abductors: 0.2 }, hi: { [C]: 0.8, [Q]: 0.6, [G]: 0.55, [H]: 0.45, abductors: 0.25 } },
    hike:         { slow: 0.6,  lo: { [Q]: 0.7, [G]: 0.65, [C]: 0.7, [H]: 0.45, [LB]: 0.2, abductors: 0.25 }, hi: { [Q]: 0.95, [G]: 0.95, [C]: 0.85, [H]: 0.6, [LB]: 0.3, abductors: 0.3 } },
    cycle:        { slow: 0.4,  lo: { [Q]: 0.9, [G]: 0.45, [H]: 0.3, [C]: 0.4 }, hi: { [Q]: 1.15, [G]: 0.85, [H]: 0.55, [C]: 0.5, [LB]: 0.25, [AB]: 0.2 } },
    swim:         { slow: 0.4,  lo: { lats: 0.85, shoulders: 0.9, triceps: 0.5, chest: 0.45, [MB]: 0.4, [AB]: 0.3, [Q]: 0.15, [G]: 0.15 }, hi: { lats: 1.05, shoulders: 1.1, triceps: 0.75, chest: 0.65, [MB]: 0.55, [AB]: 0.45, [Q]: 0.4, [G]: 0.35, [C]: 0.25 } },
    row:          { slow: 0.5,  lo: { [Q]: 0.7, [G]: 0.5, [H]: 0.45, [MB]: 0.75, lats: 0.7, [LB]: 0.4, biceps: 0.4, forearms: 0.4, shoulders: 0.2, [AB]: 0.25 }, hi: { [Q]: 1, [G]: 0.8, [H]: 0.65, [MB]: 1, lats: 1, [LB]: 0.65, biceps: 0.6, forearms: 0.6, shoulders: 0.35, [AB]: 0.4, [C]: 0.3 } },
    elliptical:   { slow: 0.35, lo: { [Q]: 0.65, [G]: 0.5, [H]: 0.35, [C]: 0.35, shoulders: 0.2 }, hi: { [Q]: 0.85, [G]: 0.75, [H]: 0.5, [C]: 0.5, shoulders: 0.3, triceps: 0.2 } },
    stairs:       { slow: 0.45, lo: { [Q]: 0.85, [G]: 0.8, [C]: 0.65, [H]: 0.35 }, hi: { [Q]: 1.05, [G]: 1.1, [C]: 0.8, [H]: 0.5, [LB]: 0.2 } },
    hiit:         { slow: 0.55, lo: { [Q]: 0.6, [G]: 0.4, [C]: 0.4, shoulders: 0.3, chest: 0.3, [AB]: 0.35 }, hi: { [Q]: 0.85, [G]: 0.65, [H]: 0.4, [C]: 0.55, shoulders: 0.45, chest: 0.4, triceps: 0.3, [AB]: 0.5 } },
    yoga:         { slow: 0.3,  lo: { [AB]: 0.2, shoulders: 0.1, [H]: 0.1 }, hi: { [AB]: 0.4, shoulders: 0.25, [H]: 0.15, [Q]: 0.2 } },
    sport:        { slow: 0.6,  lo: { [Q]: 0.6, [C]: 0.6, [H]: 0.4, [G]: 0.4, adductors: 0.3, abductors: 0.2 }, hi: { [Q]: 0.95, [C]: 0.9, [H]: 0.85, [G]: 0.7, adductors: 0.5, abductors: 0.35, [AB]: 0.25 } },
    other:        { slow: 0.5,  lo: { [Q]: 0.3 }, hi: { [Q]: 0.4, [G]: 0.2 } },
  };
  SPORT.run_tread = Object.assign({}, SPORT.run, { slow: 0.55 });
  SPORT.cycle_indoor = SPORT.cycle;
  const FOOT = ['run', 'run_tread', 'walk', 'hike'];
  const LABEL = { hr: 'heart rate through the session', power: 'power through the session', pace: 'pace and slope through the session', hrAvg: 'average heart rate', powerAvg: 'average power', paceAvg: 'average pace and felt effort', rpe: 'felt effort' };

  // energy cost of running/walking on a slope (Minetti 2002), J/kg/m
  const cRun = i => 155.4 * i ** 5 - 30.4 * i ** 4 - 43.3 * i ** 3 + 46.3 * i ** 2 + 19.5 * i + 3.6;
  const cWalk = i => 280.5 * i ** 5 - 58.7 * i ** 4 - 76.8 * i ** 3 + 51.9 * i ** 2 + 19.6 * i + 2.5;
  const loadRate = I => 0.14 * Math.exp(2.5 * I) / 15;             // hard sets per minute for a prime mover
  const rpeI = r => clamp(0.13 + 0.09 * r, 0.15, 1.05);

  /** %VO2 reserve from oxygen cost; capacity estimated from HRmax/HRrest (Uth 2004). */
  function vo2I(vo2, p, rest, health) { const max = health && health.vo2max ? clamp(health.vo2max, 20, 80) : clamp(15.3 * N.hrMax(p) / rest, 28, 62); return clamp((vo2 - 3.5) / (max - 3.5), 0.1, 1.15); }
  function footVo2(mps, g, type) { const v = mps * 60; const walk = type === 'walk' || type === 'hike' || mps < 2; const gg = clamp(g || 0, -0.4, 0.4); return Math.max(0.5, (walk ? cWalk : cRun)(gg)) * v / 20.9 + 3.5; }
  function wattsVo2(w, kg, type) { return type === 'row' ? ((4 * w + 350) / 60) / 5 * 1000 / kg : 10.8 * w / kg + 7; }
  const rowWatts = c => c.watts || (c.distKm && c.min ? 2.8 / Math.pow(c.min * 60 / (c.distKm * 1000), 3) : null); // Concept2 pace → watts

  /** Build segments from raw streams. All arrays share `time` (seconds from start). */
  function segments(s) {
    const t = s.time; if (!t || t.length < 10) return null;
    const total = t[t.length - 1] - t[0]; const bin = Math.max(20, Math.ceil(total / 150)); const out = [];
    const get = (k, i) => (s[k] && s[k][i] != null && isFinite(s[k][i]) ? +s[k][i] : null);
    let cur = null; const has = { hr: 0, v: 0, g: 0, w: 0 };
    const flush = () => {
      if (!cur || cur.dt < 5) return;
      const av = k => (cur[k + 'n'] ? cur[k] / cur[k + 'n'] : null);
      const hr = av('hr'), w = av('w'), cad = av('c'); const v = cur.dd > 0 ? cur.dd / cur.dt : av('v');
      const g = cur.dd > 15 && cur.da != null ? clamp(cur.da / cur.dd, -0.45, 0.45) : null;
      if (hr) has.hr++; if (v) has.v++; if (g != null) has.g++; if (w) has.w++;
      out.push([Math.round(cur.dt), hr ? Math.round(hr) : 0, v ? Math.round(v * 100) / 100 : 0, g ? Math.round(g * 1000) / 1000 : 0, w ? Math.round(w) : 0, cad ? Math.round(cad) : 0]);
    };
    const fresh = i => ({ t0: t[i], dt: 0, dd: 0, da: null, a0: get('altitude', i), hr: 0, hrn: 0, w: 0, wn: 0, c: 0, cn: 0, v: 0, vn: 0 });
    cur = fresh(0);
    for (let i = 1; i < t.length; i++) {
      let dt = t[i] - t[i - 1]; if (!(dt > 0)) continue;
      if (dt > 90) { flush(); cur = fresh(i); continue; }           // recording paused
      cur.dt += dt; const d0 = get('distance', i - 1), d1 = get('distance', i); if (d0 != null && d1 != null) cur.dd += Math.max(0, d1 - d0);
      const a = get('altitude', i); if (a != null && cur.a0 != null) cur.da = a - cur.a0;
      [['hr', 'heartrate'], ['w', 'watts'], ['c', 'cadence'], ['v', 'velocity_smooth']].forEach(([k, src]) => { const x = get(src, i); if (x != null && (k !== 'hr' || (x > 30 && x < 235))) { cur[k] += x; cur[k + 'n']++; } });
      if (cur.dt >= bin) { flush(); cur = fresh(i); }
    }
    flush();
    if (out.length < 3) return null;
    const n = out.length; return { v: 1, s: out, hr: has.hr > n * 0.5, pace: has.v > n * 0.5, grade: has.g > n * 0.3, power: has.w > n * 0.5 };
  }
  /** Samsung Health / Health Connect series ([t, value] each, different clocks) put on one 5-second clock. */
  function fromMulti(x) {
    const A = { heartrate: x.hr, velocity_smooth: x.spd, watts: x.pow, cadence: x.cad }; const ks = Object.keys(A).filter(k => A[k] && A[k].length >= 10); if (!ks.length) return null;
    if (ks.length === 1 && ks[0] === 'heartrate') return fromSamples(x.hr, x.start);
    const n = Math.floor((x.end - x.start) / 5000) + 1; if (n < 10) return null; const o = { time: Array.from({ length: n }, (_, i) => i * 5) };
    ks.forEach(k => { const s = A[k]; let j = 0; o[k] = o.time.map(t => { const T = x.start + t * 1000; while (j < s.length - 1 && s[j + 1][0] <= T) j++; return Math.abs(s[j][0] - T) <= 30e3 ? s[j][1] : null; }); });
    return segments(o);
  }
  const fromSamples = (hr, start) => (hr && hr.length >= 10 ? segments({ time: hr.map(x => Math.max(0, (x[0] - start) / 1000)), heartrate: hr.map(x => x[1]) }) : null);
  /** HR samples [t,bpm] rebuilt from segments (for calories and charts). */
  function hrSeries(c) { if (!c.seg || !c.seg.hr) return null; let t = c.start; const o = []; c.seg.s.forEach(x => { t += x[0] * 1000; if (x[1]) o.push([t, x[1]]); }); return o; }
  /** Highest bpm held for a whole segment: robust against single-beat sensor spikes. */
  const peakHr = c => (c.seg && c.seg.hr ? Math.max(...c.seg.s.map(x => x[1])) : null);

  function intensityList(c, p, health) {
    const rest = N.hrRest(p, health), max = N.hrMax(p); const kg = E.toKg(p.bodyweight || 75, p.units); const min = Math.max(1, c.min || 1);
    const hrI = b => clamp((b - rest) / Math.max(20, max - rest), 0.05, 1.12); const foot = FOOT.includes(c.type);
    const row = c.type === 'row', cyc = c.type === 'cycle' || c.type === 'cycle_indoor';
    const sg = c.seg || (c.hr && c.hr.length >= 10 ? fromSamples(c.hr, c.start) : null);
    const avgI = c.hrAvg ? hrI(c.hrAvg) : null;
    const gAvg = c.grade != null ? c.grade : 0;
    if (sg) {
      const src = sg.hr ? 'hr' : sg.power && (cyc || row) ? 'power' : sg.pace && foot ? 'pace' : null;
      if (src) {
        const tot = sg.s.reduce((a, x) => a + x[0], 0) / 60; const k = tot > 0 ? min / tot : 1; let last = avgI || 0.5;
        const list = sg.s.map(x => {
          let I = src === 'hr' ? (x[1] ? hrI(x[1]) : last) : src === 'power' ? vo2I(wattsVo2(x[4], kg, c.type), p, rest, health) : vo2I(footVo2(x[2], x[3], c.type), p, rest, health);
          last = I; return { dt: x[0] / 60 * k, I, v: x[2], g: x[3] || gAvg, cad: x[5] };
        });
        if (src !== 'hr' && avgI) { const m = list.reduce((a, x) => a + x.I * x.dt, 0) / min; if (m > 0) list.forEach(x => { x.I = clamp(x.I * avgI / m, 0.1, 1.12); }); }
        return { list, src, rest, max };
      }
    }
    // averages only
    const mps = c.distKm ? c.distKm * 1000 / (min * 60) : null; const w = row ? rowWatts(c) : c.watts;
    let I, src;
    if (avgI) { I = avgI; src = 'hrAvg'; }
    else if (w && (cyc || row)) { I = vo2I(wattsVo2(w, kg, c.type), p, rest, health); src = 'powerAvg'; }
    else if (foot && mps) { const pi = vo2I(footVo2(mps, gAvg, c.type), p, rest, health); I = c.rpe ? (pi + rpeI(c.rpe)) / 2 : pi; src = 'paceAvg'; }
    else { I = c.rpe ? rpeI(c.rpe) : 0.58; src = 'rpe'; }
    // hills known only as total climb: assume half the distance goes up and half comes down
    const hg = c.elevM && c.distKm && foot && c.grade == null ? Math.min(0.2, 2 * c.elevM / (c.distKm * 1000)) : 0;
    const spread = c.style === 'intervals' ? 0.18 : c.hrMax && c.hrAvg ? clamp((hrI(c.hrMax) - I) / 2.5, 0, 0.12) : 0.04;
    const n = Math.max(6, Math.min(60, Math.round(min / 3))); const list = [];
    for (let i = 0; i < n; i++) list.push({ dt: min / n, I: clamp(I + (i % 2 ? spread : -spread), 0.1, 1.12), v: mps || 0, g: hg ? (i % 4 < 2 ? hg : -hg) : gAvg, cad: c.cad || 0 });
    return { list, src, rest, max };
  }

  const cache = new WeakMap();
  function analyse(c, p, health) {
    p = p || {}; health = health === undefined ? (window.F && window.F.S && window.F.S().health) : health;
    const key = [c.type, c.min, c.rpe, c.hrAvg, c.hrMax, c.watts, c.distKm, c.elevM, c.grade, c.style, c.feel, c.seg ? c.seg.s.length : 0, (c.hr || []).length, N.hrMax(p), N.hrRest(p, health), (health || {}).vo2max, p.bodyweight, p.units].join('|');
    const hit = cache.get(c); if (hit && hit.key === key) return hit.val;
    const T = SPORT[c.type] || SPORT.other; const { list, src, rest, max } = intensityList(c, p, health); const foot = FOOT.includes(c.type);
    const fast = {}, slow = {}, zones = [0, 0, 0, 0, 0]; let el = 0, Isum = 0, trimp = 0, up = 0, down = 0;
    const feel = { easier: 0.8, harder: 1.25 }[c.feel] || 1; const b = p.sex === 'f' ? 1.67 : 1.92;
    const muscles = new Set(Object.keys(T.lo).concat(Object.keys(T.hi)));
    list.forEach(s => {
      el += s.dt; Isum += s.I * s.dt; zones[s.I < 0.6 ? 0 : s.I < 0.7 ? 1 : s.I < 0.8 ? 2 : s.I < 0.9 ? 3 : 4] += s.dt;
      trimp += s.dt * Math.min(1.1, s.I) * 0.64 * Math.exp(b * Math.min(1.1, s.I));
      const moving = !(foot && c.seg && c.seg.pace && s.v < 0.4);     // standing still: heart is busy, legs aren't
      const k = clamp((s.I - 0.4) / 0.55, 0, 1); const long = 1 + 0.3 * clamp((el - 60) / 90, 0, 1);
      const r = loadRate(s.I) * s.dt * long * feel * (moving ? 1 : 0.15);
      const g = foot && c.type !== 'run_tread' ? s.g : foot ? Math.max(0, s.g) : 0; const u = clamp(g, 0, 0.3), d = clamp(-g, 0, 0.3);
      if (u > 0.02) up += s.dt; if (d > 0.02) down += s.dt;
      const grind = (c.type === 'cycle' || c.type === 'cycle_indoor') && s.cad > 20 && s.cad < 70 ? 1.15 : 1; // low cadence = more force per stroke
      muscles.forEach(m => {
        let w = (T.lo[m] || 0) + ((T.hi[m] || 0) - (T.lo[m] || 0)) * k;
        if (u) w *= 1 + u * ({ [G]: 6, [C]: 5, [Q]: 3, [H]: 3 }[m] || 0);
        if (grind > 1 && (m === Q || m === G)) w *= grind;
        const a = w * r;
        fast[m] = (fast[m] || 0) + a * (1 - T.slow); slow[m] = (slow[m] || 0) + a * T.slow;
        // braking downhill: heart rate is low but quads lengthen under load → extra structural cost, based on time, not HR
        if (d && moving) { const e = { [Q]: 14, [G]: 5, [C]: 4 }[m] || 0; if (e) slow[m] += (T.lo[m] || 0) * loadRate(Math.max(0.55, s.I)) * s.dt * d * e * feel * long; }
      });
    });
    const sets = {}; muscles.forEach(m => { sets[m] = (fast[m] || 0) + (slow[m] || 0); });
    const val = { sets, fast, slow, zones, I: el ? Isum / el : 0, src, srcLabel: LABEL[src], detailed: ['hr', 'power', 'pace'].includes(src), trimp, up, down, rest, max, n: list.length };
    cache.set(c, { key, val }); return val;
  }

  N.cardioMuscleSets = (c, p, health) => analyse(c, p, health).sets;
  const oldLoad = N.cardioLoad;
  N.cardioLoad = (c, p, health) => { const a = analyse(c, p, health); return a.src === 'hr' || a.src === 'hrAvg' ? a.trimp : a.src === 'rpe' ? oldLoad(c, p, health) : a.trimp; };
  window.CardioLoad = { analyse, segments, fromSamples, fromMulti, hrSeries, peakHr, SPORT };
})();
