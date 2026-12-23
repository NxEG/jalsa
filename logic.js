/* جَلسة — منطق مؤقّت التركيز. بلا أي مكتبة خارجية. */
(function (root) {
  'use strict';
  var AR = '٠١٢٣٤٥٦٧٨٩';
  function toAr(n) { return String(n).replace(/[0-9]/g, function (d) { return AR[+d]; }); }
  function toEn(s) {
    return String(s).replace(/[٠-٩]/g, function (d) { return String(AR.indexOf(d)); })
      .replace(/[۰-۹]/g, function (d) { return String(d.charCodeAt(0) - 0x06F0); }).replace(/[^\d]/g, '');
  }
  function arPlural(n, f) {
    var m = n % 100;
    if (n === 1) return f.one;
    if (n === 2) return f.two;
    if (m >= 3 && m <= 10) return f.few;
    return f.many;
  }
  var U = {
    session: { one: 'جلسة', oneFull: 'جلسة واحدة', two: 'جلستين', few: 'جلسات', many: 'جلسة' },
    day: { one: 'يوم', oneFull: 'يوم واحد', two: 'يومين', few: 'أيام', many: 'يوم' },
    minute: { one: 'دقيقة', oneFull: 'دقيقة واحدة', two: 'دقيقتين', few: 'دقايق', many: 'دقيقة' }
  };
  function count(n, unit) {
    if (n === 1) return unit.oneFull;
    if (n === 2) return unit.two;
    return toAr(n) + ' ' + arPlural(n, unit);
  }
  var LIMITS = { focus: [1, 90], brk: [1, 30] };
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function dayKey(ts) { var d = new Date(ts); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function keyToDate(k) { var p = String(k).split('-'); return new Date(+p[0], +p[1] - 1, +p[2]); }
  function addDays(k, n) { var d = keyToDate(k); d.setDate(d.getDate() + n); return dayKey(d.getTime()); }
  function mmss(sec) { sec = Math.max(0, Math.round(sec)); return toAr(pad(Math.floor(sec / 60))) + ':' + toAr(pad(sec % 60)); }
  function clampInt(v, min, max) { var n = parseInt(v, 10); if (isNaN(n)) n = min; return Math.min(max, Math.max(min, n)); }

  // يوم بيتحسب لو فيه جلسة واحدة على الأقل. اليوم الفاضي بيكسر السلسلة.
  function byDay(sessions) {
    var m = {};
    sessions.forEach(function (s) { var k = dayKey(s.at); m[k] = (m[k] || 0) + 1; });
    return m;
  }
  function streak(sessions, now) {
    var m = byDay(sessions);
    var k = dayKey(now);
    var n = 0;
    if (!m[k]) k = addDays(k, -1);   // النهاردة لسه ما بدأش = مش كسر
    while (m[k]) { n += 1; k = addDays(k, -1); }
    return n;
  }
  function weekSeries(sessions, now) {
    var m = byDay(sessions), out = [], base = dayKey(now);
    for (var i = 6; i >= 0; i--) {
      var k = addDays(base, -i);
      out.push({ key: k, count: m[k] || 0, isToday: i === 0 });
    }
    return out;
  }
  function stats(sessions, now) {
    var m = byDay(sessions);
    var todayKey = dayKey(now);
    var total = sessions.length;
    var totalMin = sessions.reduce(function (s, x) { return s + (x.minutes || 0); }, 0);
    var week = weekSeries(sessions, now);
    return {
      today: m[todayKey] || 0, total: total, totalMin: totalMin,
      streak: streak(sessions, now), week: week,
      weekCount: week.reduce(function (s, d) { return s + d.count; }, 0),
      activeDays: Object.keys(m).length
    };
  }
  function csv(sessions) {
    var head = 'date,time,minutes';
    var lines = sessions.slice().sort(function (a, b) { return a.at - b.at; }).map(function (s) {
      var d = new Date(s.at);
      return [dayKey(s.at), pad(d.getHours()) + ':' + pad(d.getMinutes()), s.minutes || 0].join(',');
    });
    return '\ufeff' + head + '\n' + lines.join('\n') + '\n';
  }
  function normalize(raw) {
    var s = { focus: 25, brk: 5, sessions: [] };
    if (raw && typeof raw === 'object') {
      if (raw.focus) s.focus = clampInt(raw.focus, LIMITS.focus[0], LIMITS.focus[1]);
      if (raw.brk) s.brk = clampInt(raw.brk, LIMITS.brk[0], LIMITS.brk[1]);
      if (Array.isArray(raw.sessions)) {
        s.sessions = raw.sessions.filter(function (x) { return x && typeof x.at === 'number'; })
          .map(function (x) { return { at: x.at, minutes: x.minutes || s.focus }; });
      }
    }
    return s;
  }
  root.JALSA = { toAr: toAr, toEn: toEn, arPlural: arPlural, count: count, U: U, LIMITS: LIMITS,
    dayKey: dayKey, addDays: addDays, keyToDate: keyToDate, mmss: mmss, clampInt: clampInt,
    byDay: byDay, streak: streak, weekSeries: weekSeries, stats: stats, csv: csv, normalize: normalize };
})(window);
