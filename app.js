(function () {
  'use strict';
  var J = window.JALSA;
  var KEY = 'jalsa.log.v1', TKEY = 'jalsa.timer.v1';
  var $ = function (s) { return document.querySelector(s); };
  function load() { try { return J.normalize(JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { return J.normalize({}); } }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {} }
  var state = load();
  var CIRC = 2 * Math.PI * 68;

  var timer = { mode: 'focus', running: false, endsAt: 0, left: state.focus * 60 };
  try {
    var t = JSON.parse(localStorage.getItem(TKEY) || 'null');
    if (t && t.mode) {
      timer.mode = t.mode;
      if (t.endsAt && t.endsAt > Date.now()) { timer.running = true; timer.endsAt = t.endsAt; }
      else if (t.endsAt && Date.now() - t.endsAt < 2 * 3600 * 1000) { timer.running = true; timer.endsAt = t.endsAt; }  // خلص وهو مقفول
      else if (t.left) { timer.left = t.left; }
    }
  } catch (e) {}

  function persistTimer() { try { localStorage.setItem(TKEY, JSON.stringify(timer)); } catch (e) {} }
  function totalSec() { return (timer.mode === 'focus' ? state.focus : state.brk) * 60; }
  function remaining() {
    if (timer.running) return Math.max(0, Math.round((timer.endsAt - Date.now()) / 1000));
    return Math.max(0, Math.round(timer.left));
  }

  function beep() {
    try {
      var Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      var ctx = new Ctx(), o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'sine'; o.frequency.value = 660; g.gain.value = 0.08;
      o.connect(g); g.connect(ctx.destination);
      o.start(); setTimeout(function () { try { o.stop(); ctx.close(); } catch (e) {} }, 700);
    } catch (e) {}
  }

  function renderClock() {
    var left = remaining(), total = totalSec();
    var pct = total ? Math.min(1, 1 - left / total) : 0;
    $('#clock').textContent = J.mmss(left);
    $('#modeLabel').textContent = timer.mode === 'focus' ? 'جلسة تركيز' : 'راحة';
    $('#stateLabel').textContent = timer.running ? 'شغالة' : (left === total ? 'جاهز' : 'واقفة مؤقتًا');
    $('#start').textContent = timer.running ? 'وقف مؤقت' : (left === total ? 'ابدأ' : 'كمّل');
    var f = $('#ringFill');
    f.setAttribute('stroke-dasharray', CIRC.toFixed(2));
    f.setAttribute('stroke-dashoffset', (CIRC * (1 - pct)).toFixed(2));
    document.body.classList.toggle('is-break', timer.mode === 'brk');
  }

  function renderStats() {
    var st = J.stats(state.sessions, Date.now());
    $('#todayLine').textContent = st.today > 0 ? 'النهاردة: ' + J.count(st.today, J.U.session) : 'لسه مفيش جلسة النهاردة.';
    var max = Math.max(1, Math.max.apply(null, st.week.map(function (d) { return d.count; })));
    $('#week').innerHTML = st.week.map(function (d) {
      var h = Math.round((d.count / max) * 100), label = '';
      try { label = new Intl.DateTimeFormat('ar-EG', { weekday: 'narrow' }).format(J.keyToDate(d.key)); } catch (e) {}
      return '<div class="day' + (d.isToday ? ' today' : '') + (d.count ? ' has' : '') + '">' +
        '<span class="cnt">' + J.toAr(d.count) + '</span>' +
        '<span class="bar"><span class="bar-fill" style="height:' + h + '%"></span></span>' +
        '<span class="dow">' + label + '</span></div>';
    }).join('');
    $('#streak').textContent = st.streak > 0
      ? 'سلسلة ' + J.count(st.streak, J.U.day) + ' فيها جلسة واحدة على الأقل كل يوم.'
      : 'لسه مفيش سلسلة — أول يوم فيه جلسة واحدة هيبدأ العد.';
  }

  function renderSettings() { $('#focusVal').textContent = J.toAr(state.focus); $('#brkVal').textContent = J.toAr(state.brk); }

  function renderList() {
    var list = $('#list');
    if (!state.sessions.length) { list.innerHTML = '<li class="empty">لسه مفيش جلسات مسجّلة.</li>'; return; }
    var sorted = state.sessions.slice().sort(function (a, b) { return b.at - a.at; }).slice(0, 20);
    list.innerHTML = sorted.map(function (s) {
      var d = new Date(s.at), day = '', time = '';
      try {
        day = new Intl.DateTimeFormat('ar-EG', { day: 'numeric', month: 'long' }).format(d);
        time = new Intl.DateTimeFormat('ar-EG', { hour: 'numeric', minute: '2-digit' }).format(d);
      } catch (e) {}
      return '<li><div class="row-main"><b>' + J.count(s.minutes, J.U.minute) + '</b><span class="when">' + day + ' · ' + time + '</span></div></li>';
    }).join('');
  }

  function render() { renderClock(); renderStats(); renderSettings(); renderList(); }

  function tick() { if (timer.running) { if (remaining() <= 0) { finish(); return; } renderClock(); } }
  function finish() {
    timer.running = false;
    if (timer.mode === 'focus') { state.sessions.push({ at: Date.now(), minutes: state.focus }); save(); beep(); timer.mode = 'brk'; }
    else { beep(); timer.mode = 'focus'; }
    timer.left = (timer.mode === 'focus' ? state.focus : state.brk) * 60;
    persistTimer(); render();
  }

  $('#start').addEventListener('click', function () {
    if (timer.running) { timer.left = remaining(); timer.running = false; timer.endsAt = 0; }
    else { timer.endsAt = Date.now() + remaining() * 1000; timer.running = true; }
    persistTimer(); renderClock();
  });
  $('#reset').addEventListener('click', function () {
    timer.running = false; timer.endsAt = 0; timer.left = totalSec(); persistTimer(); renderClock();
  });
  document.addEventListener('click', function (ev) {
    var f = ev.target.closest('[data-focus]');
    if (f) {
      state.focus = J.clampInt(state.focus + (+f.getAttribute('data-focus')), J.LIMITS.focus[0], J.LIMITS.focus[1]);
      if (!timer.running && timer.mode === 'focus') timer.left = state.focus * 60;
      save(); persistTimer(); render(); return;
    }
    var b = ev.target.closest('[data-brk]');
    if (b) {
      state.brk = J.clampInt(state.brk + (+b.getAttribute('data-brk')), J.LIMITS.brk[0], J.LIMITS.brk[1]);
      if (!timer.running && timer.mode === 'brk') timer.left = state.brk * 60;
      save(); persistTimer(); render();
    }
  });
  $('#export').addEventListener('click', function () {
    if (!state.sessions.length) { $('#err').textContent = 'مفيش جلسات تتصدّر.'; return; }
    $('#err').textContent = '';
    var blob = new Blob([J.csv(state.sessions)], { type: 'text/csv;charset=utf-8' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = 'jalsa.csv';
    document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  });

  setInterval(tick, 500);
  render();
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () { navigator.serviceWorker.register('sw.js').catch(function () {}); });
  }
})();
