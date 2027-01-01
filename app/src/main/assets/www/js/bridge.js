/* Forge — bridge between the web UI and the Android shell (ForgeNative). Falls back to a browser mock. */
(function () {
  'use strict';
  const N = window.ForgeNative || null;
  const pending = {}; const listeners = {};
  let seq = 0;

  window.__forgeResolve = function (id, ok, json) {
    const p = pending[id]; if (!p) return; delete pending[id];
    let v = null; try { v = json ? JSON.parse(json) : null; } catch (e) { v = json; }
    ok ? p.res(v) : p.rej(new Error((v && v.error) || v || 'Native call failed'));
  };
  window.__forgeEmit = function (type, json) {
    let v = null; try { v = json ? JSON.parse(json) : null; } catch (e) { v = json; }
    (listeners[type] || []).forEach(fn => { try { fn(v); } catch (e) { console.error(e); } });
  };

  function call(method, args) {
    if (!N) return Mock.call(method, args || {});
    return new Promise((res, rej) => {
      const id = 'c' + (++seq); pending[id] = { res, rej };
      try { N.call(method, JSON.stringify(args || {}), id); } catch (e) { delete pending[id]; rej(e); }
    });
  }
  function on(type, fn) { (listeners[type] = listeners[type] || []).push(fn); }

  // ---------- Browser mock (development / preview) ----------
  const Mock = {
    watchTimer: null,
    call(method, a) {
      const ok = v => Promise.resolve(v);
      switch (method) {
        case 'hc.status': return ok({ status: 'available', granted: localStorage.getItem('mock.hc') === '1' });
        case 'hc.requestPermissions': localStorage.setItem('mock.hc', '1'); return ok({ granted: true });
        case 'hc.readRecovery': return ok({ stepsDaily: Array.from({ length: 30 }, (_, k) => [new Date(new Date().setHours(0, 0, 0, 0)).getTime() - (30 - k) * 864e5, 6500 + (k % 5) * 500]), stepsHourly: Array.from({ length: 12 }, (_, k) => [new Date(new Date().setHours(0, 0, 0, 0)).getTime() - 864e5 + (8 + k) * 36e5, 1700]), sleepH: 6.9, restingHr: 54, restingHrBase: 52, hrv: 61, hrvBase: 64, steps: 7421 });
        case 'hc.readHeartRate': return ok({ samples: [] });
        case 'hc.readNights': { const d0 = new Date(); d0.setHours(0, 0, 0, 0); const out = []; for (let i = Math.ceil((Date.now() - a.since) / 864e5) - 1; i >= 0; i--) { const e = d0.getTime() - i * 864e5 + 6.7 * 3600e3, s = e - (7.3 + (i % 3) * 0.3) * 3600e3; const hr = []; for (let t = s, k = 0; t < e; t += 3e5, k++) hr.push([t, 54 + (i % 4) + Math.round(8 * Math.abs(k / 88 - 0.6))]); out.push({ start: s, end: e, stages: { deep: 70 + i % 9, rem: 95 - i % 11, light: 245, awake: 24 }, hr, spo2: 95.5 + (i % 3) * 0.4 }); } return ok({ nights: out, vo2max: 44.2 }); }
        case 'hc.readDayHr': return ok({ bins: [] });
        case 'hc.writeWorkout': case 'hc.writeCardio': case 'hc.writeBody': return ok({ ok: true });
        case 'hc.readSessions': return ok({ sessions: [{ id: 'm1', type: 'run', start: Date.now() - 26 * 3600e3, end: Date.now() - 26 * 3600e3 + 42 * 60e3, distM: 7600, hrAvg: 151, hrMax: 172, kcal: 520, title: 'Morning run', hr: Array.from({ length: 168 }, (_, i) => [Date.now() - 26 * 3600e3 + i * 15e3, Math.round(128 + 30 * Math.min(1, i / 40) + 10 * Math.sin(i / 9))]) }].filter(x => !(a.skip || []).includes(x.id)) });
        case 'hc.readBody': return ok({ heightM: 1.78, entries: [{ t: Date.now() - 20 * 864e5, weightKg: 81.2, bf: 21.4 }, { t: Date.now() - 10 * 864e5, weightKg: 80.6, bf: 20.9 }, { t: Date.now() - 2 * 864e5, weightKg: 80.1, bf: 20.6, bmr: 1780 }] });
        case 'strava.streams': { const n = 300, d = [], a = [], t = [], hr = []; for (let i = 0; i < n; i++) { d.push(i * 9200 / n); a.push(40 + 120 * Math.sin(i / n * Math.PI) + 8 * Math.sin(i / 7)); t.push(i * 11); hr.push(140 + Math.round(20 * Math.sin(i / n * Math.PI))); } return ok({ distance: d, altitude: a, time: t, heartrate: hr }); }
        case 'strava.activities': return ok({ activities: [{ id: 99, type: 'cycle', start: Date.now() - 3 * 864e5, elapsed: 3900, moving: 3600, distM: 28500, elevM: 210, hrAvg: 138, watts: 182, kcal: 0, name: 'Han river ride' }, { id: 98, type: 'run', start: Date.now() - 5 * 864e5, elapsed: 3300, moving: 3200, distM: 9200, elevM: 240, hrAvg: 156, name: 'Seoraksan trail run' }] });
        case 'strava.status': return ok({ configured: !!localStorage.getItem('mock.stravaId'), connected: localStorage.getItem('mock.strava') === '1', athlete: localStorage.getItem('mock.strava') === '1' ? 'Michael' : null });
        case 'strava.configure': localStorage.setItem('mock.stravaId', a.clientId || ''); return ok({ ok: true });
        case 'strava.connect': localStorage.setItem('mock.strava', '1'); setTimeout(() => window.__forgeEmit('strava', JSON.stringify({ connected: true, athlete: 'Michael' })), 600); return ok({ opened: true });
        case 'strava.disconnect': localStorage.removeItem('mock.strava'); return ok({ ok: true });
        case 'strava.upload': return new Promise(r => setTimeout(() => r({ ok: true, activityId: 123 }), 900));
        case 'watch.status': return ok({ connected: true, name: 'Galaxy Watch9 (sim)' });
        case 'watch.send': Mock.simWatch(a); return ok({ ok: true });
        case 'workout.service': Mock.last[method] = a; return ok({});
        case 'strava.uploadStatus': return ok({ ok: true, activityId: 123 });
        case 'share.backup': { const b = new Blob([a.json], { type: 'application/json' }); const u = URL.createObjectURL(b); const l = document.createElement('a'); l.href = u; l.download = 'forge-backup.json'; l.click(); return ok({ ok: true }); }
        case 'backup.status': return ok(JSON.parse(localStorage.getItem('mock.backup') || '{"folder":null,"last":0,"private":[]}'));
        case 'backup.write': { const st = JSON.parse(localStorage.getItem('mock.backup') || '{"folder":null,"last":0,"private":[]}'); const name = 'forge-backup-' + new Date().toISOString().slice(0, 10) + '.json'; st.last = Date.now(); st.lastWhere = 'app,downloads'; st.private = [name].concat(st.private.filter(x => x !== name)).slice(0, 8); localStorage.setItem('mock.backup', JSON.stringify(st)); Mock.backups[name] = a.json; return ok({ ok: true, name, where: ['app', 'downloads'] }); }
        case 'backup.readPrivate': return Mock.backups[a.name] ? ok({ json: Mock.backups[a.name] }) : Promise.reject(new Error('Backup not found'));
        case 'backup.pickFolder': { const st = JSON.parse(localStorage.getItem('mock.backup') || '{"last":0,"private":[]}'); st.folder = 'Drive/Forge'; localStorage.setItem('mock.backup', JSON.stringify(st)); return ok(st); }
        case 'backup.clearFolder': { const st = JSON.parse(localStorage.getItem('mock.backup') || '{"last":0,"private":[]}'); st.folder = null; localStorage.setItem('mock.backup', JSON.stringify(st)); return ok(st); }
        case 'rest.show': case 'rest.clear': case 'widget.update': Mock.last[method] = a; return ok({});
        case 'photos.save': Mock.photos[a.id] = 'data:image/jpeg;base64,' + a.b64; return ok({ ok: true, url: Mock.photos[a.id] });
        case 'photos.delete': delete Mock.photos[a.id]; return ok({ ok: true });
        case 'media.saveImage': case 'media.shareImage': Mock.last[method] = { name: a.name }; return ok({ ok: true, saved: true });
        case 'sync.inbox': return ok({ sessions: [], activities: [], body: [] });
        case 'sync.schedule': return ok({ ok: true });
        case 'app.keepAwake': return ok({});
        case 'app.vibrate': if (navigator.vibrate) navigator.vibrate(a.ms || 80); return ok({});
        case 'app.openUrl': window.open(a.url, '_blank'); return ok({});
        default: return Promise.reject(new Error('Not available in preview: ' + method));
      }
    },
    backups: {}, photos: {}, last: {},
    simWatch(state) {
      if (!new URLSearchParams(location.search).has('simwatch')) return;
      clearInterval(Mock.watchTimer);
      if (!state || state.phase === 'idle') return;
      let hr = state.phase === 'work' ? 118 : 132;
      Mock.watchTimer = setInterval(() => {
        hr += (state.phase === 'work' ? 2.2 : -1.6) + (Math.random() - 0.5) * 3; hr = Math.max(85, Math.min(172, hr));
        window.__forgeEmit('watch', JSON.stringify({ type: 'hr', bpm: Math.round(hr), t: Date.now() }));
      }, 2000);
    },
  };

  window.__forgeMock = Mock;
  window.Bridge = {
    native: !!N,
    call, on,
    save(json) { try { localStorage.setItem('forge.state', json); } catch (e) { } if (N && N.saveState) try { N.saveState(json); } catch (e) { } },
    load() {
      let s = null;
      if (N && N.loadState) { try { s = N.loadState(); } catch (e) { } }
      if (!s) { try { s = localStorage.getItem('forge.state'); } catch (e) { } }
      return s;
    },
    vibrate(ms) { if (N && N.vibrate) { try { N.vibrate(ms || 80); } catch (e) { } } else if (navigator.vibrate) navigator.vibrate(ms || 80); },
    keepAwake(on) { call('app.keepAwake', { on: !!on }).catch(() => { }); },
  };
})();
