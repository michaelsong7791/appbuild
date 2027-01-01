/* Forge — screens for signals.js */
(function () {
  'use strict';
  const E = window.Engine, F = window.F, A = F.actions, I = window.I, B = window.Bridge, G = window.Signals, esc = F.esc; const S = () => F.S(); const DAY = 864e5;
  const hm = m => Math.floor(m / 60) + 'h ' + String(Math.round(m % 60)).padStart(2, '0') + 'm';
  A.signals = () => F.push({ t: 'signals' });
  F.signalsLink = () => { const st = S(); const s = (st.health || {}).sig; return (s && s.strain ? '<div class="small" style="color:var(--warm);margin-top:6px">Your sleeping heart rate has been well above normal. Take it easier today.</div>' : '') + '<button class="link-btn" style="margin-top:8px" data-a="signals">Watch data in detail ›</button>'; };

  function stageBar(n) {
    if (n.deep == null) return ''; const P = [['Deep', n.deep, '#5b6cff'], ['REM', n.rem, '#b18cff'], ['Light', n.light, '#6aa8ff'], ['Awake', n.awake, 'var(--surface3)']]; const t = P.reduce((a, x) => a + x[1], 0) || 1;
    return '<div style="display:flex;height:14px;border-radius:7px;overflow:hidden;margin:12px 0 8px">' + P.map(x => '<i style="width:' + 100 * x[1] / t + '%;background:' + x[2] + '"></i>').join('') + '</div><div class="row wrap" style="gap:12px">' + P.map(x => '<span class="small"><i style="display:inline-block;width:9px;height:9px;border-radius:3px;margin-right:5px;background:' + x[2] + '"></i>' + x[0] + ' <b>' + hm(x[1]) + '</b></span>').join('') + '</div>';
  }
  const row = (k, x, unit, hi, dp) => { if (!x || x.v == null) return ''; const f = v => (+v).toFixed(dp || 0); const off = x.ok && Math.abs(x.z) >= 2; const bad = off && (hi ? x.z > 0 : x.z < 0); return '<div class="li"><div class="grow">' + k + '<div class="tiny muted">' + (x.ok ? 'Your usual: ' + f(x.base - x.sd) + '–' + f(x.base + x.sd) + unit : 'Learning your normal, ' + x.n + ' of 5 nights') + '</div></div><b style="color:var(--' + (bad ? 'warm' : 'text') + ')">' + f(x.v) + unit + '</b></div>'; };

  F.screens.signals = () => {
    const st = S(), hl = st.health || {}, s = hl.sig || { ok: false }, N = (st.nights || []).slice(-30); const ints = F.UI.integrations.hc || {};
    let h = '<div class="screen"><div class="top"><button class="icon-btn" data-a="back">' + I.back + '</button><h2>Watch data</h2></div><div class="body" data-scroll="sig"><div class="page" style="max-width:820px">';
    if (ints.granted && ints.all === false) h += '<div class="card tight"><b>More data is available</b><div class="small muted" style="margin:4px 0 10px">Allow blood oxygen, breathing rate, VO₂ max, speed and power so Forge can use them.</div><button class="btn primary sm" data-a="connectHealth">Allow access</button></div>';
    if (s.ok) {
      const n = s.night; h += '<div class="card"><div class="card-h"><h3>Last night</h3><span class="small muted">' + new Date(n.s).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) + ' – ' + new Date(n.e).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) + '</span></div><div class="row between"><div><div class="num" style="font-size:34px">' + hm(n.min) + '</div><div class="small muted">asleep' + (n.eff != null ? ' · ' + n.eff + '% of time in bed' : '') + '</div></div><div style="text-align:right"><b>' + (s.short ? '−' + hm(s.short) : 'Enough') + '</b><div class="small muted">vs your ' + hm(s.need) + '</div></div></div>' + stageBar(n) + '</div>';
      h += '<div class="card"><div class="card-h"><h3>Overnight vs your normal</h3></div><div class="list">' + row('Lowest heart rate (30 min)', s.low, ' bpm', true) + row('Blood oxygen', s.spo2, '%', false) + row('Breathing rate', s.resp, '/min', true, 1) + row('HRV', s.hrv, ' ms', false) + '</div>' + (s.strain ? '<div class="small" style="margin-top:10px;color:var(--warm)">Your heart worked harder than usual for two nights. Hard training, alcohol, heat, stress or a coming illness can all do this. An easier day makes sense.</div>' : '') + '</div>';
    } else h += '<div class="card"><h3>No sleep data for last night yet</h3><p class="small muted" style="margin:8px 0 0">Wear your watch to bed and open Samsung Health in the morning so it syncs.</p></div>';
    const lows = N.filter(n => n.low != null); if (lows.length >= 3) h += '<div class="card"><div class="card-h"><h3>Sleeping heart rate</h3><span class="small muted">lowest 30 min · ' + lows.length + ' nights</span></div>' + F.lineChart(lows.map(n => [n.d, n.low]), { color: 'var(--hot)' }) + '<div class="small muted" style="margin-top:6px">A slow drift down usually means fitter. A jump up means recovery is incomplete.</div></div>';
    if (N.length >= 3) h += '<div class="card"><div class="card-h"><h3>Time asleep</h3><span class="small muted">hours</span></div>' + F.lineChart(N.map(n => [n.d, Math.round(n.min / 6) / 10]), { color: 'var(--info)' }) + '</div>';
    // coverage
    const has = k => N.some(n => n[k] != null); const dens = avgN(N); const C = [['Sleep and stages', has('deep')], ['Heart rate during sleep', has('low') ? (dens < 40 ? 'Sparse' : true) : false], ['Blood oxygen', has('spo2')], ['Breathing rate', has('resp'), 1], ['VO₂ max', hl.vo2max ? Math.round(hl.vo2max * 10) / 10 : false], ['HRV', has('hrv'), 1], ['Steps', !!(hl.stepsDaily || []).length]];
    h += '<div class="card"><div class="card-h"><h3>What Forge receives</h3></div><div class="list">' + C.map(([k, v, sam]) => '<div class="li"><div class="grow">' + k + (!v && sam ? '<div class="tiny muted">Samsung Health doesn’t share this with other apps</div>' : '') + '</div><b style="color:var(--' + (v === 'Sparse' ? 'warm' : v ? 'fresh' : 'dim') + ')">' + (v === true ? '✓' : v || '—') + '</b></div>').join('') + '</div><div class="small muted" style="margin-top:10px">For the most detail: in Samsung Health on the watch, set heart rate to measure continuously, and start a workout there when you lift without the Forge watch app. Samsung sends readings in batches, so new data can lag.</div></div>';
    return h + '<div class="tiny dim">Wellness estimates, not medical measurements. Ask a clinician about readings that worry you.</div></div></div></div>';
  };
  const avgN = N => { const v = N.map(n => n.n || 0); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : 0; };

  /** Heart rate for lifting sessions often reaches the phone long after the workout, so keep looking for a few days. */
  F.fillSignals = async () => {
    const st = S(); const L = st.sessions.filter(s => s.end && s.date > Date.now() - 4 * DAY && (!(s.hr || []).length || s.hrSource === 'health') && !s.hrDone);
    for (const s of L) {
      try {
        const r = await B.call('hc.readHeartRate', { start: s.date, end: s.end + 90e3 }); const x = (r.samples || []).map(y => [y.t, y.bpm]);
        if (x.length > (s.hr || []).length) { s.hr = x; s.hrSource = 'health'; G.attachSets(s); s.energy = window.Energy.strengthEnergy(s, st); }
        if (Date.now() - s.end > 1.5 * DAY) s.hrDone = 1;
      } catch (e) { return; }
    }
  };
  F.setHrCard = s => {
    const rows = s.items.map(it => { const d = it.sets.filter(x => x.hrMax); if (!d.length) return ''; const r = d.filter(x => x.hrr != null); const e = E.ex(it.exId); return '<div class="li"><div class="grow ellipsis">' + esc(it.alias || (e ? e.n : it.exId)) + '</div><div style="text-align:right;flex:none"><b>♥ ' + Math.max(...d.map(x => x.hrMax)) + '</b> <span class="small muted">peak' + (r.length ? ' · −' + Math.round(r.reduce((a, x) => a + x.hrr, 0) / r.length) + ' in 1 min' : '') + '</span></div></div>'; }).join(''); if (!rows) return '';
    const f = G.fade(s); return '<div class="card"><div class="card-h"><h3>Heart rate by exercise</h3></div><div class="list">' + rows + '</div>' + (f ? '<div class="small muted" style="margin-top:10px">One minute after a set your heart rate dropped ' + f.first + ' bpm early on and ' + f.last + ' bpm near the end. ' + (f.last < f.first * 0.7 ? 'Recovery faded, so longer rests may help.' : 'Recovery held up well.') + '</div>' : '') + '</div>';
  };
  const old = F.coachToday; F.coachToday = () => {
    const st = S(); let h = old(); if (!st.settings.hcGranted) return h; const u = G.unlogged(st).pop(); if (!u) return h;
    return h + '<div class="card tight"><div class="row"><div style="font-size:26px">❓</div><div class="grow"><b>Were you active?</b><div class="small muted">Your heart rate averaged ' + u.hr + ' for ' + u.min + ' min from ' + new Date(u.s).toLocaleTimeString([], { weekday: 'short', hour: 'numeric', minute: '2-digit' }) + ', with no workout logged.</div></div></div><div class="row" style="gap:8px;margin-top:10px"><button class="btn sm primary" data-a="logSpotted" data-id="' + u.id + '">Log it</button><button class="btn sm ghost" data-a="hideSpotted" data-id="' + u.id + '">Not exercise</button></div></div>';
  };
  A.logSpotted = d => { const u = G.unlogged(S()).find(x => x.id === d.id); if (!u) return; F.UI.cdDraft = { type: window.Coach.sportOf(S()), min: u.min, distKm: null, hrAvg: u.hr, rpe: 5, when: 'today', startAt: u.s, endAt: u.e }; F.sheet({ t: 'cardio' }); };
  A.hideSpotted = d => { const st = S(); st.unlogHide = (st.unlogHide || []).concat(d.id).slice(-30); F.save(); F.render(); };
})();
