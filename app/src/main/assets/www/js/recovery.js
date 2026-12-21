/* Forge — recovery model v2 (replaces Engine.muscleFatigue).

   Per muscle, two compartments:
     • fast  — metabolic / neural fatigue (pump, PCr, glycogen in the fibres used). Clears in hours (τ ≈ 6 h).
     • slow  — structural / damage + inflammation (what DOMS and the 24–72 h strength dip come from). τ = the muscle's
               base recovery time, scaled by:
                 dose per session   – more hard sets on one muscle → disproportionately longer (non-linear),
                 novelty            – first time in 3+ weeks → ~30% more damage (repeated-bout effect),
                 lengthened/eccentric work (hinges, lunges, downhill running) → more damage,
                 age, training status, and last night's sleep / HRV / resting HR (systemic readiness).
   Inputs: every lifting set, every logged/imported cardio session (incl. walks & hikes), and everyday walking from
   Health Connect hourly steps — only the part ABOVE your habitual baseline counts (you're adapted to your normal day).
   Systemic fatigue (cardio TRIMP + lifting session-RPE over 48 h) feeds readiness, which gates training days. */
(function () {
  'use strict';
  const E = window.Engine; const H = 36e5, DAY = 864e5;
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const CAPACITY = 5;
  const FAST_TAU = 6;               // h
  const FAST_SHARE = 0.35;          // of a hard set's fatigue that is fast
  const STEP_MUS = { calves: 0.7, quadriceps: 0.45, glutes: 0.35, hamstrings: 0.25, abductors: 0.15, adductors: 0.1 };
  const STEPS_PER_KM = { walk: 1350, hike: 1500, run: 1050, run_tread: 1050 };

  // steps a watch counts during activities without a usable distance (already covered by the activity itself)
  const STEPS_PER_MIN = { run: 165, run_tread: 165, walk: 110, hike: 105, elliptical: 120, stairs: 90, hiit: 80, sport: 90 };

  function profMul(prof) {
    prof = prof || {};
    const age = prof.age || 30;
    const ageMul = 1 + clamp((age - 30) * 0.008, -0.05, 0.3);                 // older → slower repair
    const trainMul = { beginner: 1.15, intermediate: 1, advanced: 0.92 }[prof.experience] || 1;
    return ageMul * trainMul;
  }

  /** Habitual daily steps: median of the last 30 days (excluding today); default 6 000. */
  function stepBaseline(health) {
    const d = (health && health.stepsDaily) || []; const t0 = E.startOfDay(Date.now());
    const v = d.filter(x => x[0] < t0 && x[1] > 300).map(x => x[1]).sort((a, b) => a - b);
    return v.length >= 5 ? v[Math.floor(v.length / 2)] : 6000;
  }

  /** Extra walking (above baseline, minus logged walks/runs) as [{t, steps}] hourly pieces. */
  function excessSteps(health, cardio, horizon) {
    const hrs = (health && health.stepsHourly) || []; if (!hrs.length) return [];
    const base = stepBaseline(health); const byDay = {};
    hrs.forEach(([t, n]) => { if (t < horizon) return; const d = E.startOfDay(t); (byDay[d] = byDay[d] || []).push([t, n]); });
    const out = [];
    for (const d in byDay) {
      const list = byDay[d]; const tot = list.reduce((a, x) => a + x[1], 0);
      const logged = (cardio || []).filter(c => E.startOfDay(c.start) === +d).reduce((a, c) => a + (c.distKm && STEPS_PER_KM[c.type] ? c.distKm * STEPS_PER_KM[c.type] : (c.min || 0) * (STEPS_PER_MIN[c.type] || 0)), 0);
      const extra = Math.max(0, tot - logged - base * 1.15);
      if (extra < 1500) continue;
      // spread the extra over the hours in proportion to steps taken (so the timing decays correctly)
      list.forEach(([t, n]) => out.push({ t: t + 30 * 60e3, steps: extra * n / tot }));
    }
    return out;
  }

  /** Repeated-bout effect for cardio: legs used to a sport take less damage from it (previous 28 days of the same kind). */
  const KIND = t => (t === 'run' || t === 'run_tread' ? 'run' : t === 'walk' || t === 'hike' ? 'walk' : t.startsWith('cycle') ? 'cycle' : t);
  function familiarity(cardio, c) {
    if (c.sim) return 1;
    const k = KIND(c.type); const min = cardio.reduce((a, x) => a + (x !== c && !x.sim && x.start < c.start && x.start > c.start - 28 * DAY && KIND(x.type) === k ? x.min || 0 : 0), 0);
    return min < 60 ? 1.25 : min < 180 ? 1.1 : min < 480 ? 1 : 0.88;
  }

  function sessionDose(s, inv) {
    const D = {}; s.items.forEach(it => { const e = E.ex(it.exId); if (!e) return; const iv = inv(e); it.sets.forEach(st => { if (!st.done) return; for (const m in iv) D[m] = (D[m] || 0) + iv[m]; }); }); return D;
  }

  /**
   * Fatigue 0..100 per muscle at `now`. extra = { load48, detail } — with detail:true returns { out, src } where
   * src[m] = { lift, cardio, walk } contributions (pre-saturation) for explanations.
   */
  function muscleFatigue(sessions, now, health, cardio, prof, extra) {
    now = now || Date.now(); extra = extra || {};
    const r = E.readiness(health, extra).score;
    const sysMul = clamp(1 + (70 - r) / 100, 0.85, 1.35);
    const pm = profMul(prof); const horizon = now - 9 * DAY;
    const M = E.MUSCLES; const Ff = {}, Fs = {}, src = {};
    Object.keys(M).forEach(m => { Ff[m] = 0; Fs[m] = 0; src[m] = { lift: 0, cardio: 0, walk: 0 }; });
    const own = {}; Object.keys(M).forEach(m => { own[m] = window.Coach ? window.Coach.speed(prof, m) : 1; }); // learned from your check-ins and lifts
    const decay = (dtH, m, mul) => Math.exp(-dtH / (M[m].tau * sysMul * pm * (mul || 1) * own[m]));
    const fast = dtH => Math.exp(-dtH / FAST_TAU);
    const inv = E.involvement;

    // when each exercise was last done before a given time (repeated-bout effect)
    const sorted = sessions.slice().sort((a, b) => a.date - b.date);
    const seenAt = {};
    sorted.forEach(s => {
      const recent = (s.end || s.date) >= horizon;
      const dose = recent ? sessionDose(s, inv) : null;
      s.items.forEach(it => {
        const e = E.ex(it.exId); if (!e) { return; }
        const novel = !seenAt[e.id] || s.date - seenAt[e.id] > 21 * DAY;
        if (recent) {
          const iv = inv(e);
          const cat = e.cat === 'st' ? 0.1 : e.cat === 'p' ? 0.8 : 1;
          const ecc = e.pat === 'hinge' ? 1.25 : e.pat === 'lunge' ? 1.15 : 1;   // loaded in a lengthened position → more damage
          it.sets.forEach(st => {
            if (!st.done) return;
            const t = st.t || s.date; if (t > now) return; const dtH = Math.max(0, (now - t) / H);
            const eff = E.setEffort(st) * cat;
            for (const m in iv) {
              if (!(m in Ff)) continue;
              const a = iv[m] * eff;
              const doseMul = clamp(1 + 0.06 * Math.max(0, (dose[m] || 0) - 4), 1, 1.5);   // big sessions take longer
              const slowAmt = a * (1 - FAST_SHARE) * (novel ? 1.3 : 1) * (['hamstrings', 'glutes', 'quadriceps', 'adductors'].includes(m) ? ecc : 1);
              Ff[m] += a * FAST_SHARE * fast(dtH);
              Fs[m] += slowAmt * decay(dtH, m, doseMul);
              src[m].lift += a * FAST_SHARE * fast(dtH) + slowAmt * decay(dtH, m, doseMul);
            }
          });
        }
        if (it.sets.some(x => x.done)) seenAt[e.id] = s.date;
      });
    });

    // cardio (logged or imported): scored segment by segment (cardioload.js) into a fast and a structural part
    (cardio || []).forEach(c => {
      const t = c.end || c.start; if (t < horizon || t > now || !window.CardioLoad) return;
      const L = window.CardioLoad.analyse(c, prof, health); const dtH = Math.max(0, (now - t) / H); const fam = familiarity(cardio, c);
      for (const m in L.sets) {
        if (!(m in Ff)) continue;
        const f = L.fast[m] * 0.85 * fast(dtH);
        const doseMul = clamp(1 + 0.06 * Math.max(0, L.sets[m] - 4), 1, 1.5);
        const sl = L.slow[m] * 0.85 * fam * decay(dtH, m, doseMul);
        Ff[m] += f; Fs[m] += sl; src[m].cardio += f + sl;
      }
    });

    // everyday walking above your normal (from hourly steps)
    excessSteps(health, cardio, horizon).forEach(p => {
      if (p.t > now) return; const dtH = Math.max(0, (now - p.t) / H); const k = p.steps / 10000;
      for (const m in STEP_MUS) {
        const a = STEP_MUS[m] * k; Ff[m] += a * 0.5 * fast(dtH); Fs[m] += a * 0.5 * decay(dtH, m);
        src[m].walk += a * 0.5 * fast(dtH) + a * 0.5 * decay(dtH, m);
      }
    });

    const out = {};
    for (const m in Ff) out[m] = Math.round(100 * (1 - Math.exp(-(Ff[m] + Fs[m]) / CAPACITY)));
    // You said it's really sore: believe you over the model, fading over the next day or two
    const sn = prof && prof.soreNow; if (sn && !extra.raw && now >= sn.t) for (const m in sn.m) if (m in out) out[m] = Math.max(out[m], Math.round((sn.m[m] >= 3 ? 45 : 30) * Math.exp(-(now - sn.t) / H / 36)));
    if (!extra.detail) return out;
    const slow = {}; for (const m in Fs) slow[m] = 100 * (1 - Math.exp(-Fs[m] / CAPACITY));
    return { out, src, slow };
  }

  /** Systemic load over 48 h: cardio TRIMP + lifting session-RPE (Foster) converted to TRIMP-like units. */
  function load48(st, now) {
    now = now || Date.now(); const from = now - 48 * H;
    const c = (st.cardio || []).filter(x => x.start > from && x.start <= now).reduce((a, x) => a + window.Energy.cardioLoad(x, st.profile, st.health), 0);
    const l = st.sessions.filter(s => s.date > from && s.date <= now).reduce((a, s) => {
      const x = E.sessionStats(s); const rp = []; s.items.forEach(it => it.sets.forEach(y => { if (y.done) rp.push(y.rpe || E.estRpeFromVloss(y.vloss) || 7.5); }));
      const rpe = rp.length ? rp.reduce((p, q) => p + q, 0) / rp.length : 7;
      return a + (x.dur * rpe) / 6 * 0.6 * (s.addon ? 0.6 : 1);
    }, 0);
    return c + l;
  }

  /** Weekly (7-day) cardio + extra-walking stimulus per muscle, in hard-set equivalents (for plan volume). */
  function weeklyEnduranceLoad(st) {
    const now = Date.now(); const from = now - 7 * DAY; const L = {};
    (st.cardio || []).filter(c => c.start > from).forEach(c => { const ms = window.Energy.cardioMuscleSets(c, st.profile, st.health); for (const m in ms) L[m] = (L[m] || 0) + ms[m]; });
    excessSteps(st.health, st.cardio, from).forEach(p => { for (const m in STEP_MUS) L[m] = (L[m] || 0) + STEP_MUS[m] * p.steps / 10000; });
    return L;
  }

  /** Hours until each muscle is back to `target`% recovered (0 = already there, null = more than 5 days). */
  function etas(st, target) {
    const now = Date.now(); const l48 = load48(st); const out = {}; const left = new Set(Object.keys(E.MUSCLES)); target = target || 90;
    for (let h = 0; h <= 120 && left.size; h += h < 24 ? 2 : 4) {
      const f = muscleFatigue(st.sessions, now + h * H, st.health, st.cardio, st.profile, { load48: l48 });
      left.forEach(m => { if (100 - (f[m] || 0) >= target) { out[m] = h; left.delete(m); } });
    }
    left.forEach(m => { out[m] = null; }); return out;
  }

  E.muscleFatigue = muscleFatigue;
  window.Recovery = { muscleFatigue, etas, familiarity, load48, stepBaseline, excessSteps, weeklyEnduranceLoad, FAST_TAU };
})();
