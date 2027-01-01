/* Forge — add-on programs, cardio log/import, body measurements, energy views. */
(function () {
  'use strict';
  const E = window.Engine, N = window.Energy, F = window.F, I = window.I, A = F.actions, esc = F.esc, V = F.views, B = window.Bridge;
  const S = () => F.S();
  const ADD = () => window.ADDONS || [];
  const cmUnit = () => (F.u() === 'lb' ? 'in' : 'cm');
  const toCm = v => (F.u() === 'lb' ? v * 2.54 : v);
  const fromCm = v => (v == null ? null : F.u() === 'lb' ? Math.round(v / 2.54 * 10) / 10 : Math.round(v * 10) / 10);
  const distU = () => (F.u() === 'lb' ? 'mi' : 'km');
  const toKm = v => (F.u() === 'lb' ? v * 1.609344 : v);
  const fromKm = v => (v == null ? null : F.u() === 'lb' ? v / 1.609344 : v);
  const energyCard = (e, title) => '<div class="card"><div class="card-h"><h3>' + (title || 'Calories') + '</h3><span class="tag">' + esc(e.method) + '</span></div><div class="stats"><div class="stat"><div class="num">' + e.active + '</div><div class="lbl">Active kcal</div></div><div class="stat"><div class="num" style="color:var(--gold)">+' + e.epoc + '</div><div class="lbl">Afterburn</div></div><div class="stat"><div class="num">' + e.total + '</div><div class="lbl">Total</div></div></div><div class="tiny dim" style="margin-top:8px">Afterburn (EPOC) = extra calories your body burns recovering over the next ~' + e.epocH + ' h. Active excludes your resting metabolism, so it matches what Samsung Health calls active calories.</div></div>';
  F.energyCard = energyCard;

  // =====================================================================
  // ADD-ON PROGRAMS
  // =====================================================================
  F.addonNext = p => { const pr = S().addons[p.id] || { done: [] }; const i = p.sessions.findIndex((s, k) => !pr.done.includes(k)); return i; };
  V.addonsList = () => {
    const st = S();
    return '<div class="grid two">' + ADD().map(p => {
      const pr = st.addons[p.id] || { done: [] }; const n = pr.done.length; const nx = F.addonNext(p);
      return '<button class="card tight li-btn" data-a="addon" data-id="' + p.id + '" style="text-align:left"><div class="row"><div style="width:52px;height:52px;border-radius:14px;flex:none;display:flex;align-items:center;justify-content:center;font-size:26px;background:color-mix(in oklab,' + p.color + ' 18%,var(--surface2))">' + p.icon + '</div><div class="grow"><b style="font-size:16px">' + esc(p.name) + '</b><div class="small muted">' + p.sessions.length + ' sessions · ~' + p.min + ' min · ' + esc(p.level) + '</div><div class="bar" style="margin-top:8px"><i style="width:' + (100 * n / p.sessions.length) + '%;background:' + p.color + '"></i></div></div><div class="small muted" style="text-align:right;width:52px">' + (nx < 0 ? '✓ Done' : n + '/' + p.sessions.length) + '</div></div></button>';
    }).join('') + '</div>';
  };
  A.addon = d => F.push({ t: 'addon', id: d.id });
  function addonScreen(top) {
    const p = ADD().find(x => x.id === top.id); if (!p) return '';
    const pr = S().addons[p.id] || { done: [] }; const nx = F.addonNext(p);
    let h = '<div class="screen"><div class="top"><button class="icon-btn" data-a="back">' + I.back + '</button><h2>' + esc(p.name) + '</h2></div><div class="body" data-scroll="addon"><div class="page" style="max-width:820px">';
    h += '<div class="card hero" style="background:radial-gradient(120% 140% at 100% 0%, color-mix(in oklab,' + p.color + ' 30%,transparent), var(--surface) 60%)"><div class="hero-in"><div style="font-size:44px">' + p.icon + '</div><div class="grow"><div class="kicker" style="color:' + p.color + '">Add-on program</div><p style="margin:6px 0 0">' + esc(p.desc) + '</p><div class="small muted" style="margin-top:6px">' + pr.done.length + ' of ' + p.sessions.length + ' sessions done · do one at a time, any day</div></div></div></div>';
    h += '<div class="card tight" style="padding-top:2px;padding-bottom:2px">' + p.sessions.map((s, i) => {
      const done = pr.done.includes(i); const isNext = i === nx;
      return '<div class="exrow"><div class="thumb" style="width:44px;height:44px;display:flex;align-items:center;justify-content:center;background:' + (done ? 'var(--fresh)' : isNext ? p.color : 'var(--surface2)') + ';color:' + (done || isNext ? '#111' : 'var(--muted)') + ';font-family:var(--display);font-size:20px;font-weight:700">' + (done ? '✓' : i + 1) + '</div><div class="grow"><div class="nm">' + esc(s.t) + '</div><div class="sub ellipsis">' + s.items.map(it => esc(it[5] || (E.ex(it[0]) || {}).n || it[0])).join(' · ') + '</div></div><button class="btn sm ' + (isNext ? 'primary' : 'ghost') + '" data-a="startAddon" data-id="' + p.id + '" data-i="' + i + '">' + (done ? 'Redo' : 'Start') + '</button></div>';
    }).join('') + '</div>';
    if (pr.done.length) h += '<button class="btn ghost" data-a="resetAddon" data-id="' + p.id + '">' + I.refresh + 'Restart program</button>';
    return h + '</div></div></div>';
  }
  F.screens = F.screens || {}; F.screens.addon = addonScreen;
  A.startAddon = d => {
    const st = S(); const p = ADD().find(x => x.id === d.id); const s = p.sessions[+d.i];
    if (st.active) { F.toast('Finish your current workout first'); return; }
    const day = { title: p.name + ' · ' + s.t, items: s.items.map(it => ({ exId: it[0], sets: it[1], repMin: it[2], repMax: it[2], unit: it[3] === 's' ? 'sec' : 'reps', rest: it[4], alias: it[5] || null })) };
    st.active = F.buildSession(day, { addon: { prog: p.id, idx: +d.i } });
    F.save(true); F.UI.stack = [{ t: 'workout' }]; F.render(); F.resumeWorkout(); B.vibrate(60);
  };
  A.resetAddon = d => { if (!confirm('Restart this program from session 1?')) return; S().addons[d.id] = { done: [] }; F.save(); F.render(); };

  // =====================================================================
  // CARDIO
  // =====================================================================
  A.logCardio = () => { F.UI.cdDraft = { type: 'run', min: 30, distKm: null, hrAvg: null, rpe: 5, when: 'now' }; F.sheet({ t: 'cardio' }); };
  F.sheets = F.sheets || {};
  F.sheets.cardio = () => {
    const d = F.UI.cdDraft; const T = N.CARDIO[d.type];
    const preview = N.cardioEnergy(cardioFromDraft(d), S());
    let h = '<h2>Log cardio</h2><div class="chips wrap" style="margin:12px 0">' + Object.keys(N.CARDIO).map(k => '<button class="chip ' + (d.type === k ? 'on' : '') + '" data-a="cdSet" data-k="type" data-v="' + k + '">' + N.CARDIO[k].icon + ' ' + esc(N.CARDIO[k].label) + '</button>').join('') + '</div>';
    h += '<div class="row"><div class="field grow"><label>Duration (min)</label><input class="input" type="number" inputmode="numeric" value="' + (d.min || '') + '" data-in="cdIn" data-k="min"></div>' + (T.dist ? '<div class="field grow"><label>Distance (' + distU() + ')</label><input class="input" type="number" inputmode="decimal" step="0.01" value="' + (d.distKm != null ? Math.round(fromKm(d.distKm) * 100) / 100 : '') + '" data-in="cdIn" data-k="dist"></div>' : '') + '</div>' + (['run', 'walk', 'hike', 'cycle'].includes(d.type) ? '<div class="field" style="margin-top:10px"><label>Elevation gain (' + (F.u() === 'lb' ? 'ft' : 'm') + ', optional)</label><input class="input" type="number" inputmode="numeric" value="' + (d.elevM != null ? Math.round(F.u() === 'lb' ? d.elevM * 3.281 : d.elevM) : '') + '" data-in="cdIn" data-k="elev"></div>' : '') + (d.type === 'run_tread' ? '<div class="field" style="margin-top:10px"><label>Treadmill incline (%)</label><input class="input" type="number" inputmode="decimal" value="' + (d.incline || '') + '" data-in="cdIn" data-k="incline"></div>' : '');
    h += '<div class="row" style="margin-top:10px"><div class="field grow"><label>Avg heart rate (optional)</label><input class="input" type="number" inputmode="numeric" value="' + (d.hrAvg || '') + '" data-in="cdIn" data-k="hrAvg"></div>' + ((d.type === 'cycle' || d.type === 'cycle_indoor' || d.type === 'row') ? '<div class="field grow"><label>Avg power W (optional)</label><input class="input" type="number" inputmode="numeric" value="' + (d.watts || '') + '" data-in="cdIn" data-k="watts"></div>' : '') + '</div>';
    h += '<div class="field" style="margin-top:12px"><label>Effort</label><div class="seg">' + [[3, 'Easy'], [5, 'Moderate'], [7, 'Hard'], [9, 'Max']].map(([v, l]) => '<button class="' + (d.rpe === v ? 'on' : '') + '" data-a="cdSet" data-k="rpe" data-v="' + v + '" data-num="1">' + l + '</button>').join('') + '</div></div>';
    if (!['walk', 'yoga', 'hiit'].includes(d.type)) h += '<div class="field" style="margin-top:12px"><label>Style</label><div class="seg">' + [['', 'Steady'], ['intervals', 'Intervals']].map(([v, l]) => '<button class="' + ((d.style || '') === v ? 'on' : '') + '" data-a="cdSet" data-k="style" data-v="' + v + '">' + l + '</button>').join('') + '</div></div>';
    h += '<div class="field" style="margin-top:12px"><label>When</label><div class="seg">' + [['now', 'Just finished'], ['today', 'Earlier today'], ['yday', 'Yesterday']].map(([v, l]) => '<button class="' + (d.when === v ? 'on' : '') + '" data-a="cdSet" data-k="when" data-v="' + v + '">' + l + '</button>').join('') + '</div></div>';
    h += '<div class="card flat tight" style="margin-top:14px"><div class="row between"><span class="small muted">Estimated burn</span><span><b class="num" style="font-size:22px">' + preview.active + '</b> <span class="small muted">kcal + ' + preview.epoc + ' afterburn</span></span></div><div class="tiny dim">' + esc(preview.method) + '</div></div>';
    h += '<button class="btn primary block" style="margin-top:14px" data-a="cdSave">Save</button>';
    return h;
  };
  function cardioFromDraft(d) {
    const now = Date.now(); const min = Math.max(1, +d.min || 1);
    let end = d.when === 'now' ? now : d.when === 'today' ? Math.min(now, Math.max(E.startOfDay(now) + 60 * 60e3, now - 3 * 3600e3)) : E.startOfDay(now) - 6 * 3600e3;
    if (d.endAt) end = Math.max(d.startAt + min * 60e3, d.endAt); // from a spotted effort: keep the real time
    return { id: 'c' + now.toString(36), type: d.type, start: end - min * 60e3, end, min, distKm: d.distKm || null, elevM: d.elevM || null, grade: d.type === 'run_tread' && d.incline ? d.incline / 100 : null, hrAvg: +d.hrAvg || null, watts: +d.watts || null, rpe: d.rpe, style: d.style || null, src: 'forge' };
  }
  A.cdSet = d => { F.UI.cdDraft[d.k] = d.num ? +d.v : d.v; F.render(); };
  let cdT = null;
  A.cdIn = (d, el) => { const v = parseFloat(el.value); const D = F.UI.cdDraft; if (d.k === 'dist') D.distKm = isNaN(v) ? null : toKm(v); else if (d.k === 'elev') D.elevM = isNaN(v) ? null : (F.u() === 'lb' ? v / 3.281 : v); else D[d.k] = isNaN(v) ? null : v; clearTimeout(cdT); cdT = setTimeout(() => { const keep = document.activeElement && document.activeElement.dataset.k; F.render(); if (keep) { const i = document.querySelector('[data-in="cdIn"][data-k="' + keep + '"]'); if (i) { i.focus(); const L = i.value.length; try { i.setSelectionRange(L, L); } catch (e) { } } } }, 600); };
  A.cdSave = async () => {
    const st = S(); const c = cardioFromDraft(F.UI.cdDraft);
    c.energy = N.cardioEnergy(c, st);
    st.cardio.push(c); F.UI.sheet = null; F.save(true);
    const xp = Math.round(Math.min(120, c.min * 1.5 + (c.energy.active / 10))); c.xp = xp; st.game.xp += xp;
    F.toast('+' + xp + ' XP · ' + N.CARDIO[c.type].label + ' logged'); F.render();
    if (st.settings.hcGranted && st.settings.autoHc) { try { await B.call('hc.writeCardio', cardioPayload(c)); c.synced = Object.assign(c.synced || {}, { hc: Date.now() }); F.save(); } catch (e) { } }
  };
  const cardioPayload = c => ({ id: c.id, type: c.type, start: c.start, end: c.end, distM: c.distKm ? Math.round(c.distKm * 1000) : 0, kcal: (c.energy || {}).active || 0, name: 'Forge · ' + N.CARDIO[c.type].label, sportType: N.CARDIO[c.type].strava });

  /** Import from Samsung Health (Health Connect) and Strava. The same activity seen by both is merged, not duplicated. */
  const CL = window.CardioLoad;
  const hcToCardio = x => ({ id: 'hc:' + x.id, hcId: x.id, type: x.type, start: x.start, end: x.end, min: Math.round((x.end - x.start) / 60000), distKm: x.distM ? x.distM / 1000 : null, elevM: x.elevM || null, hrAvg: x.hrAvg || null, hrMax: x.hrMax || null, deviceKcal: x.kcal || null, title: x.title, src: 'hc', seg: CL.fromMulti(x) || undefined });
  const stravaToCardio = x => ({ id: 'strava:' + x.id, sid: x.id, type: x.type, start: x.start, end: x.start + x.elapsed * 1000, min: Math.round(x.moving / 60) || Math.round(x.elapsed / 60), distKm: x.distM ? x.distM / 1000 : null, elevM: x.elevM || null, hrAvg: x.hrAvg || null, hrMax: x.hrMax || null, watts: x.watts || null, cad: x.cad || null, deviceKcal: x.type.startsWith('cycle') ? (x.kcal || null) : null, title: x.name, src: 'strava' });

  const overlap = (a0, a1, b0, b1) => Math.max(0, Math.min(a1, b1) - Math.max(a0, b0)) / Math.max(60e3, Math.min(a1 - a0, b1 - b0));
  const same = (a, b) => Math.abs(a.start - b.start) < 3 * 60e3 || overlap(a.start, a.end || a.start, b.start, b.end || b.start) > 0.5;
  /** Copy whatever `n` knows that `c` doesn't. Returns true if anything useful was added. */
  function enrich(c, n) {
    let ch = false;
    ['sid', 'hcId', 'distKm', 'elevM', 'hrAvg', 'hrMax', 'watts', 'cad', 'profile'].forEach(k => { if ((c[k] == null || c[k] === '') && n[k] != null) { c[k] = n[k]; ch = true; } });
    if (n.seg && (!c.seg || (!c.seg.hr && n.seg.hr) || (n.seg.hr >= c.seg.hr && n.seg.pace && !c.seg.pace))) { c.seg = n.seg; ch = true; }
    if (c.type === 'other' && n.type !== 'other') { c.type = n.type; ch = true; }
    return ch;
  }
  function noteMaxHr(c) { const p = S().profile; const pk = CL.peakHr(c); if (pk && pk > (p.hrMaxObs || 0) && pk <= 215) p.hrMaxObs = pk; }
  /** How far back to ask, and which Samsung Health sessions are already complete (skips re-reading their heart rate). */
  const syncWindow = () => { const st = S(); return { since: Date.now() - (st.settings.cardioSeed === 2 ? 7 : 21) * 864e5, skip: st.cardio.filter(c => c.hcId || String(c.id).startsWith('hc:')).filter(c => c.seg || c.start < Date.now() - 3 * 864e5 && c.hcTried).map(c => c.hcId || c.id.slice(3)).concat((st.cardioDel || []).map(x => x.hcId).filter(Boolean)) }; };

  /** Merge activities (from live calls or the background-sync inbox) into the cardio log. */
  async function ingestCardio(hcList, stravaList) {
    const st = S(); let added = 0, xp = 0, better = 0, streams = 0;
    const deleted = c => (st.cardioDel || []).some(x => same(x, c));
    const isLift = c => st.sessions.some(s => Math.abs(s.date - c.start) < 3 * 60e3 || (['other', 'hiit', 'yoga'].includes(c.type) && overlap(s.date, s.end || s.date, c.start, c.end) > 0.5));
    const take = async (c, x) => {
      if (c.min < 3 || deleted(c) || isLift(c)) return;
      const old = st.cardio.find(o => same(o, c));
      const need = c.sid && !(x && x.streams) && c.type !== 'yoga' && (!old || (!(old.seg && (old.seg.pace || !c.distKm)) && !old.sTried));
      if (c.sid && ((x && x.streams) || (need && streams < 12))) { if (!(x && x.streams)) streams++; const ok = await attachStreams(c, x && x.streams); if (old && ok) old.sTried = 1; else if (ok) c.sTried = 1; }
      if (c.hcId) c.hcTried = 1;
      if (old) { if (c.hcId) old.hcTried = 1; if (enrich(old, c)) { noteMaxHr(old); old.energy = N.cardioEnergy(old, st); better++; } return; }
      noteMaxHr(c); c.energy = N.cardioEnergy(c, st); c.xp = Math.round(Math.min(120, c.min * 1.5 + c.energy.active / 10)); st.cardio.push(c); xp += c.xp; added++;
    };
    for (const x of (hcList || [])) await take(hcToCardio(x));
    for (const x of (stravaList || [])) await take(stravaToCardio(x), x);
    if (added || better) { st.cardio.sort((a, b) => a.start - b.start); st.game.xp += xp; if (window.Schedule) window.Schedule.invalidate(); }
    return added;
  }

  F.importCardio = async (quiet) => {
    const st = S(); const w = syncWindow(); let hc = [], sa = [], ok = true;
    if (st.settings.hcGranted) { try { hc = (await B.call('hc.readSessions', w)).sessions || []; } catch (e) { ok = false; if (!quiet) F.toast('Samsung Health: ' + e.message); } }
    if ((F.UI.integrations.strava || {}).connected) { try { sa = (await B.call('strava.activities', { since: w.since })).activities || []; } catch (e) { ok = false; if (!quiet) F.toast('Strava: ' + e.message); } }
    const added = await ingestCardio(hc, sa);
    if (ok && (hc.length || sa.length)) st.settings.cardioSeed = 2;
    F.save(); if (!quiet || added) F.toast(added ? 'Imported ' + added + ' activit' + (added > 1 ? 'ies' : 'y') : 'No new activities found');
    F.render(); return added;
  };

  /** Pull everything the background sync collected while Forge was closed. */
  F.mergeInbox = async () => {
    let box; try { box = await B.call('sync.inbox', {}); } catch (e) { return 0; }
    if (!box) return 0;
    const n = await ingestCardio(box.sessions, box.activities);
    const nb = (box.body && box.body.length) ? ingestBody({ entries: box.body, heightM: box.heightM }) : 0;
    if (n || nb) { F.save(); F.toast('Synced in background: ' + [n ? n + ' activit' + (n > 1 ? 'ies' : 'y') : '', nb ? nb + ' body reading' + (nb > 1 ? 's' : '') : ''].filter(Boolean).join(' · ')); F.render(); }
    return n + nb;
  };

  /** One sync pass: health metrics + activities + body. Throttled unless forced. */
  let syncing = false;
  F.syncAll = async (force) => {
    const st = S(); if (!st.profile || syncing) return;
    if (!force && Date.now() - (F.UI.lastSync || 0) < 3 * 60e3) return;
    syncing = true; F.UI.syncing = true;
    try {
      await F.mergeInbox();
      if (st.settings.hcGranted) await F.refreshHealth(true);
      await F.importCardio(!force);
      if (st.settings.hcGranted && F.fillSignals) await F.fillSignals();
      await F.importBody(!force);
      F.UI.lastSync = Date.now(); st.settings.lastSync = Date.now(); F.save();
    } finally { syncing = false; F.UI.syncing = false; F.render(); }
  };
  A.syncAll = () => { F.toast('Syncing Samsung Health & Strava…'); F.syncAll(true); };
  setInterval(() => { if (document.visibilityState !== 'hidden') F.syncAll(false); }, 5 * 60e3);

  /** Background sync (Android WorkManager) — runs even when Forge is closed. */
  F.scheduleSync = async () => {
    const st = S();
    try { await B.call('sync.schedule', { on: st.settings.bgSync !== false, minutes: st.settings.bgMinutes || 15, notify: st.settings.bgNotify !== false }); } catch (e) { }
  };
  A.bgMin = d => { const st = S(); st.settings.bgMinutes = +d.m; F.save(); F.scheduleSync(); F.render(); };

  /** Second-by-second Strava data → compact segments for muscle load, plus an elevation profile for calories. */
  async function attachStreams(c, pre) {
    try {
      const s = pre || await B.call('strava.streams', { id: c.sid });
      if (['run', 'walk', 'hike'].includes(c.type) && s.distance && s.altitude && s.distance.length > 10) {
        const step = Math.max(1, Math.floor(s.distance.length / 300)); const d = [], a = [];
        for (let i = 0; i < s.distance.length; i += step) { d.push(Math.round(s.distance[i])); a.push(Math.round(s.altitude[i] * 10) / 10); }
        c.profile = { d, a };
      }
      const seg = CL.segments(s); if (seg) c.seg = seg;
      return true;
    } catch (e) { return false; }
  }
  A.importCardio = () => { F.toast('Checking Samsung Health & Strava…'); F.importCardio(false); };

  V.cardioPanel = () => {
    const st = S(); const p = st.profile; const plan = st.plan;
    const wk = E.startOfWeek(Date.now()); const thisW = st.cardio.filter(c => c.start >= wk);
    const min = thisW.reduce((a, c) => a + c.min, 0); const kcal = thisW.reduce((a, c) => a + (c.energy || N.cardioEnergy(c, st)).total, 0);
    let h = '<div class="stats"><div class="stat"><div class="num">' + thisW.length + (p.cardioTarget ? '<span class="small muted">/' + p.cardioTarget + '</span>' : '') + '</div><div class="lbl">Sessions</div></div><div class="stat"><div class="num">' + min + '</div><div class="lbl">Minutes</div></div><div class="stat"><div class="num">' + kcal + '</div><div class="lbl">kcal</div></div></div>';
    h += '<div class="card"><div class="card-h"><h3>Weekly cardio target</h3></div><div class="row between"><div class="small muted grow">' + (p.cardioTarget ? 'Suggested days: <b style="color:var(--text)">' + (F.cardioDows().map(d => F.DOW[d]).join(', ') || '—') + '</b> (rest days first, away from leg days when possible)' : 'Off — add sessions to have Forge schedule them.') + '</div><div class="stepper" style="width:130px"><button data-a="cardioTgt" data-d="-1">−</button><div class="vc"><span class="num" style="font-size:22px">' + (p.cardioTarget || 0) + '</span><span class="u">per week</span></div><button data-a="cardioTgt" data-d="1">+</button></div></div></div>';
    h += '<div class="row wrap"><button class="btn primary" data-a="logCardio">' + I.plus + 'Log cardio</button><button class="btn ghost" data-a="importCardio">' + I.sync + 'Import from Samsung Health / Strava</button></div>';
    h += '<div class="card tight row between"><div class="grow"><b>Max heart rate</b><div class="small muted">' + (p.hrMax ? 'Set by you. Clear it to go back to automatic.' : 'Automatic: ' + N.hrMax(p) + (p.hrMaxObs && p.hrMaxObs === N.hrMax(p) ? ' (highest recorded)' : ' (from your age)') + '. Sets your zones and muscle load.') + '</div></div><input class="input" style="width:88px;text-align:center" type="number" inputmode="numeric" placeholder="' + N.hrMax(p) + '" value="' + (p.hrMax || '') + '" data-ch="maxHr"></div>';
    if (F.cardioCoach) h += F.cardioCoach();
    const list = st.cardio.slice().sort((a, b) => b.start - a.start).slice(0, 30);
    h += '<div class="card tight" style="padding-top:2px;padding-bottom:2px">' + (list.length ? list.map(cardioRow).join('') : '<div class="small muted" style="padding:14px 0">No cardio yet. Log one, or import runs/rides/swims your Galaxy Watch recorded in Samsung Health.</div>') + '</div>';
    h += '<div class="tiny dim">Cardio counts toward muscle recovery (e.g. a hard run tires quads & calves) and your readiness score, so weight sessions adapt automatically.</div>';
    return h;
  };
  function cardioRow(c) {
    const T = N.CARDIO[c.type] || N.CARDIO.other; const e = c.energy || N.cardioEnergy(c, S());
    return '<button class="exrow" data-a="cardioDetail" data-id="' + c.id + '"><div class="thumb" style="width:46px;height:46px;display:flex;align-items:center;justify-content:center;font-size:22px;background:var(--surface2)">' + T.icon + '</div><div class="grow"><div class="nm ellipsis">' + esc(c.title || T.label) + '</div><div class="sub">' + F.fmtDate(c.start) + ' · ' + c.min + ' min' + (c.distKm ? ' · ' + (Math.round(fromKm(c.distKm) * 100) / 100) + ' ' + distU() : '') + (c.elevM ? ' · ⛰ ' + Math.round(F.u() === 'lb' ? c.elevM * 3.281 : c.elevM) + (F.u() === 'lb' ? ' ft' : ' m') : '') + (c.hrAvg ? ' · ♥ ' + Math.round(c.hrAvg) : '') + '</div></div><div style="text-align:right"><div class="num" style="font-size:18px">' + e.total + '</div><div class="tiny muted">kcal</div></div>' + (c.src !== 'forge' ? '<span class="tag" style="margin-left:6px">' + (c.src === 'strava' ? 'Strava' : 'S Health') + '</span>' : '') + '</button>';
  }
  A.cardioTgt = d => { const st = S(); st.profile.cardioTarget = Math.max(0, Math.min(7, (st.profile.cardioTarget || 0) + (+d.d))); st.plan.cardioDays = E.cardioDays(st.profile, st.plan.sched); F.save(); F.render(); };
  A.cardioDetail = d => F.push({ t: 'cardio', id: d.id });
  F.screens.cardio = top => {
    const st = S(); const c = st.cardio.find(x => x.id === top.id); if (!c) return '';
    const T = N.CARDIO[c.type] || N.CARDIO.other; const e = N.cardioEnergy(c, st); const L = CL.analyse(c, st.profile, st.health); const ms = L.sets;
    const mx = Math.max(0.01, ...Object.values(ms)); const vals = {}; for (const m in ms) vals[m] = ms[m] / mx;
    let h = '<div class="screen"><div class="top"><button class="icon-btn" data-a="back">' + I.back + '</button><h2>' + T.icon + ' ' + esc(c.title || T.label) + '</h2><button class="icon-btn" data-a="delCardio" data-id="' + c.id + '" style="color:#ff8a8a">' + I.trash + '</button></div><div class="body" data-scroll="cd"><div class="page"><div class="muted small">' + F.fmtDate(c.start) + ' · ' + new Date(c.start).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) + (c.src !== 'forge' ? ' · from ' + (c.src === 'strava' ? 'Strava' : 'Samsung Health') : '') + '</div>';
    const pace = c.distKm && (c.type === 'run' || c.type === 'run_tread' || c.type === 'walk' || c.type === 'hike') ? c.min / fromKm(c.distKm) : null;
    h += '<div class="stats"><div class="stat"><div class="num">' + c.min + '</div><div class="lbl">Minutes</div></div><div class="stat"><div class="num">' + (c.distKm ? (Math.round(fromKm(c.distKm) * 100) / 100) : '—') + '</div><div class="lbl">' + distU() + '</div></div><div class="stat"><div class="num">' + (pace ? Math.floor(pace) + ':' + String(Math.round(pace % 1 * 60)).padStart(2, '0') : c.hrAvg ? Math.round(c.hrAvg) : '—') + '</div><div class="lbl">' + (pace ? 'min/' + distU() : 'avg HR') + '</div></div></div>';
    if (c.elevM || c.profile) { const up = c.profile ? N.profileKcal(c.profile.d, c.profile.a, 70, false) : null; const gain = up ? up.up : c.elevM; h += '<div class="card tight row"><div style="font-size:24px">⛰️</div><div class="grow"><b>' + Math.round(F.u() === 'lb' ? gain * 3.281 : gain) + ' ' + (F.u() === 'lb' ? 'ft' : 'm') + ' climbed</b>' + (up ? ' · ' + Math.round(F.u() === 'lb' ? up.down * 3.281 : up.down) + ' ' + (F.u() === 'lb' ? 'ft' : 'm') + ' descended' : '') + '<div class="small muted">' + (c.profile ? 'Calories computed slope-by-slope from the Strava elevation profile' : 'Average gradient ' + (c.distKm ? (c.elevM / c.distKm / 10).toFixed(1) + '%' : '') + ' included in calories and leg muscle load') + '</div></div></div>' + (c.profile ? '<div class="card"><div class="card-h"><h3>Elevation</h3></div>' + F.lineChart(c.profile.d.map((x, i) => [x, c.profile.a[i]]), { color: 'var(--fresh)', h: 100 }) + '</div>' : ''); }
    h += '<div class="grid two">' + energyCard(e) + '<div class="card"><div class="card-h"><h3>Muscle load</h3><span class="small muted">feeds your recovery map</span></div>' + F.bodyPair(vals, 'target') + '</div></div>' + loadCards(c, L);
    const syn = c.synced || {};
    if (c.src === 'forge') h += '<div class="card"><div class="card-h"><h3>Sync</h3></div><div class="list"><div class="li"><span style="font-size:22px">💙</span><div class="grow">Samsung Health</div>' + (syn.hc ? '<span class="tag fresh">Saved</span>' : '<button class="btn sm" data-a="cdSync" data-id="' + c.id + '" data-w="hc">Save</button>') + '</div><div class="li"><span style="font-size:22px">🧡</span><div class="grow">Strava</div>' + (syn.strava ? '<span class="tag fresh">Uploaded</span>' : '<button class="btn sm" data-a="cdSync" data-id="' + c.id + '" data-w="strava">Upload</button>') + '</div></div></div>';
    return h + '</div></div></div>';
  };
  const ZC = ['#6aa8ff', 'var(--fresh)', 'var(--warm)', 'var(--accent)', 'var(--hot)'];
  /** Per-muscle load, intensity zones and heart-rate trace for one activity. */
  function loadCards(c, L) {
    const st = S(); const eta = window.Recovery.etas(st); const fat = F.fatigue();
    const list = Object.keys(L.sets).filter(m => L.sets[m] >= 0.15).sort((a, b) => L.sets[b] - L.sets[a]).slice(0, 7); const mx = Math.max(0.01, ...list.map(m => L.sets[m]));
    const hrs = h => (h == null ? '5+ days' : h === 0 ? 'ready' : h < 24 ? '~' + h + ' h' : '~' + Math.round(h / 24 * 10) / 10 + ' days');
    let h = '<div class="card"><div class="card-h"><h3>Load by muscle</h3><span class="tag ' + (L.detailed ? 'fresh' : '') + '">' + (L.detailed ? 'Detailed' : 'Estimate') + '</span></div><div class="small muted" style="margin-bottom:10px">Scored from ' + esc(L.srcLabel) + (L.detailed ? ' (' + L.n + ' segments)' : '') + '. 1.0 ≈ one hard lifting set.</div>';
    h += list.map(m => { const f = L.fast[m] || 0, sl = L.slow[m] || 0; return '<button class="cl-row" data-a="muscleInfo" data-m="' + m + '"><span class="ellipsis">' + esc(F.mLabel(m)) + '</span><span class="cl-bar"><i style="width:' + 100 * sl / mx + '%;background:var(--accent)"></i><i style="width:' + 100 * f / mx + '%;background:var(--info)"></i></span><b>' + L.sets[m].toFixed(1) + '</b><span class="tiny muted">' + (100 - (fat[m] || 0)) + '% · ' + hrs(eta[m]) + '</span></button>'; }).join('');
    h += '<div class="legend" style="margin-top:8px"><span><i style="background:var(--accent)"></i>Muscle repair (days)</span><span><i style="background:var(--info)"></i>Quick fatigue (hours)</span></div><div class="tiny dim" style="margin-top:4px">Right: recovered now · time until 90% recovered, counting all your training.</div></div>';
    const tot = L.zones.reduce((a, b) => a + b, 0) || 1; const zr = [0, .6, .7, .8, .9].map(z => Math.round(L.rest + z * (L.max - L.rest))); const hrBased = L.src === 'hr' || L.src === 'hrAvg';
    h += '<div class="card"><div class="card-h"><h3>Time in zones</h3><span class="small muted">' + (hrBased ? 'max HR ' + L.max : 'estimated') + '</span></div>' + L.zones.map((z, i) => '<div class="cl-row z"><span>Z' + (i + 1) + ' <span class="tiny muted">' + ['Easy', 'Steady', 'Tempo', 'Hard', 'Max'][i] + '</span></span><span class="cl-bar"><i style="width:' + 100 * z / tot + '%;background:' + ZC[i] + '"></i></span><b>' + Math.round(z) + 'm</b><span class="tiny muted">' + (hrBased ? (i ? zr[i] + (i < 4 ? '–' + (zr[i + 1] - 1) : '+') : '<' + zr[1]) + ' bpm' : '') + '</span></div>').join('') + (L.up + L.down > 1 && c.seg && c.seg.grade ? '<div class="small muted" style="margin-top:8px">⛰️ ' + Math.round(L.up) + ' min uphill (more glutes and calves) · ' + Math.round(L.down) + ' min downhill (braking adds quad repair time)</div>' : '') + '</div>';
    const hr = CL.hrSeries(c); if (hr) h += '<div class="card"><div class="card-h"><h3>Heart rate</h3><span class="small muted">avg ' + Math.round(c.hrAvg || hr.reduce((a, x) => a + x[1], 0) / hr.length) + '</span></div>' + F.lineChart(hr, { color: 'var(--hot)' }) + '</div>';
    h += '<div class="card"><div class="card-h"><h3>How did your muscles feel?</h3></div><div class="seg">' + [['easier', 'Fresher'], ['', 'As expected'], ['harder', 'More beat up']].map(([k, l]) => '<button class="' + ((c.feel || '') === k ? 'on' : '') + '" data-a="cdFeel" data-id="' + c.id + '" data-v="' + k + '">' + l + '</button>').join('') + '</div><div class="tiny dim" style="margin-top:6px">Adjusts this activity\'s muscle load by about 20–25%.</div></div>';
    return h;
  }
  A.cdFeel = d => { const c = S().cardio.find(x => x.id === d.id); if (!c) return; c.feel = d.v || null; if (window.Schedule) window.Schedule.invalidate(); F.save(); F.render(); };
  A.maxHr = (d, el) => { const v = parseInt(el.value, 10); const p = S().profile; if (v >= 120 && v <= 230) p.hrMax = v; else delete p.hrMax; if (window.Schedule) window.Schedule.invalidate(); F.save(); F.render(); };
  A.delCardio = d => { if (!confirm('Delete this activity?')) return; const st = S();
    const gone = st.cardio.find(c => c.id === d.id); if (gone && gone.src !== 'forge' || gone && (gone.sid || gone.hcId)) st.cardioDel = (st.cardioDel || []).filter(x => x.start > Date.now() - 60 * 864e5).concat({ start: gone.start, end: gone.end, hcId: gone.hcId || (String(gone.id).startsWith('hc:') ? gone.id.slice(3) : null) }); // stops the next sync bringing it back
    if (window.Schedule) window.Schedule.invalidate(); st.cardio = st.cardio.filter(c => c.id !== d.id); F.save(); F.pop(); };
  A.cdSync = async d => {
    const st = S(); const c = st.cardio.find(x => x.id === d.id); if (!c) return; c.synced = c.synced || {};
    try {
      if (d.w === 'hc') { if (!st.settings.hcGranted) { F.connectHealth(); return; } await B.call('hc.writeCardio', cardioPayload(c)); c.synced.hc = Date.now(); }
      else { await B.call('strava.upload', Object.assign(cardioPayload(c), { description: c.min + ' min · ' + c.energy.total + ' kcal (Forge)', hr: [] })); c.synced.strava = Date.now(); }
      F.save(); F.toast('Synced ✓'); F.render();
    } catch (e) { F.toast(e.message); }
  };

  // =====================================================================
  // BODY MEASUREMENTS
  // =====================================================================
  const FIELDS = [['weight', 'Weight', 'w'], ['bf', 'Body fat', '%'], ['smm', 'Skeletal muscle', 'w'], ['waist', 'Waist', 'c'], ['hips', 'Hips', 'c'], ['chest', 'Chest', 'c'], ['arm', 'Arm', 'c'], ['thigh', 'Thigh', 'c'], ['neck', 'Neck', 'c']];
  const unitOf = k => ({ w: F.u(), '%': '%', c: cmUnit() })[k];
  A.logBody = () => { const b = N.bodyNow(S()); F.UI.bdDraft = { weight: b.weight, height: fromCm(S().profile.height) }; F.sheet({ t: 'body' }); };
  F.sheets.body = () => {
    const d = F.UI.bdDraft; const p = S().profile;
    let h = '<h2>Log measurements</h2><p class="small muted" style="margin:4px 0 12px">Fill in what you have. Galaxy Watch body-composition scans in Samsung Health (weight, body fat) import automatically when Samsung Health is connected; skeletal muscle can be copied from the same screen.</p><div class="grid" style="grid-template-columns:1fr 1fr;gap:10px">';
    h += '<div class="field"><label>Height (' + cmUnit() + ')</label><input class="input" type="number" inputmode="decimal" value="' + (d.height ?? '') + '" data-in="bdIn" data-k="height"></div>';
    FIELDS.forEach(([k, l, u]) => { h += '<div class="field"><label>' + l + ' (' + unitOf(u) + ')</label><input class="input" type="number" inputmode="decimal" step="0.1" value="' + (d[k] ?? '') + '" data-in="bdIn" data-k="' + k + '"></div>'; });
    h += '</div><button class="btn primary block" style="margin-top:14px" data-a="bdSave">Save</button>';
    if (S().settings.hcGranted) h += '<button class="btn ghost block" style="margin-top:8px" data-a="bodyImport">' + I.sync + 'Import from Samsung Health</button>';
    return h;
  };
  A.bdIn = (d, el) => { const v = parseFloat(el.value); F.UI.bdDraft[d.k] = isNaN(v) ? null : v; };
  A.bdSave = async () => {
    const st = S(); const d = F.UI.bdDraft; const e = { t: Date.now(), src: 'manual' };
    FIELDS.forEach(([k, , u]) => { if (d[k] != null) e[k] = u === 'c' ? toCm(d[k]) : d[k]; });
    if (d.height) st.profile.height = toCm(d.height);
    if (Object.keys(e).length > 2) st.body.push(e);
    if (e.weight) st.profile.bodyweight = e.weight;
    F.UI.sheet = null; F.save(true); F.toast('Measurements saved'); F.render();
    if (st.settings.hcGranted && (e.weight || e.bf || d.height)) { try { await B.call('hc.writeBody', { weightKg: e.weight ? E.toKg(e.weight, st.profile.units) : null, bf: e.bf || null, heightM: st.profile.height ? st.profile.height / 100 : null }); } catch (err) { } }
  };
  function ingestBody(r) {
    const st = S(); let n = 0;
    const toU = kg => st.profile.units === 'lb' ? Math.round(kg * 2.20462 * 10) / 10 : Math.round(kg * 10) / 10;
    (r.entries || []).forEach(x => {
      if (st.body.some(b => Math.abs(b.t - x.t) < 10 * 60e3 && b.src === 'hc')) return;
      const e = { t: x.t, src: 'hc' }; if (x.weightKg) e.weight = toU(x.weightKg); if (x.bf != null) e.bf = Math.round(x.bf * 10) / 10; if (x.lbmKg) e.lbm = toU(x.lbmKg); if (x.bmr) e.bmr = Math.round(x.bmr);
      if (Object.keys(e).length > 2) { st.body.push(e); n++; }
    });
    if (r.heightM && !st.profile.height) st.profile.height = Math.round(r.heightM * 1000) / 10;
    const lw = st.body.filter(b => b.weight).sort((a, b) => b.t - a.t)[0]; if (lw) st.profile.bodyweight = lw.weight;
    return n;
  }
  F.importBody = async (quiet) => {
    const st = S(); if (!st.settings.hcGranted) return 0;
    try {
      const r = await B.call('hc.readBody', { since: Date.now() - 365 * 864e5 });
      const n = ingestBody(r);
      F.save(); if (!quiet) F.toast(n ? 'Imported ' + n + ' body readings' : 'No new body readings in Samsung Health'); F.render(); return n;
    } catch (e) { if (!quiet) F.toast('Samsung Health: ' + e.message); return 0; }
  };
  A.bodyImport = () => { F.UI.sheet = null; F.importBody(false); };

  V.bodyPanel = () => {
    const st = S(); const ins = N.insights(st); const c = ins.comp; const p = st.profile;
    const disp = kg => kg == null ? '—' : (p.units === 'lb' ? Math.round(kg * 2.20462 * 10) / 10 : Math.round(kg * 10) / 10);
    let h = '<div class="row wrap"><button class="btn primary" data-a="logBody">' + I.plus + 'Log measurements</button>' + (st.settings.hcGranted ? '<button class="btn ghost" data-a="bodyImport">' + I.sync + 'Import from Samsung Health</button>' : '<button class="btn ghost" data-a="connectHealth">Connect Samsung Health</button>') + '</div>';
    h += '<div class="stats" style="grid-template-columns:repeat(auto-fill,minmax(100px,1fr))">' +
      stat(disp(c.kg), 'Weight ' + p.units) + stat(c.bf != null ? c.bf.toFixed(1) + '%' : '—', 'Body fat' + (c.bfSrc === 'tape' ? ' (tape)' : '')) + stat(disp(c.lbmKg), 'Lean mass ' + p.units) + stat(c.smmKg != null ? disp(c.smmKg) : '—', 'Muscle ' + p.units) + stat(c.bmi ? c.bmi.toFixed(1) : '—', 'BMI') + stat(c.ffmi ? c.ffmi.toFixed(1) : '—', 'FFMI') + '</div>';
    h += '<div class="card"><div class="card-h"><h3>Insights for your training</h3></div>' + ins.list.map(x => '<div style="padding:10px 0;border-bottom:1px solid var(--line)"><div style="font-weight:700;color:var(--' + ({ warm: 'warm', hot: 'hot', fresh: 'fresh', info: 'text' })[x.tone] + ')">' + esc(x.title) + '</div><div class="small muted" style="margin:4px 0 8px">' + esc(x.text) + '</div>' + (x.actions || []).map(a => '<button class="btn sm" style="margin-right:6px" data-a="applyInsight" data-k="' + a.k + '">' + esc(a.label) + '</button>').join('') + '</div>').join('') + flags() + '</div>';
    const ws = st.body.filter(b => b.weight).sort((a, b) => a.t - b.t);
    const bs = st.body.filter(b => b.bf != null).sort((a, b) => a.t - b.t);
    const ls = N.lbmSeries(st);
    h += '<div class="grid two"><div class="card"><div class="card-h"><h3>Weight</h3><span class="small muted">' + p.units + '</span></div>' + F.lineChart(ws.map(b => [b.t, b.weight]), { color: 'var(--info)' }) + '</div><div class="card"><div class="card-h"><h3>Body fat & lean mass</h3></div>' + F.lineChart(bs.map(b => [b.t, b.bf]), { color: 'var(--warm)', h: 90 }) + '<div style="height:6px"></div>' + F.lineChart(ls.map(b => [b.t, b.v]), { color: 'var(--fresh)', h: 90 }) + '<div class="legend"><span><i style="background:var(--warm)"></i>Body fat %</span><span><i style="background:var(--fresh)"></i>Lean mass</span></div></div></div>';
    const recent = st.body.slice().sort((a, b) => b.t - a.t).slice(0, 12);
    if (recent.length) h += '<div class="card"><div class="card-h"><h3>Log</h3></div><div class="list">' + recent.map(b => '<div class="li small"><span class="muted" style="width:92px">' + F.fmtDate(b.t) + '</span><span class="grow">' + FIELDS.filter(([k]) => b[k] != null).map(([k, l, u]) => l + ' ' + (u === 'c' ? fromCm(b[k]) : b[k]) + (u === '%' ? '%' : '')).join(' · ') + (b.lbm ? ' · Lean ' + b.lbm : '') + '</span>' + (b.src === 'hc' ? '<span class="tag">S Health</span>' : '<button class="icon-btn sm" data-a="delBody" data-t="' + b.t + '">' + I.trash + '</button>') + '</div>').join('') + '</div></div>';
    return h;
  };
  const stat = (v, l) => '<div class="stat"><div class="num">' + v + '</div><div class="lbl">' + l + '</div></div>';
  function flags() {
    const p = S().profile; const on = [];
    if (p.cardioTarget) on.push(p.cardioTarget + '× cardio / week');
    if (p.finisher) on.push('conditioning finishers');
    if (p.preserve) on.push('muscle-preserve rep ranges');
    return on.length ? '<div class="small" style="padding-top:10px">Active plan adjustments: <b>' + on.join(' · ') + '</b> <button class="btn sm ghost" style="margin-left:6px" data-a="clearAdj">Reset</button></div>' : '';
  }
  A.delBody = d => { const st = S(); st.body = st.body.filter(b => String(b.t) !== d.t); F.save(); F.render(); };
  A.applyInsight = d => {
    const st = S(); const p = st.profile; const msg = [];
    if (d.k === 'recomp') { p.cardioTarget = Math.max(p.cardioTarget || 0, 2); p.finisher = true; msg.push('Added 2 cardio sessions + finishers'); }
    if (d.k === 'goalFat') { p.goal = 'fatloss'; p.cardioTarget = Math.max(p.cardioTarget || 0, 2); msg.push('Goal → fat loss'); }
    if (d.k === 'goalMuscle') { p.goal = 'hypertrophy'; msg.push('Goal → build muscle'); }
    if (d.k === 'preserve') { p.preserve = true; p.cardioTarget = Math.max(0, (p.cardioTarget || 0) - 1); msg.push('Muscle-preserve mode on'); }
    if (d.k === 'cardioUp') { p.cardioTarget = Math.min(7, (p.cardioTarget || 0) + 1); msg.push('Cardio target ' + p.cardioTarget + '/wk'); }
    if (d.k === 'finisher') { p.finisher = true; msg.push('Finishers added'); }
    F.regenerate(true); F.toast(msg.join(' · ') + ' — plan rebuilt'); F.render();
  };
  A.clearAdj = () => { const p = S().profile; p.finisher = false; p.preserve = false; p.cardioTarget = 0; F.regenerate(true); F.toast('Plan adjustments cleared'); F.render(); };

  // ---------- Muscle detail sheet (tap on the recovery map) ----------
  F.sheets.muscle = sh => {
    const st = S(); const m = sh.m; const fat = F.fatigue(); const rec = 100 - (fat[m] || 0);
    let eta = null;
    if (rec < 90) eta = window.Recovery.etas(st)[m];
    const since = Date.now() - 7 * 864e5; const hits = [];
    st.sessions.filter(s => s.date >= since).forEach(s => s.items.forEach(it => { const e = E.ex(it.exId); if (!e) return; const inv = E.involvement(e)[m]; const n = it.sets.filter(x => x.done).length; if (inv && n) hits.push({ t: s.date, name: e.n, sets: n, eff: n * inv }); }));
    st.cardio.filter(c => c.start >= since).forEach(c => { const v = N.cardioMuscleSets(c, st.profile, st.health)[m]; if (v > 0.2) hits.push({ t: c.start, name: N.CARDIO[c.type].label + ' · ' + c.min + ' min', sets: null, eff: v }); });
    hits.sort((a, b) => b.t - a.t);
    const wk = hits.reduce((a, x) => a + x.eff, 0); const g = (E.GOALS[st.profile.goal] || E.GOALS.general).weekly;
    const subs = Object.keys(window.Muscles.SUB).filter(k => window.Muscles.SUB[k][1] === m).map(k => window.Muscles.SUB[k][0]);
    const col = rec >= 85 ? 'var(--fresh)' : rec >= 60 ? 'var(--warm)' : 'var(--hot)';
    const sugg = E.candidates({ m, pat: 'iso', kw: [] }, st.profile, new Set(), { rand: () => 0.5 }).slice(0, 4).map(c => c.e);
    let h = '<div class="row between"><h2>' + esc(F.mLabel(m)) + '</h2><span class="num" style="font-size:30px;color:' + col + '">' + rec + '%</span></div>';
    h += '<div class="small muted">' + (subs.length ? 'Includes: ' + esc(subs.join(', ')) + '. ' : '') + (rec >= 90 ? 'Fully recovered — ready for hard training.' : 'Recovered enough for heavy work ' + (eta ? 'in about ' + (eta < 24 ? eta + ' h' : Math.round(eta / 24 * 10) / 10 + ' days') : 'in 4+ days') + '.') + '</div>';
    h += '<div class="bar fresh" style="margin:10px 0 14px;height:8px"><i style="width:' + rec + '%;background:' + col + '"></i></div>';
    { const d = E.muscleFatigue(st.sessions, Date.now(), st.health, st.cardio, st.profile, { load48: F.load48(), detail: true }).src[m] || {}; const tot = (d.lift || 0) + (d.cardio || 0) + (d.walk || 0);
      if (tot > 0.05 && rec < 97) { const pc = v => Math.round(100 * v / tot); h += '<div class="small muted" style="margin:-6px 0 12px">Fatigue from: ' + [['🏋️ lifting', d.lift], ['🏃 cardio', d.cardio], ['🚶 extra walking', d.walk]].filter(x => x[1] / tot >= 0.05).map(x => x[0] + ' ' + pc(x[1]) + '%').join(' · ') + '</div>'; } }
    if (F.speedLine) h += F.speedLine(m);
    h += '<div class="stats" style="grid-template-columns:1fr 1fr"><div class="stat"><div class="num">' + (Math.round(wk * 10) / 10) + '</div><div class="lbl">Hard sets, 7 days</div></div><div class="stat"><div class="num">' + g[0] + '–' + g[1] + '</div><div class="lbl">Weekly target</div></div></div>';
    h += '<div class="tiny muted" style="margin:14px 0 4px;font-weight:700;letter-spacing:.08em">TRAINED RECENTLY</div>' + (hits.length ? hits.slice(0, 6).map(x => '<div class="li small"><span class="muted" style="width:84px">' + F.fmtDate(x.t) + '</span><span class="grow">' + esc(x.name) + '</span><span class="muted">' + (x.sets ? x.sets + ' sets' : 'cardio') + '</span></div>').join('') : '<div class="small muted">Nothing in the last 7 days.</div>');
    h += '<div class="tiny muted" style="margin:14px 0 4px;font-weight:700;letter-spacing:.08em">GOOD EXERCISES FOR IT</div>' + sugg.map(e => '<button class="exrow" data-a="ex" data-id="' + e.id + '">' + F.thumb(e.id) + '<div class="grow"><div class="nm ellipsis">' + esc(e.n) + '</div><div class="sub ellipsis">' + esc(F.topSubs(e, 2)) + '</div></div></button>').join('');
    if (F.painButtons) h += F.painButtons(m);
    return h;
  };

  // =====================================================================
  // ENERGY (calories)
  // =====================================================================
  V.energyPanel = () => {
    const st = S(); const t = N.today(st); const B0 = N.bmr(st);
    let h = '<div class="card hero"><div class="hero-in"><div class="grow"><div class="kicker">Today so far</div><h1 style="font-size:46px">' + t.total.toLocaleString() + ' <span style="font-size:20px;color:var(--muted)">kcal</span></h1><div class="small muted">Projected for the day ≈ ' + t.projected.toLocaleString() + ' kcal</div></div></div></div>';
    h += '<div class="card"><div class="card-h"><h3>Breakdown</h3></div>' + [['Resting metabolism (so far)', t.bmrSoFar, B0.method], ['Steps' + (t.steps ? ' (' + t.steps.toLocaleString() + ')' : ''), t.stepK, t.steps ? 'from Samsung Health' : 'connect Samsung Health'], ['Workouts — active', t.work, ''], ['Afterburn (EPOC)', t.epoc, 'recovery after training']].map(r => '<div class="xpline"><span>' + r[0] + (r[2] ? '<div class="tiny dim">' + esc(r[2]) + '</div>' : '') + '</span><b style="color:var(--text)">' + r[1].toLocaleString() + '</b></div>').join('') + '<div class="tiny dim" style="margin-top:8px">Resting metabolism: ' + B0.kcal.toLocaleString() + ' kcal/day. Adding height, body fat or a Samsung Health BMR reading improves accuracy.</div></div>';
    // last 14 days training kcal
    const days = []; for (let i = 13; i >= 0; i--) { const a = E.addDays(E.startOfDay(Date.now()), -i); const b = E.addDays(a, 1); let k = 0; st.sessions.filter(s => s.date >= a && s.date < b).forEach(s => { k += (s.energy || N.strengthEnergy(s, st)).total; }); st.cardio.filter(c => c.start >= a && c.start < b).forEach(c => { k += (c.energy || N.cardioEnergy(c, st)).total; }); days.push({ a, k }); }
    h += '<div class="card"><div class="card-h"><h3>Training calories · 14 days</h3><span class="small muted">active + afterburn</span></div>' + F.barChart(days.map(d => d.k), days.map((d, i) => i % 2 ? '' : new Date(d.a).getDate() + '')) + '</div>';
    h += '<div class="card"><div class="card-h"><h3>How Forge estimates calories</h3></div><ul class="small muted" style="margin:0;padding-left:18px;line-height:1.55"><li><b>Weights:</b> heart rate from your watch (Keytel equation, using your age, sex and weight) blended 50/50 with an effort model from your RPE and set density — pure heart-rate formulas overestimate lifting.</li><li><b>Cardio:</b> device calories from Samsung Health/Strava when available; otherwise heart-rate samples, or ACSM pace equations for running/walking, power for bikes and rowers, MET tables for the rest.</li><li><b>Afterburn:</b> 6–15% of active calories depending on intensity, per published EPOC research.</li><li><b>Active vs total:</b> active excludes resting metabolism (Katch-McArdle when lean mass is known, else Mifflin-St Jeor).</li></ul><div class="tiny dim" style="margin-top:8px">All wrist-based calorie numbers carry roughly ±15–25% error; trends are more reliable than single values.</div></div>';
    return h;
  };
})();
