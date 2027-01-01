/* Forge — Six-Pack Builder: abs are trained like any other muscle, with progressive overload. */
(function () {
  'use strict';
  const E = window.Engine, F = window.F, A = F.actions, esc = F.esc; const S = () => F.S(); const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const P = window.ADDONS.find(p => p.id === 'sixpack'); const WT = 1; // loaded: reps 10–15, weight climbs instead
  // [exercise, unit, [easy, mid, top], loaded?] from easiest to hardest; rungs you don't have gear for are skipped
  const L = {
    curl: { n: 'Curl', d: 'Front of the abs', r: [['Crunches', 'r', [12, 16, 20]], ['Crunch_-_Hands_Overhead', 'r', [10, 14, 18]], ['Exercise_Ball_Crunch', 'r', [10, 14, 18]], ['Jackknife_Sit-Up', 'r', [8, 10, 12]], ['x_v_up', 'r', [6, 9, 12]], ['Weighted_Crunches', 'r', [10, 12, 15], WT], ['Cable_Crunch', 'r', [10, 12, 15], WT]] },
    raise: { n: 'Leg raise', d: 'Lower abs emphasis', r: [['Reverse_Crunch', 'r', [10, 12, 15]], ['Bent-Knee_Hip_Raise', 'r', [10, 12, 15]], ['Flat_Bench_Lying_Leg_Raise', 'r', [8, 10, 13]], ['x_hanging_knee', 'r', [7, 10, 13]], ['Hanging_Leg_Raise', 'r', [5, 8, 11]], ['x_toes_to_bar', 'r', [4, 6, 9]]] },
    brace: { n: 'Brace', d: 'Deep core, no arching', r: [['Dead_Bug', 'r', [8, 10, 12]], ['Plank', 's', [30, 45, 60]], ['x_hollow_hold', 's', [20, 30, 40]], ['x_hollow_rock', 'r', [10, 14, 18]], ['Suspended_Fallout', 'r', [6, 9, 12]], ['Ab_Roller', 'r', [5, 8, 11], 0, 1], ['x_dragon_flag', 'r', [3, 5, 7]]] },
    side: { n: 'Obliques', d: 'Sides and twist control', r: [['Cross-Body_Crunch', 'r', [10, 14, 18]], ['Side_Bridge', 's', [20, 30, 40]], ['Russian_Twist', 'r', [16, 20, 26]], ['Side_Jackknife', 'r', [8, 11, 14]], ['v_band_pallof', 'r', [10, 12, 15]], ['v_band_woodchop', 'r', [10, 12, 15]], ['Pallof_Press', 'r', [10, 12, 15], WT], ['Standing_Cable_Wood_Chop', 'r', [10, 12, 15], WT]] },
  };
  const SLOTS = [['curl', 'raise', 'side'], ['brace', 'side', 'curl'], ['raise', 'brace', 'curl', 'side']];
  const WEEK = [2, 3, 3, 2, 3, 3, 4, 3]; const NOTE = ['Learn the moves', 'Build', 'Build', 'Lighter week', 'Push', 'Push', 'Hardest week', 'Finish strong'];
  const has = r => { const e = E.ex(r[0]); const eq = S().profile.equipment || []; return !!e && E.hasEquip(e, eq) && (!r[4] || ['barbell', 'cable', 'machine'].some(x => eq.includes(x))); }; // ab wheel: gyms have one, a bodyweight-only setup may not
  const near = (k, i, dir) => { const r = L[k].r; for (let j = i; j >= 0 && j < r.length; j += dir) if (has(r[j])) return j; return -1; };
  function lv(k) {
    const st = S(); const c = (st.addons || {}).sixpack || {}; const start = { beginner: 0, intermediate: 1, advanced: 2 }[st.profile.experience] || 0;
    const x = (c.lv && c.lv[k]) || { r: start, s: 0 }; let r = near(k, clamp(x.r, 0, L[k].r.length - 1), -1); if (r < 0) r = near(k, 0, 1); return { r: Math.max(0, r), s: clamp(x.s, 0, 2) };
  }
  const injured = m => { const p = S().profile.pain; return !!(p && p[m] && p[m].lvl === 'injured'); };
  P.resolve = i => {
    const w = Math.floor(i / 3), slots = SLOTS[i % 3]; const sets = Math.max(2, WEEK[w] - (slots.length > 3 ? 1 : 0));
    return slots.filter(k => !(k === 'raise' && injured('lower back'))).map(k => { const x = lv(k), R = L[k].r[x.r]; const wt = R[3]; return [R[0], sets, wt ? R[2][2] : R[2][x.s], R[1], wt ? 75 : R[1] === 's' ? 40 : 50, null, wt ? R[2][0] : undefined]; });
  };
  /** One step up when every set hit its target, one step down when you fell well short. Returns readable changes. */
  P.adapt = session => {
    const c = F.progCfg('sixpack'); c.lv = c.lv || {}; c.start = c.start || Object.fromEntries(Object.keys(L).map(k => [k, lv(k)])); const out = [];
    session.items.forEach(it => {
      const k = Object.keys(L).find(k2 => L[k2].r.some(r => r[0] === it.exId)); if (!k) return; const cur = lv(k); const R = L[k].r[cur.r]; if (R[0] !== it.exId) return; // swapped or redone at another level
      const d = it.sets.filter(x => x.done); if (!d.length) return; const top = R[2][cur.s]; const nm = E.ex(R[0]).n; let n = { r: cur.r, s: cur.s };
      if (R[3]) { if (d.length >= 2 && d.reduce((a, x) => a + x.r, 0) / d.length < R[2][0] * 0.6) { const q = near(k, cur.r - 1, -1); if (q >= 0) n = { r: q, s: 2 }; } } // loaded: the weight does the progressing
      else if (d.length >= 2 && d.every(x => x.r >= top) && !d.every(x => x.rpe >= 10)) { if (cur.s < 2) n.s++; else { const q = near(k, cur.r + 1, 1); if (q >= 0) n = { r: q, s: 0 }; } }
      else if (d.reduce((a, x) => a + x.r, 0) / d.length < top * 0.75) { if (cur.s > 0) n.s--; else { const q = near(k, cur.r - 1, -1); if (q >= 0) n = { r: q, s: 1 }; } }
      c.lv[k] = n; if (n.r !== cur.r) out.push(L[k].n + ': ' + (n.r > cur.r ? 'moving up to ' : 'stepping back to ') + E.ex(L[k].r[n.r][0]).n); else if (n.s !== cur.s) { const u = R[1] === 's' ? ' s' : ' reps'; out.push(nm + ': ' + top + ' → ' + R[2][n.s] + u); }
    });
    c.log = out; return out;
  };
  // ---------- program page extras ----------
  P.extra = () => {
    const st = S(), c = (st.addons || {}).sixpack || {}; const nx = F.addonNext(P); const w = nx < 0 ? 7 : Math.floor(nx / 3);
    let h = '<div class="card"><div class="card-h"><h3>Your ab ladders</h3><span class="small muted">Week ' + (w + 1) + ' · ' + NOTE[w] + '</span></div>';
    Object.keys(L).forEach(k => {
      const x = lv(k), R = L[k].r[x.r]; const av = L[k].r.map((r, i) => i).filter(i => has(L[k].r[i])); const pos = av.indexOf(x.r); const nxt = av[pos + 1];
      h += '<div style="margin-top:12px"><div class="row between"><b>' + L[k].n + '</b><span class="small muted">' + L[k].d + '</span></div><div class="row" style="gap:4px;margin:6px 0">' + av.map((i, q) => '<i style="flex:1;height:7px;border-radius:4px;background:' + (q < pos ? 'var(--fresh)' : q === pos ? 'linear-gradient(90deg,var(--accent) ' + (R[3] ? 100 : (x.s + 1) * 33) + '%,var(--surface3) 0)' : 'var(--surface3)') + '"></i>').join('') + '</div><div class="small">' + esc(E.ex(R[0]).n) + ' · ' + (R[3] ? R[2][0] + '–' + R[2][2] + ' reps, weight climbs' : R[2][x.s] + (R[1] === 's' ? ' s' : ' reps')) + (nxt != null ? ' <span class="muted">→ next: ' + esc(E.ex(L[k].r[nxt][0]).n) + '</span>' : '') + '</div></div>';
    });
    if ((c.log || []).length) h += '<div class="small muted" style="margin-top:14px">After your last session: ' + c.log.map(esc).join(' · ') + '</div>';
    h += '</div>';
    // body-fat context
    const b = (st.body || []).filter(x => x.bf != null && x.bf !== '').sort((a, q) => a.t - q.t); const last = b[b.length - 1]; const f = st.profile.sex === 'f'; const R = f ? [18, 23] : [10, 15];
    const past = last && b.filter(x => x.t <= last.t - 21 * 864e5).pop();
    h += '<div class="card"><div class="card-h"><h3>When abs show</h3></div><div class="small muted">These sessions build the muscle. Fat comes off the whole body, not from the area you train, so how visible your abs are depends mostly on overall body fat. For many ' + (f ? 'women' : 'men') + ' that is somewhere around ' + R[0] + '–' + R[1] + '%, and it varies a lot with genetics.</div>';
    if (last) h += '<div class="stats" style="grid-template-columns:1fr 1fr;margin-top:12px"><div class="stat"><div class="num">' + (+last.bf).toFixed(1) + '%</div><div class="lbl">Latest reading</div></div><div class="stat"><div class="num">' + (past ? (last.bf - past.bf > 0 ? '+' : '') + (last.bf - past.bf).toFixed(1) : '—') + '</div><div class="lbl">' + (past ? 'Since ' + F.fmtDate(past.t) : 'Trend needs 3 weeks') + '</div></div></div><div class="small muted" style="margin-top:10px">' + (last.bf <= R[1] ? 'You’re already in that range. Muscle and strength will do more for you now than getting leaner.' : 'Slow and steady works best: lose no more than about 0.5–1% of body weight a week, keep protein up and keep lifting.') + ' Watch readings swing by a few points, so follow the trend, not one number.</div>';
    else h += '<div class="small muted" style="margin-top:8px">A body-composition scan on your watch will show your trend here.</div>';
    return h + '</div>';
  };
  window.SixPack = { L, lv };
})();
