/* Forge — wearable signals. Turns raw watch data (via Health Connect) into nightly numbers judged against YOUR normal range.
   Samsung Health does not share HRV or resting heart rate, so heart rate during sleep does that job. */
(function () {
  'use strict';
  const E = window.Engine, N = window.Energy; const H = 36e5, DAY = 864e5, MIN = 6e4; const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const med = a => { const v = a.slice().sort((x, y) => x - y); const n = v.length; return n ? (n % 2 ? v[(n - 1) / 2] : (v[n / 2 - 1] + v[n / 2]) / 2) : null; };
  const avg = a => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : null); const r1 = x => Math.round(x * 10) / 10;

  // ---------- nights ----------
  /** Raw sleep sessions (several apps may log one night) → one record per wake-up day. */
  function summarise(raw) {
    const by = {}; (raw || []).forEach(x => { if (x.end - x.start < 20 * MIN) return; const k = E.startOfDay(x.end); (by[k] = by[k] || []).push(x); });
    return Object.keys(by).map(Number).sort((a, b) => a - b).map(d => {
      const L = by[d].sort((a, b) => ((b.stages ? 1 : 0) - (a.stages ? 1 : 0)) * 2 * H + (b.end - b.start) - (a.end - a.start)); const m = L[0]; if (m.end - m.start < 2 * H) return null; // only a nap so far
      const o = { d, s: m.start, e: m.end }; const inBed = (m.end - m.start) / MIN; const g = m.stages;
      if (g && (g.deep || g.rem || g.light || g.asleep)) { ['deep', 'rem', 'light', 'awake'].forEach(k => { o[k] = Math.round(g[k] || 0); }); o.min = Math.round((g.deep || 0) + (g.rem || 0) + (g.light || 0) + (g.asleep || 0)); o.eff = clamp(Math.round(100 * o.min / inBed), 0, 100); } else o.min = Math.round(inBed);
      o.nap = Math.round(L.slice(1).filter(x => x.start >= m.end || x.end <= m.start).reduce((a, x) => a + (x.end - x.start) / MIN, 0));
      const hr = (m.hr || []).filter(x => x[1] > 28 && x[1] < 160); o.n = hr.length;
      if (hr.length >= 12) { // lowest 30 minutes: steadier than a single lowest beat
        let lo = Infinity; for (let i = 0; i < hr.length; i++) { const w = []; for (let j = i; j < hr.length && hr[j][0] < hr[i][0] + 30 * MIN; j++) w.push(hr[j][1]); if (w.length >= 3) lo = Math.min(lo, med(w)); }
        if (isFinite(lo)) o.low = r1(lo); o.hr = r1(med(hr.map(x => x[1])));
      }
      ['spo2', 'resp', 'hrv'].forEach(k => { if (m[k] != null) o[k] = r1(m[k]); });
      return o;
    }).filter(Boolean);
  }
  function store(st, raw) { const nu = summarise(raw); const m = {}; (st.nights || []).forEach(n => { m[n.d] = n; }); nu.forEach(n => { const old = m[n.d]; if (!old || n.min >= old.min - 15 || n.n >= old.n) m[n.d] = n; }); st.nights = Object.values(m).sort((a, b) => a.d - b.d).slice(-120); }

  /** Value vs your own last 28 nights: centre = median, spread = robust SD with a floor so tiny wobbles don't alarm. */
  function versus(list, k, v, floor) { const b = list.map(n => n[k]).filter(x => x != null); if (v == null || b.length < 5) return { v, n: b.length, ok: false }; const c = med(b); const sd = Math.max(floor, 1.4826 * med(b.map(x => Math.abs(x - c)))); return { v, n: b.length, ok: true, base: r1(c), sd: r1(sd), z: (v - c) / sd }; }

  function today(st, now) {
    now = now || Date.now(); const all = st.nights || []; const t0 = E.startOfDay(now); const cur = all.find(n => n.d === t0); const prev = all.filter(n => n.d < t0 && n.d >= t0 - 29 * DAY);
    const o = { ok: !!cur, nights: prev.length + (cur ? 1 : 0) }; if (!cur) return o;
    o.night = cur; o.need = Math.round(prev.length >= 5 ? clamp(med(prev.map(n => n.min)), 420, 510) : 450); const total = cur.min + Math.min(90, cur.nap || 0);
    o.short = Math.max(0, o.need - total); o.debt = Math.round([0, 1, 2].reduce((a, i) => { const d = E.startOfDay(t0 - i * DAY + 2 * H); const n = all.find(x => x.d === d); return a + (n ? Math.max(0, o.need - n.min - Math.min(90, n.nap || 0)) : 0); }, 0));
    o.low = versus(prev, 'low', cur.low, 1.5); o.hrv = versus(prev, 'hrv', cur.hrv, 4); o.resp = versus(prev, 'resp', cur.resp, 0.5); o.spo2 = versus(prev, 'spo2', cur.spo2, 1); o.eff = versus(prev, 'eff', cur.eff, 3);
    const dr = n => (n.deep != null ? n.deep + n.rem : null); o.restor = versus(prev.map(n => ({ x: dr(n) })), 'x', dr(cur), 15);
    const y = all.filter(n => n.d < t0).pop(); const yz = y && y.d >= t0 - 1.1 * DAY ? versus(prev.filter(n => n !== y), 'low', y.low, 1.5) : null;
    o.strain = !!(o.low.ok && o.low.z >= 2 && ((yz && yz.ok && yz.z >= 1.5) || (o.resp.ok && o.resp.z >= 2)));
    return o;
  }

  function readiness(health, extra) {
    const s = health.sig; let score = 86; const parts = []; const hm = m => Math.floor(m / 60) + 'h ' + String(Math.round(m % 60)).padStart(2, '0') + 'm'; const sg = x => (x >= 0 ? '+' : '−') + Math.abs(x).toFixed(1);
    if (extra.load48) { const pen = clamp((extra.load48 - 60) / 12, 0, 18); score -= pen; parts.push({ k: 'Training load 48h', v: Math.round(extra.load48) + ' TRIMP', good: pen < 6 }); }
    const sp = clamp(s.short / 60 * 8, 0, 26) + clamp((s.debt - s.short) / 60 * 2, 0, 6); score -= sp > 0 ? sp : -3; parts.push({ k: 'Asleep', v: hm(s.night.min) + (s.night.nap >= 20 ? ' + nap' : ''), good: s.short < 45 });
    if (s.restor.ok) { score -= clamp(-s.restor.z * 2, -2, 5); parts.push({ k: 'Deep + REM', v: hm(s.restor.v), good: s.restor.z > -1.5 }); } // watches only estimate stages, so this counts little
    if (s.low.ok) { score -= clamp(s.low.z * 6, -5, 22); parts.push({ k: 'Sleeping HR', v: Math.round(s.low.v) + ' bpm (' + sg(s.low.v - s.low.base) + ')', good: s.low.z < 1.5 }); } else if (s.low.v != null) parts.push({ k: 'Sleeping HR', v: Math.round(s.low.v) + ' bpm · learning ' + Math.min(5, s.low.n) + '/5', good: true });
    if (s.hrv.ok) { score -= clamp(-s.hrv.z * 6, -5, 20); parts.push({ k: 'HRV', v: Math.round(s.hrv.v) + ' ms (' + sg(s.hrv.v - s.hrv.base) + ')', good: s.hrv.z > -1.5 }); }
    if (s.resp.ok) { score -= clamp((s.resp.z - 1) * 4, 0, 10); parts.push({ k: 'Breathing rate', v: s.resp.v.toFixed(1) + '/min', good: s.resp.z < 2 }); }
    if (s.strain) score -= 6;
    return { score: Math.round(clamp(score, 5, 100)), parts, strain: s.strain };
  }

  /** Called with fresh recovery data `h` before it is stored. */
  async function refresh(st, h) {
    const B = window.Bridge; const have = (st.nights || []).length;
    try { const r = await B.call('hc.readNights', { since: Date.now() - (have >= 5 ? 4 : 30) * DAY }); store(st, r.nights); if (r.vo2max) h.vo2max = r.vo2max; } catch (e) { }
    const s = today(st); h.sig = s;
    const lows = (st.nights || []).slice(-10).filter(n => n.low && n.d > Date.now() - 12 * DAY).map(n => n.low); if (!h.rhrReal && lows.length >= 3) h.restingHr = Math.round(med(lows)); // steady base for heart-rate zones
    if (s.ok) h.sleepH = s.night.min / 60;
    try { st.dayHr = (await B.call('hc.readDayHr', { since: Date.now() - 40 * H })).bins || []; } catch (e) { }
  }

  // ---------- heart rate inside a workout ----------
  function mergeHr(a, b) { const m = new Map((a || []).concat(b || []).map(x => [Math.round(x[0] / 1000), [x[0], x[1]]])); return [...m.values()].sort((x, y) => x[0] - y[0]); }
  /** Peak, average and 60-second recovery for each logged set, when readings are dense enough to mean something. */
  function attachSets(s) {
    const hr = s.hr || []; if (hr.length < 20) return 0; const gaps = hr.slice(1).map((x, i) => x[0] - hr[i][0]); if (med(gaps) > 20e3) return 0;
    const all = []; s.items.forEach(it => it.sets.forEach(x => { if (x.done && x.t) all.push(x); })); all.sort((a, b) => a.t - b.t); let n = 0;
    all.forEach((x, i) => {
      const from = Math.max(x.t - 60e3, i ? all[i - 1].t + 10e3 : s.date); const w = hr.filter(p => p[0] >= from && p[0] <= x.t + 12e3).map(p => p[1]); if (w.length < 2) return;
      if (x.hrAvg == null) x.hrAvg = Math.round(avg(w)); if (x.hrMax == null) x.hrMax = Math.max(...w); n++;
      const nextT = all[i + 1] ? all[i + 1].t : Infinity; if (x.hrr == null && nextT - x.t > 75e3) { const pk = Math.max(...w); const l = hr.filter(p => p[0] >= x.t + 52e3 && p[0] <= x.t + 68e3).map(p => p[1]); if (l.length) x.hrr = Math.round(pk - avg(l)); }
    });
    return n;
  }
  /** How recovery between sets changed: median of the first third vs the last third. */
  function fade(s) { const v = []; s.items.forEach(it => it.sets.forEach(x => { if (x.done && x.t && x.hrr != null && x.hrMax > 95) v.push([x.t, x.hrr]); })); if (v.length < 6) return null; v.sort((a, b) => a[0] - b[0]); const k = Math.floor(v.length / 3); const a = med(v.slice(0, k).map(x => x[1])), b = med(v.slice(-k).map(x => x[1])); return { first: Math.round(a), last: Math.round(b), n: v.length }; }
  function restText(a, bpm, st) { if (!a || !a.rest || !bpm) return ''; const rest = N.hrRest(st.profile, st.health), max = N.hrMax(st.profile); const f = (bpm - rest) / (max - rest); return '♥ ' + bpm + ' · ' + (f < 0.4 ? 'heart rate has settled' : f < 0.55 ? 'coming down' : 'still high'); }

  // ---------- efforts nobody logged ----------
  function unlogged(st, now) {
    now = now || Date.now(); const b = st.dayHr || []; const rest = N.hrRest(st.profile, st.health), max = N.hrMax(st.profile); const thr = rest + 0.45 * (max - rest); const out = []; let cur = null;
    const close = () => { if (cur && cur.e - cur.s >= 15 * MIN && cur.v.length >= 3) out.push({ id: 'u' + cur.s, s: cur.s, e: cur.e, min: Math.round((cur.e - cur.s) / MIN), hr: Math.round(avg(cur.v)) }); cur = null; };
    b.forEach(([t, v]) => { if (v >= thr) { if (cur && t - cur.e <= 6 * MIN) { cur.e = t + 5 * MIN; cur.v.push(v); } else { close(); cur = { s: t, e: t + 5 * MIN, v: [v] }; } } else if (cur && t - cur.e > 5 * MIN) close(); }); close();
    const busy = st.sessions.map(x => [x.date, x.end || x.date + H]).concat((st.cardio || []).map(c => [c.start, c.end || c.start + c.min * MIN])); if (st.active) busy.push([st.active.date, now]);
    return out.filter(x => x.e < now - 45 * MIN && x.e > now - 30 * H && !(st.unlogHide || []).includes(x.id) && !busy.some(([s, e]) => x.s < e + 15 * MIN && x.e > s - 15 * MIN));
  }
  window.Signals = { summarise, store, versus, today, readiness, refresh, mergeHr, attachSets, fade, restText, unlogged, med };
})();
