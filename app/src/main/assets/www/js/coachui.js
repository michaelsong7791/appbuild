/* Forge — screens for coach.js: morning check-in, recovery speed, cardio-jump warnings, typed cardio sessions. */
(function () {
  'use strict';
  const E = window.Engine, F = window.F, A = F.actions, N = window.Energy, K = window.Coach, esc = F.esc; const S = () => F.S();
  const DAY = 864e5; const LV = [[0, 'Fine'], [1, 'A bit'], [2, 'Sore'], [3, 'Very']];
  const refresh = () => { window.Schedule.invalidate(); F.save(); F.render(); };

  // ---------- morning check-in ----------
  A.soreOpen = () => { const st = S(); const t = K.todayCheckin(st); F.UI.sore = t ? Object.assign({}, t.m) : {}; F.UI.soreList = t ? Object.keys(t.m) : K.askList(st); F.sheet({ t: 'sore' }); };
  F.sheets.sore = () => {
    const L = F.UI.soreList || [], v = F.UI.sore || {}; const more = E.MAJOR.filter(m => !L.includes(m));
    let h = '<h2>How sore are you?</h2><p class="small muted" style="margin:4px 0 12px">Press or stretch each muscle. Skip any you’re unsure about.</p>';
    L.forEach(m => { h += '<div class="field" style="margin-top:10px"><label>' + esc(F.mLabel(m)) + '</label><div class="seg">' + LV.map(([n, l]) => '<button class="' + (v[m] === n ? 'on' : '') + '" data-a="soreSet" data-m="' + m + '" data-v="' + n + '">' + l + '</button>').join('') + '</div></div>'; });
    if (more.length) h += '<div class="small muted" style="margin:16px 0 8px">Something else sore?</div><div class="chips wrap">' + more.map(m => '<button class="chip" data-a="soreAdd" data-m="' + m + '">+ ' + esc(F.mLabel(m)) + '</button>').join('') + '</div>';
    h += '<button class="btn primary block" style="margin-top:16px" data-a="soreSave"' + (Object.keys(v).length ? '' : ' disabled') + '>Save</button><button class="btn ghost block" style="margin-top:8px" data-a="soreFine">Nothing is sore</button>';
    return h + '<div class="tiny dim" style="margin-top:12px">Sharp or joint pain isn’t soreness. Flag it from the muscle’s page so Forge swaps those exercises.</div>';
  };
  A.soreSet = d => { const v = F.UI.sore; if (v[d.m] === +d.v) delete v[d.m]; else v[d.m] = +d.v; F.render(); };
  A.soreAdd = d => { F.UI.soreList = F.UI.soreList.concat(d.m); F.UI.sore[d.m] = 2; F.render(); };
  const save = lv => { K.checkin(S(), lv); F.UI.sheet = null; refresh(); const n = Object.values(lv).filter(x => x >= 2).length; F.toast(n ? 'Got it. Your plan now allows for that.' : 'Got it. Ready to go.'); };
  A.soreSave = () => { if (Object.keys(F.UI.sore).length) save(Object.assign({}, F.UI.sore)); };
  A.soreFine = () => save(Object.fromEntries((F.UI.soreList || []).map(m => [m, 0])));
  A.soreSkip = () => { S().soreSkip = E.startOfDay(Date.now()); F.save(); F.render(); };
  A.jumpHide = d => { const st = S(); st.jumpHide = (st.jumpHide || []).concat(d.id).slice(-20); F.save(); F.render(); };

  F.coachToday = () => {
    const st = S(); let h = '';
    const hid = st.jumpHide || []; const j = K.jumps(st).filter(x => !hid.includes(x.key))[0];
    if (j) h += '<div class="card tight" style="background:color-mix(in oklab,var(--warm) 11%,var(--surface))"><div class="row"><div style="font-size:26px">📈</div><div class="grow"><b>' + esc(j.title) + '</b><div class="small muted">' + esc(j.text) + (st.profile.cardioTarget ? ' Planned cardio is easy until this settles.' : '') + '</div></div></div><div style="text-align:right;margin-top:6px"><button class="btn sm ghost" data-a="jumpHide" data-id="' + j.key + '">Got it</button></div></div>';
    if (st.settings.soreAsk !== false && !st.active && st.soreSkip !== E.startOfDay(Date.now()) && new Date().getHours() < 15 && !K.todayCheckin(st)) {
      const L = K.askList(st);
      if (L.length) h += '<div class="card tight"><div class="row"><div style="font-size:26px">🌅</div><div class="grow"><b>How sore are you?</b><div class="small muted">' + esc(L.slice(0, 3).map(F.mLabel).join(', ')) + ' — 10 seconds, and it teaches Forge how fast you recover.</div></div></div><div class="row" style="gap:8px;margin-top:10px"><button class="btn sm primary" data-a="soreOpen">Check in</button><button class="btn sm" data-a="soreOpen0">All fine</button><button class="btn sm ghost" data-a="soreSkip">Skip today</button></div></div>';
    }
    return h;
  };
  A.soreOpen0 = () => { F.UI.soreList = K.askList(S()); A.soreFine(); };

  // ---------- recovery speed ----------
  const word = x => { const d = Math.round((x - 1) * 100); return Math.abs(d) < 3 ? 'typical' : Math.abs(d) + '% ' + (d > 0 ? 'slower' : 'faster'); };
  F.speedLine = m => { const p = S().profile; const n = ((p.rec || {}).n || {})[m] || 0; return n ? '<div class="small muted" style="margin:-6px 0 12px">Your recovery here: <b style="color:var(--text)">' + word(K.speed(p, m)) + '</b>' + (Math.abs(K.speed(p, m) - 1) >= 0.03 ? ' than typical' : '') + ' · ' + n + ' signal' + (n > 1 ? 's' : '') + '</div>' : ''; };
  F.speedCard = () => {
    const st = S(), p = st.profile; const n = (p.rec || {}).n || {}; const ms = Object.keys(n).filter(m => n[m] >= 3).sort((a, b) => Math.abs(K.speed(p, b) - 1) - Math.abs(K.speed(p, a) - 1)).slice(0, 6); const tot = Object.values(n).reduce((a, b) => a + b, 0);
    let h = '<div class="card"><div class="card-h"><h3>Your recovery speed</h3><button class="btn sm" data-a="soreOpen">' + (K.todayCheckin(st) ? 'Edit today' : 'Check in') + '</button></div>';
    h += ms.length ? '<div class="list">' + ms.map(m => { const x = K.speed(p, m); return '<div class="li"><div class="grow">' + esc(F.mLabel(m)) + '</div><b style="color:var(--' + (x > 1.03 ? 'warm' : x < 0.97 ? 'fresh' : 'muted') + ')">' + word(x) + '</b></div>'; }).join('') + '</div>' : '<div class="small muted">' + (tot ? 'Still learning. ' : '') + 'Needs about 3 check-ins or tested lifts per muscle. Until then Forge uses typical values.</div>';
    h += '<div class="row between" style="margin-top:12px"><div class="small muted grow">Ask me each morning</div><div class="seg" style="width:120px"><button class="' + (st.settings.soreAsk !== false ? 'on' : '') + '" data-a="soreAsk1" data-v="1">On</button><button class="' + (st.settings.soreAsk === false ? 'on' : '') + '" data-a="soreAsk1" data-v="0">Off</button></div></div>';
    if (tot) h += '<button class="btn sm ghost" style="margin-top:8px" data-a="speedReset">Reset to typical</button>';
    return h + '</div>';
  };
  A.soreAsk1 = d => { S().settings.soreAsk = d.v === '1'; F.save(); F.render(); };
  A.speedReset = () => { if (!confirm('Forget what Forge has learned about your recovery speed?')) return; const st = S(); delete st.profile.rec; (st.checkins || []).forEach(c => { c.did = {}; c.didAll = 1; }); refresh(); };

  // ---------- cardio sessions ----------
  F.cardioCard = s => '<div class="card tight"><div class="row"><div style="font-size:28px">' + s.icon + '</div><div class="grow"><b>' + esc(s.name) + '</b> <span class="tag">' + s.min + ' min</span>' + (s.hr ? ' <span class="tag">♥ ' + s.hr[0] + '–' + s.hr[1] + '</span>' : '') + '<div class="small muted" style="margin-top:4px">' + esc(s.how) + '</div>' + (s.why ? '<div class="tiny dim" style="margin-top:4px">Kept easy: ' + esc(s.why) + '.</div>' : '') + '</div></div><div style="text-align:right;margin-top:8px"><button class="btn sm" data-a="logPlanned">Log it</button></div></div>';
  A.logPlanned = () => { const sc = F.sched(); const s = sc && sc.days[0].session; if (!s) return A.logCardio(); F.UI.cdDraft = { type: s.type, min: s.min, distKm: null, hrAvg: null, rpe: s.rpe >= 8 ? 9 : s.rpe >= 6 ? 7 : 3, style: s.style || '', when: 'now' }; F.sheet({ t: 'cardio' }); };
  A.cdFocus = d => { S().profile.cardioFocus = d.v; refresh(); };
  A.cdSport = d => { S().profile.cardioSport = d.v || null; refresh(); };
  const amt = (v, m) => (m === 'min' ? Math.round(v) + ' min' : (F.u() === 'lb' ? v / 1.609 : v).toFixed(1) + (F.u() === 'lb' ? ' mi' : ' km'));
  F.cardioCoach = () => {
    const st = S(), p = st.profile; let h = '';
    if (p.cardioTarget) {
      const f = p.cardioFocus || 'balanced'; const sc = F.sched(); const L = sc ? sc.days.filter(d => d.session) : [];
      h += '<div class="card"><div class="card-h"><h3>Cardio plan</h3></div><div class="seg">' + Object.keys(K.FOCUS).map(k => '<button class="' + (f === k ? 'on' : '') + '" data-a="cdFocus" data-v="' + k + '">' + K.FOCUS[k].label + '</button>').join('') + '</div><div class="small muted" style="margin:8px 0 12px">' + K.FOCUS[f].desc + '</div>';
      h += '<div class="chips"><button class="chip ' + (!p.cardioSport ? 'on' : '') + '" data-a="cdSport" data-v="">Auto: ' + esc(N.CARDIO[K.sportOf(Object.assign({}, st, { profile: Object.assign({}, p, { cardioSport: null }) }))].label) + '</button>' + ['run', 'run_tread', 'cycle', 'cycle_indoor', 'row', 'swim', 'elliptical', 'stairs', 'walk'].filter(k => N.CARDIO[k]).map(k => '<button class="chip ' + (p.cardioSport === k ? 'on' : '') + '" data-a="cdSport" data-v="' + k + '">' + N.CARDIO[k].icon + ' ' + esc(N.CARDIO[k].label) + '</button>').join('') + '</div>';
      if (!sc) h += '<div class="small muted" style="margin-top:12px">Turn on smart scheduling in plan settings to get session types.</div>';
      else if (L.length) h += '<div class="list" style="margin-top:8px">' + L.map(d => '<div class="li"><div style="width:44px"><b>' + (d.k === 0 ? 'Today' : F.DOW[d.dow]) + '</b></div><div class="grow"><b>' + esc(d.session.name) + '</b><div class="small muted">' + d.session.min + ' min' + (d.session.hr ? ' · ♥ ' + d.session.hr[0] + '–' + d.session.hr[1] : '') + (d.session.why ? ' · kept easy: ' + esc(d.session.why) : '') + '</div></div></div>').join('') + '</div>';
      else h += '<div class="small muted" style="margin-top:12px">This week’s sessions are done.</div>';
      h += '</div>';
    }
    // longest recent session and the safe ceiling per sport
    const seen = {}; const rows = []; st.cardio.filter(c => c.start > Date.now() - 30 * DAY && !['yoga', 'other', 'hiit', 'sport', 'walk', 'hike'].includes(c.type)).forEach(c => { const k = K.KIND(c.type); if (seen[k]) return; seen[k] = 1; const x = K.ceiling(st, c.type); if (x) rows.push('<div class="li"><div class="grow"><b style="text-transform:capitalize">' + K.KL[k] + '</b><div class="small muted">Longest in 30 days: ' + amt(x.longest, x.m) + '</div></div><div style="text-align:right"><b>' + amt(x.v, x.m) + '</b><div class="tiny muted">next one, at most</div></div></div>'); });
    const js = K.jumps(st);
    if (rows.length || js.length) h += '<div class="card"><div class="card-h"><h3>Building up safely</h3></div>' + js.map(j => '<div class="small" style="margin-bottom:10px"><b style="color:var(--warm)">' + esc(j.title) + '.</b> ' + esc(j.text) + '</div>').join('') + (rows.length ? '<div class="list">' + rows.join('') + '</div>' : '') + '</div>';
    return h;
  };
})();
