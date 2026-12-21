/* My Money Plan: a private, offline financial diet companion.
   Everything is stored in this browser only (localStorage). No accounts, no tracking. */
(function () {
  'use strict';

  var REAL_KEY = 'moneyplan-data-v1';
  try { localStorage.removeItem('moneyplan-preview-v1'); } catch (e) {} // clear any old preview copy
  var KEY = REAL_KEY;
  var WEEKS = window.WEEKS || [];
  var PROGRAM_DAYS = 56;

  // ---------- storage ----------
  function blank() {
    return { settings: null, days: {}, weeks: {}, journal: {}, pauses: [], budget: {} };
  }
  function load() {
    try {
      var raw = localStorage.getItem(KEY);
      if (!raw) return blank();
      var d = JSON.parse(raw);
      var b = blank();
      for (var k in b) if (!(k in d)) d[k] = b[k];
      return d;
    } catch (e) { return blank(); }
  }
  var data = load();
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(data)); }
    catch (e) { toast('Could not save on this device.'); }
  }

  // ---------- dates ----------
  function iso(d) {
    var m = d.getMonth() + 1, day = d.getDate();
    return d.getFullYear() + '-' + (m < 10 ? '0' : '') + m + '-' + (day < 10 ? '0' : '') + day;
  }
  function parse(s) { var p = s.split('-'); return new Date(+p[0], +p[1] - 1, +p[2]); }
  function addDays(d, n) { var x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); x.setDate(x.getDate() + n); return x; }
  function realToday() { var n = new Date(); return new Date(n.getFullYear(), n.getMonth(), n.getDate()); }
  function today() { return realToday(); }

  function diffDays(a, b) { return Math.round((b - a) / 86400000); }
  function lastSunday(d) { return addDays(d, -d.getDay()); }
  var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var MONTHS_LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  var DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  function short(d) { return MONTHS[d.getMonth()] + ' ' + d.getDate(); }
  function longDate(d) { return DAYS[d.getDay()] + ', ' + MONTHS_LONG[d.getMonth()] + ' ' + d.getDate(); }
  function dayShort(d) { return DAYS[d.getDay()].slice(0, 3) + ', ' + short(d); }

  // ---------- program position ----------
  function pos() {
    var s = data.settings; var t = today();
    var start = parse(s.startDate);
    var idx = diffDays(start, t); // 0-based day index
    var week = Math.floor(idx / 7) + 1;
    return {
      start: start, today: t, idx: idx,
      before: idx < 0, after: idx >= PROGRAM_DAYS,
      week: Math.min(Math.max(week, 1), 8),
      day: idx + 1
    };
  }
  function weekStart(n) { return addDays(parse(data.settings.startDate), (n - 1) * 7); }

  // ---------- helpers ----------
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function money(n) {
    var r = Math.round(n * 100) / 100;
    return '$' + r.toLocaleString(undefined, { minimumFractionDigits: r % 1 ? 2 : 0, maximumFractionDigits: 2 });
  }
  function dayRec(dateIso) { return data.days[dateIso] || (data.days[dateIso] = {}); }
  function weekRec(n) { return data.weeks[n] || (data.weeks[n] = {}); }
  function savedTotal() {
    var n = 0, amt = 0, d = Number(data.settings && data.settings.daily) || 0;
    for (var k in data.days) { var r = data.days[k]; if (r.save) { n++; amt += (r.saveAmt != null ? Number(r.saveAmt) : d); } }
    if (data.final && data.final.done) amt += Number(data.final.amount) || 0;
    return { days: n, amount: amt };
  }
  // ---------- savings goal ----------
  // The goal is the planned daily amount for each of the 56 days, plus any final contribution.
  // settings.plan holds the daily amount and the program day (0-55) it starts on.
  function planSteps() {
    var s = data.settings || {};
    var p = (s.plan && s.plan.length) ? s.plan : [{ from: 0, amount: Number(s.daily) || 0 }];
    return p.slice().sort(function (x, y) { return x.from - y.from; });
  }
  function amountOnDay(i) {
    var v = 0; planSteps().forEach(function (st) { if (st.from <= i) v = Number(st.amount) || 0; }); return v;
  }
  function plannedDaily() { var t = 0; for (var i = 0; i < 56; i++) t += amountOnDay(i); return t; }
  function goalTotal() { return plannedDaily() + (data.final ? Number(data.final.amount) || 0 : 0); }
  function programDay() { var p = pos(); return p.before ? 0 : Math.min(55, Math.max(0, p.idx)); }
  // Change the daily amount from a program day onward (from today by default).
  function setDaily(amount, fromDay) {
    if (!data.settings) data.settings = { goalName: '', startDate: iso(lastSunday(today())) };
    var from = fromDay == null ? programDay() : fromDay;
    var steps = planSteps().filter(function (st) { return st.from < from; });
    if (!steps.length || from === 0) steps = [];
    steps.push({ from: steps.length ? from : 0, amount: amount });
    data.settings.plan = steps; data.settings.daily = amount;
  }
  var toastTimer;
  function toast(msg) {
    var el = document.querySelector('.toast');
    if (!el) { el = document.createElement('div'); el.className = 'toast'; el.setAttribute('role', 'status'); document.body.appendChild(el); }
    el.textContent = msg; el.hidden = false;
    clearTimeout(toastTimer); toastTimer = setTimeout(function () { el.hidden = true; }, 2200);
  }
  var CHECK = '<svg aria-hidden="true" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12l5 5L20 7"/></svg>';
  var CHECK_DARK = CHECK.replace('#fff', '#2E7268');
  var CLOSE = '<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#2D4654" stroke-width="2.2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>';
  var CHEV = '<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 6l6 6-6 6"/></svg>';
  var BACK = '<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 6l-6 6 6 6"/></svg>';
  var GEAR = '<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>';
  var MOOD_COLORS = ['#D97556', '#E8A56C', '#E2C677', '#4E9A8E', '#2E7268'];
  var MOOD_LABELS = ['Rough', 'Low', 'Okay', 'Good', 'Great'];
  var WORDS = ['calm', 'content', 'happy', 'grateful', 'hopeful', 'proud', 'excited', 'motivated', 'relaxed', 'tired', 'bored', 'restless', 'stressed', 'anxious', 'worried', 'overwhelmed', 'frustrated', 'sad', 'lonely', 'guilty', 'numb'];
  var QS = [
    ['Why am I here?', 'What brought you to this purchase right now?'],
    ['How do I feel?', 'Bored, stressed, excited, tired? Name it.'],
    ['Do I need this?', 'A need covers food, safety and security, or a true second-tier need.'],
    ['What if I wait?', 'Picture next week without it.'],
    ['How will I pay for it?', 'Which line of your budget does it come from?'],
    ['Where will I put it?', 'Do you already own something that does this job?']
  ];

  function ring(fill, stroke, n, total) {
    return '<div class="ring" style="color:' + stroke + '" aria-hidden="true"><div class="track"></div>' +
      '<div class="fill" style="background:' + fill + ';border-color:' + stroke + '"></div>' +
      '<span class="word w-in">Breathe in</span><span class="word w-hold">Hold</span><span class="word w-out">Breathe out</span></div>';
  }

  // ---------- breathing timer ----------
  var breathTimer = null;
  function startBreathing(total, onTick) {
    stopBreathing();
    var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce) { onTick(total); return; }
    var count = 0;
    breathTimer = setInterval(function () {
      count++; onTick(count);
      if (count >= total) stopBreathing();
    }, 13000);
  }
  function stopBreathing() { if (breathTimer) { clearInterval(breathTimer); breathTimer = null; } }

  // ---------- screens ----------
  var app = document.getElementById('app');
  var flow = {}; // transient state for mood/pause flows

  function setNav(active, hide) {
    document.body.classList.toggle('hidden-nav', !!hide);
    var links = document.querySelectorAll('.nav a');
    for (var i = 0; i < links.length; i++) {
      if (links[i].getAttribute('data-tab') === active) links[i].setAttribute('aria-current', 'page');
      else links[i].removeAttribute('aria-current');
    }
  }

  function renderSetup(editing) {
    var s = data.settings || {};
    var t = today();
    var defStart = iso(lastSunday(t));
    setNav('', !editing);
    app.innerHTML =
      '<div class="page">' +
      (editing ? '<a class="icon-btn light" href="#/today" aria-label="Back to Today">' + BACK + '</a>' : '') +
      '<div><p class="eyebrow">' + (editing ? 'Settings' : 'Welcome') + '</p><h1 style="font-size:32px">' + (editing ? 'Your plan' : 'Let’s set up your plan') + '</h1></div>' +
      (editing ? '' : '<p class="note" style="font-size:15px">Everything you enter stays on this phone. You can skip any of these and add them later in Settings.</p>') +
      '<form class="form" id="setup">' +
      '<div class="f"><label class="lbl" for="goalName">' + (editing ? 'What are you saving for?' : 'What are your goals?') + '</label><input class="field" id="goalName" placeholder="e.g. a trip to Peru" value="' + esc(s.goalName || '') + '"></div>' +
      (editing ?
      '<div class="f"><label class="lbl" for="daily">Daily contribution ($)</label><input class="field" id="daily" type="number" inputmode="decimal" min="0" step="0.01" value="' + esc(s.daily || '') + '"></div>' +
      '<section class="card yellow" style="gap:4px"><h2>Your savings goal</h2><div class="amount"><span class="big" id="goalBig">' + money(goalTotal()) + '</span><span>by ' + dayShort(addDays(parse(s.startDate || defStart), 55)) + '</span></div><p style="margin:0;font-size:14px">Your daily amount × 56 days' + (data.final && data.final.amount ? ', plus your final contribution' : '') + '. It updates when you change your daily amount.</p></section>' : '') +
      '<div class="f"><label class="lbl" for="startDate">Program start (a Sunday)</label><input class="field" id="startDate" type="date" required value="' + esc(s.startDate || defStart) + '"><span class="note">Each program week starts on Sunday. If you pick another day, the app uses the Sunday before it.</span></div>' +
      '<button class="btn primary" type="submit">' + (editing ? 'Save changes' : 'Start my plan') + '</button>' +
      (editing ? '' : '<button class="btn ghost" type="submit">Skip for now</button>') +
      '</form>' +
      (editing ?
        '<div class="card"><h2>Your data</h2><p class="note">Your data lives only in this browser. Download a copy to keep a backup, or to move it to another device.</p>' +
        '<div class="row-btns"><button class="btn ghost small" data-act="export">Download a backup</button><label class="btn ghost small" style="cursor:pointer">Restore<input type="file" accept="application/json" id="importFile" class="sr-only"></label></div>' +
        '<button class="btn ghost small" data-act="reset" style="color:#A8432A">Erase everything</button></div>' +
        ''
        : '') +
      '</div>';
    function fieldNum(id, fallback) { var el = document.getElementById(id); return el ? (Number(el.value) || 0) : (Number(fallback) || 0); }
    document.getElementById('setup').addEventListener('submit', function (e) {
      e.preventDefault();
      var sd = parse(document.getElementById('startDate').value || defStart);
      var sun = lastSunday(sd);
      var moved = sun.getTime() !== sd.getTime();
      var newDaily = fieldNum('daily', s.daily);
      data.settings = {
        goalName: document.getElementById('goalName').value.trim(),
        daily: s.daily, plan: s.plan,
        startDate: iso(sun)
      };
      if (newDaily !== (Number(s.daily) || 0)) setDaily(newDaily);
      save();
      if (moved) toast('Start set to Sunday, ' + short(sun));
      else if (editing) toast('Saved');
      location.hash = '#/today';
    });
    var imp = document.getElementById('importFile');
    if (imp) imp.addEventListener('change', function () {
      var f = imp.files && imp.files[0]; if (!f) return;
      var r = new FileReader();
      r.onload = function () {
        try {
          var d = JSON.parse(r.result);
          if (!d || !d.settings) throw new Error('bad');
          if (!confirm('Replace everything on this phone with this backup?')) return;
          data = d; var b = blank(); for (var k in b) if (!(k in data)) data[k] = b[k];
          save(); toast('Backup restored'); location.hash = '#/today';
        } catch (e) { toast('That file isn’t a My Money Plan backup.'); }
      };
      r.readAsText(f);
    });
  }

  function renderToday() {
    var p = pos(); var s = data.settings; var t = iso(p.today);
    var rec = data.days[t] || {};
    var total = savedTotal();
    var goal = goalTotal();
    var pct = goal ? Math.min(100, total.amount / goal * 100) : 0;
    var wr = data.weeks[p.week] || {};
    var badge = p.before ? 'Starts ' + short(p.start) : p.after ? 'Program done' : 'Week ' + p.week + ' · Day ' + p.day;
    var daily = [
      ['bank', 'Check your bank app', 'Just look. No judgment.'],
      ['save', 'I made my daily contribution', s.daily ? 'Move ' + money(s.daily) + ' to your savings' : 'Set your daily amount in Settings']
    ];
    var weekly = [
      ['read', 'Read Week ' + p.week, (WEEKS[p.week - 1] || {}).title || ''],
      ['review', 'Weekly transaction review', 'Need or want? Worth it?'],
      ['journal', 'Write this week’s journal entry', 'About 20 minutes']
    ];
    if (p.week === 1 && !p.after) weekly.splice(1, 0, ['budget', 'Make your budget', '']);
    if (p.week === 3 && !p.before && !p.after) weekly.splice(1, 0, ['recommit', 'Recommit to your goal', '']);
    if (p.week === 8 && !p.before && !p.after) weekly.splice(1, 0, ['final', 'Take the Final Savings Challenge', '']);
    function linkTask(href, w, done) {
      return '<a class="task' + (done ? ' done' : '') + '" href="' + href + '"><span class="check">' + (done ? CHECK : '') + '</span><span class="t">' + esc(w[1]) + '</span>' + CHEV + '</a>';
    }
    var dailyDone = (rec.mood ? 1 : 0) + (rec.bank ? 1 : 0) + (rec.save ? 1 : 0);
    var weeklyDone = weekly.filter(function (w) { return w[0] === 'budget' ? budgetDone() : w[0] === 'final' ? !!(data.final && data.final.done) : wr[w[0]]; }).length;
    function task(scope, w, done) {
      return '<button type="button" class="task' + (done ? ' done' : '') + '" data-act="toggle" data-scope="' + scope + '" data-key="' + w[0] + '" aria-pressed="' + !!done + '">' +
        '<span class="check">' + (done ? CHECK : '') + '</span><span class="t">' + esc(w[1]) + '</span></button>';
    }
    setNav('today');
    app.innerHTML =
      '<div class="band"><div><p class="date">' + longDate(p.today) + '</p><h1>Today</h1></div>' +
      '<div class="band-actions"><span class="pill">' + badge + '</span></div><a class="icon-btn gear" href="#/settings" aria-label="Settings">' + GEAR + '</a></div>' +
      '<div class="goal-card"><div class="row"><span>' + esc(s.goalName || 'Saving goal') + '</span><span>' + (goal ? Math.round(pct) + '%' : '<a href="#/budget" style="color:#2D4654">Set a goal</a>') + '</span></div>' +
      '<div class="amount"><span class="big">' + money(total.amount) + '</span><span>' + (goal ? 'of ' + money(goal) : 'saved') + '</span></div>' +
      '<div class="bar" role="img" aria-label="' + Math.round(pct) + ' percent of goal saved"><div style="width:' + pct.toFixed(1) + '%"></div></div></div>' +
      '<div class="page today-page">' +
      '<a class="pause-btn" href="#/pause"><span class="disc"><svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#2D4654" stroke-width="2.6" stroke-linecap="round"><path d="M9 6v12M15 6v12"/></svg></span>' +
      '<span class="label">Click me before buying</span></a>' +
      (p.before ? '<p class="note" style="font-size:15px">Your program starts on Sunday, ' + short(p.start) + '. You can try everything now; your days start counting then.</p>' : '') +
      '<h2 class="section-h">Every day · ' + dailyDone + ' of 3</h2><div class="list">' +
      '<a class="task' + (rec.mood ? ' done' : '') + '" href="#/mood"><span class="check">' + (rec.mood ? CHECK : '') + '</span><span class="t">Mood check</span>' + CHEV + '</a>' +
      daily.map(function (w) { if (w[0] === 'save' && !s.daily && !rec.save) return linkTask('#/budget', ['save', 'Set your daily savings amount', ''], false); return task('day', w, rec[w[0]]); }).join('') + '</div>' +
      (p.after ? '' : '<h2 class="section-h">Sunday actions · ' + weeklyDone + ' of ' + weekly.length + '</h2><div class="list">' + weekly.map(function (w) {
        if (w[0] === 'read') return linkTask('#/week/' + p.week, w, wr.read);
        if (w[0] === 'journal') return linkTask('#/journal/' + p.week, w, wr.journal);
        if (w[0] === 'budget') return linkTask('#/budget', w, budgetDone());
        if (w[0] === 'recommit') return linkTask('#/recommit', w, wr.recommit);
        if (w[0] === 'final') return linkTask('#/final', w, !!(data.final && data.final.done));
        return task('week', w, wr[w[0]]);
      }).join('') + '</div>') +
      '</div>';
  }

  function renderMood() {
    var f = flow.mood || (flow.mood = { step: 0, breaths: 0, rating: 0, word: '', note: '' });
    setNav('', true);
    if (f.step === 0) {
      app.innerHTML = '<div class="flow dark"><div class="flow-top"><a class="icon-btn light" href="#/today" aria-label="Close">' + CLOSE + '</a><span class="lbl">Breathing</span><span style="width:44px"></span></div>' +
        '<div class="center"><h1>Let’s breathe for a minute</h1>' + ring('#E2C677', '#FBF6EC') +
        '<p style="font-size:17px;font-weight:600;margin:0" aria-live="polite" id="bcount">Breath ' + Math.min(f.breaths + 1, 5) + ' of 5</p></div><div class="spacer"></div>' +
        '<button class="btn ' + (f.breaths >= 5 ? 'yellow' : 'ghost-light') + '" data-act="mood-next" id="bnext">' + (f.breaths >= 5 ? 'Next: how are you feeling?' : 'Skip to mood check') + '</button></div>';
      if (f.breaths < 5) startBreathing(5, function (c) {
        f.breaths = c; var el = document.getElementById('bcount'); if (!el) return stopBreathing();
        el.textContent = 'Breath ' + Math.min(c + 1, 5) + ' of 5';
        if (c >= 5) { var b = document.getElementById('bnext'); b.className = 'btn yellow'; b.textContent = 'Next: how are you feeling?'; }
      });
      return;
    }
    if (f.step === 1) {
      app.innerHTML = '<div class="flow"><div class="flow-top"><a class="icon-btn light" href="#/today" aria-label="Close">' + CLOSE + '</a><span class="lbl">Mood check</span><span style="width:44px"></span></div>' +
        '<h1>How are you feeling?</h1><div class="moods" role="radiogroup" aria-label="Mood from 1 to 5">' +
        MOOD_COLORS.map(function (c, i) {
          return '<button type="button" class="mood" role="radio" aria-checked="' + (f.rating === i + 1) + '" data-act="mood-rate" data-v="' + (i + 1) + '"><span class="c" style="background:' + c + ';color:' + (i === 4 ? '#fff' : '#2D4654') + '">' + (i + 1) + '</span><span class="l">' + MOOD_LABELS[i] + '</span></button>';
        }).join('') + '</div>' +
        '<p class="serif" style="font-size:18px;margin:6px 0 0">Pick one word</p><div class="chips">' +
        WORDS.map(function (w) { return '<button type="button" class="chip" aria-pressed="' + (f.word === w) + '" data-act="mood-word" data-v="' + w + '">' + w + '</button>'; }).join('') + '</div>' +
        '<label class="lbl" for="mnote">Anything on your mind? <span class="muted" style="font-weight:400">(optional)</span></label>' +
        '<textarea class="field" id="mnote" placeholder="A few words for your daily notes…">' + esc(f.note) + '</textarea>' +
        '<div class="spacer"></div><button class="btn primary" data-act="mood-save">Save today’s check-in</button></div>';
      document.getElementById('mnote').addEventListener('input', function (e) { f.note = e.target.value; });
      return;
    }
    app.innerHTML = '<div class="flow"><div class="center"><div class="done-mark">' + CHECK.replace('#fff', '#2D4654').replace('width="15" height="15"', 'width="50" height="50"') + '</div>' +
      '<h1>Checked in</h1><p style="font-size:17px;margin:0">Mood ' + f.rating + ' of 5 · ' + esc(f.word) + '. It’s saved to your daily notes.</p></div><div class="spacer"></div>' +
      '<a class="btn ghost" href="#/journal/daily">See daily notes</a><a class="btn primary" href="#/today" data-act="flow-end">Back to Today</a></div>';
  }

  function renderPause() {
    var f = flow.pause || (flow.pause = { step: 0, breaths: 0, answers: ['', '', '', '', '', ''], item: '', choice: '' });
    setNav('', true);
    var top = function (label) { return '<div class="flow-top"><a class="icon-btn light" href="#/today" aria-label="Close">' + CLOSE + '</a><span class="lbl">' + label + '</span><span style="width:44px"></span></div>'; };
    if (f.step === 0) {
      app.innerHTML = '<div class="flow">' + top('Pause') + '<div class="center"><h1>Take a breath first</h1>' + ring('#E8A56C', '#D97556') +
        '<p style="font-size:16px;margin:0" class="muted" aria-live="polite" id="bcount">Breath ' + Math.min(f.breaths + 1, 3) + ' of 3</p></div><div class="spacer"></div>' +
        '<button class="btn ' + (f.breaths >= 3 ? 'primary' : 'ghost') + '" data-act="pause-next" id="bnext">' + (f.breaths >= 3 ? 'Continue to the questions' : 'Skip ahead') + '</button></div>';
      if (f.breaths < 3) startBreathing(3, function (c) {
        f.breaths = c; var el = document.getElementById('bcount'); if (!el) return stopBreathing();
        el.textContent = 'Breath ' + Math.min(c + 1, 3) + ' of 3';
        if (c >= 3) { var b = document.getElementById('bnext'); b.className = 'btn primary'; b.textContent = 'Continue to the questions'; }
      });
      return;
    }
    if (f.step <= 6) {
      var q = QS[f.step - 1];
      app.innerHTML = '<div class="flow">' + top('Benson’s six questions') +
        '<div class="dots" aria-hidden="true">' + QS.map(function (x, i) { return '<span' + (i < f.step ? ' class="on"' : '') + '></span>'; }).join('') + '</div>' +
        '<p style="margin:6px 0 0;font-size:14px;font-weight:600;color:#2E7268">Question ' + f.step + ' of 6</p>' +
        '<h1>' + q[0] + '</h1><p class="muted" style="margin:0;font-size:15px">' + q[1] + '</p>' +
        '<label class="lbl" for="pans">Your answer</label><textarea class="field" id="pans" placeholder="Type a few words…">' + esc(f.answers[f.step - 1]) + '</textarea>' +
        '<div class="spacer"></div><div class="row-btns"><button class="btn ghost" style="width:auto;padding:0 26px" data-act="pause-back">Back</button><button class="btn primary" data-act="pause-next">Enter</button></div></div>';
      var ta = document.getElementById('pans');
      ta.addEventListener('input', function (e) { f.answers[f.step - 1] = e.target.value; });
      ta.focus({ preventScroll: true });
      return;
    }
    if (f.step === 7) {
      app.innerHTML = '<div class="flow">' + top('Decide') + '<h1>So, are you buying it?</h1>' +
        '<p class="muted" style="margin:0;font-size:15px">Buy it if it’s a need, or a planned want that fits your budget. Otherwise, let it go and log a win.</p>' +
        '<label class="lbl" for="pitem">What was it? <span class="muted" style="font-weight:400">(optional, for your log)</span></label><input class="field" id="pitem" placeholder="e.g. a new candle" value="' + esc(f.item) + '">' +
        '<div class="summary">' + QS.map(function (x, i) { return '<div><span class="q">' + x[0] + '</span><span>' + esc(f.answers[i] || '—') + '</span></div>'; }).join('') + '</div>' +
        '<div class="spacer"></div><button class="btn teal" data-act="pause-decide" data-v="no">No, let it go</button><button class="btn ghost" data-act="pause-decide" data-v="yes">Yes, buy it</button></div>';
      document.getElementById('pitem').addEventListener('input', function (e) { f.item = e.target.value; });
      return;
    }
    var no = f.choice === 'no';
    app.innerHTML = '<div class="flow"><div class="center"><div class="done-mark">' + CHECK.replace('#fff', '#2D4654').replace('width="15" height="15"', 'width="50" height="50"') + '</div>' +
      '<h1>' + (no ? 'That’s a win for today' : 'Bought, with a plan') + '</h1><p style="font-size:16px;margin:0" class="muted">' + (no ? 'You let it go. It’s saved to your pause log.' : 'You chose to buy it after thinking it through. It’s saved to your pause log.') + '</p></div>' +
      '<div class="spacer"></div><a class="btn ghost" href="#/progress" data-act="flow-end">See your pause log</a><a class="btn primary" href="#/today" data-act="flow-end">Back to Today</a></div>';
  }


  // ---------- budget ----------
  var BUDGET = [
    { id: 'income', title: 'Money in', short: 'Money in', desc: 'What you take home each month, after tax.', color: '#4E9A8E', example: 'e.g. paycheck' },
    { id: 'bills', title: 'Fixed bills', short: 'Fixed bills', desc: 'Rent, utilities, transit, phone, insurance and minimum debt payments.', color: '#2D4654', example: 'e.g. rent' },
    { id: 'everyday', title: 'Everyday spending', short: 'Everyday', desc: 'Groceries, toiletries and household basics.', color: '#E8A56C', example: 'e.g. groceries' },
    { id: 'fun', title: 'Comfort and fun', short: 'Comfort and fun', desc: 'A set amount for coffee, meals out or treats, so enjoying yourself is part of the plan, not a slip.', color: '#D97556', example: 'e.g. coffee and meals out' }
  ];
  var MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  function bRows(id) { if (!data.budget) data.budget = {}; return data.budget[id] || (data.budget[id] = []); }
  function bTotal(id) { return (data.budget && data.budget[id] || []).reduce(function (s, r) { return s + (Number(r.amount) || 0); }, 0); }
  function bSummary() {
    var inc = bTotal('income');
    var out = ['bills', 'everyday', 'fun'].reduce(function (s, id) { return s + bTotal(id); }, 0);
    return { inc: inc, out: out, left: inc - out };
  }
  function budgetDone() { return !!(data.budget && data.budget.setupDone); }
  function dailyAmt() { return Number(data.settings && data.settings.daily) || 0; }
  // Days of the 56-day program that fall in each calendar month
  function programMonths() {
    var start = data.settings && data.settings.startDate ? parse(data.settings.startDate) : lastSunday(today());
    var out = [];
    for (var i = 0; i < 56; i++) {
      var d = addDays(start, i); var key = d.getFullYear() + '-' + d.getMonth();
      var last = out[out.length - 1];
      if (!last || last.key !== key) out.push(last = { key: key, m: d.getMonth(), first: d, last: d, days: 0 });
      last.days++; last.last = d;
    }
    return out;
  }
  function sectionRows(back) {
    return '<div class="list">' + BUDGET.map(function (sec) {
      var n = bRows(sec.id).filter(function (r) { return r.name || r.amount; }).length;
      return '<a class="task" href="#/budget/edit/' + sec.id + '"><span class="bdot" style="background:' + sec.color + '"></span>' +
        '<span class="t">' + sec.title + '<span class="bmeta">' + (n ? n + ' line' + (n === 1 ? '' : 's') : 'Not filled in yet') + '</span></span>' +
        '<span class="bamt">' + money(bTotal(sec.id)) + '</span>' + CHEV + '</a>';
    }).join('') + '</div>';
  }
  function renderBudgetStep1() {
    var s = bSummary(); var editing = budgetDone();
    setNav('budget');
    app.innerHTML = '<div class="page">' +
      (editing ? '<a class="back-link" href="#/budget">' + BACK + 'Your budget</a>' : '') +
      '<div class="steps" aria-hidden="true"><span class="on"></span><span></span></div>' +
      '<div><p class="eyebrow">' + (editing ? 'Edit your budget' : 'Set up your budget') + ' · Step 1 of 2</p><h1 style="font-size:32px">Your month</h1></div>' +
      '<p class="muted" style="margin:0;font-size:15px;line-height:1.5">Tap each section and add your lines. Amounts are per month.</p>' +
      sectionRows() +
      (s.inc === 0 ? '<section class="card"><h2>Left after these</h2><p class="note" style="font-size:15px;margin:0">Start with Money in, then fill in the other sections.</p></section>' :
        s.left >= 0 ? '<section class="card yellow"><h2>Left after these</h2><div class="amount"><span class="big">' + money(s.left) + '</span><span>a month</span></div><p style="margin:0;font-size:14px">That’s your room to save. You’ll pick your daily amount next.</p></section>' :
        '<section class="card warn"><h2>Left after these</h2><div class="amount"><span class="big">−' + money(-s.left) + '</span><span>a month</span></div><p style="margin:0;font-size:14px">You’re over. Adjust your comfort line before you plan your savings.</p></section>') +
      '<a class="btn primary" href="#/budget/savings">Next: your savings plan</a></div>';
  }
  function renderBudgetStep2() {
    var s = bSummary();
    var roomDay = Math.max(0, Math.floor(s.left * 12 / 365));
    var cur = dailyAmt();
    var opts = [], seen = {};
    [[0.25, 'A quarter of your room'], [0.5, 'Half of your room'], [0.75, 'Three-quarters of your room']].forEach(function (p) {
      var v = Math.round(roomDay * p[0]); if (v > 0 && !seen[v]) { seen[v] = 1; opts.push({ v: v, label: p[1] }); }
    });
    var months = programMonths();
    setNav('budget');
    function table(d) {
      return '<table class="mtable"><thead><tr><th>Month</th><th>Days</th><th>Saving</th></tr></thead><tbody>' +
        months.map(function (m, i) {
          var note = (i === 0 && m.first.getDate() !== 1) ? ' <span class="muted">(from the ' + ord(m.first.getDate()) + ')</span>' :
            (i === months.length - 1 && i > 0) ? ' <span class="muted">(to the ' + ord(m.last.getDate()) + ')</span>' : '';
          return '<tr><td>' + MONTHS[m.m] + note + '</td><td>' + m.days + '</td><td>' + money(m.days * d) + '</td></tr>';
        }).join('') +
        '<tr class="tot"><td>Total</td><td>56</td><td>' + money(56 * d) + '</td></tr></tbody></table>';
    }
    app.innerHTML = '<div class="page"><a class="back-link" href="#/budget/setup">' + BACK + 'Your month</a>' +
      '<div class="steps" aria-hidden="true"><span class="on"></span><span class="on"></span></div>' +
      '<div><p class="eyebrow">' + (budgetDone() ? 'Edit your budget' : 'Set up your budget') + ' · Step 2 of 2</p><h1 style="font-size:32px">Your savings plan</h1></div>' +
      (s.inc > 0 && roomDay > 0 ?
        '<section class="card ok" style="gap:4px"><p style="margin:0;font-size:15px">After your month, you have about</p><div class="amount"><span class="big">' + money(roomDay) + '</span><span>a day of room to save</span></div></section>' +
        '<h2 class="section-h" style="margin:4px 0 0">Some options</h2><div class="list">' +
        opts.map(function (o) {
          var v = o.v, perMonth = Math.round(v * 365 / 12);
          return '<button class="opt' + (v === cur ? ' on' : '') + '" data-act="bopt" data-v="' + v + '" aria-pressed="' + (v === cur) + '"><b>' + money(v) + '</b><span>a day · about ' + money(perMonth) + ' a month<em>' + o.label + ' · leaves about ' + money(s.left - perMonth) + ' a month</em></span></button>';
        }).join('') + '</div>' :
        '<section class="card"><p class="note" style="font-size:15px;margin:0">Fill in your month first and the app will show how much room you have to save.</p></section>') +
      '<div class="dayin"><label for="dailyIn">' + (opts.length ? 'Or your own:' : 'Your daily amount:') + '</label><span class="bcur"><span aria-hidden="true">$</span><input class="field" id="dailyIn" type="number" inputmode="decimal" min="0" step="0.01" placeholder="0" value="' + (cur || '') + '"></span>a day</div>' +
      '<h2 class="section-h" style="margin:4px 0 0">Your 56-day program</h2><div id="mtab">' + table(cur) + '</div>' +
      '<button class="btn primary" data-act="bsave">Save my budget</button></div>';
    document.getElementById('dailyIn').addEventListener('input', function (e) {
      var v = Number(e.target.value) || 0;
      document.getElementById('mtab').innerHTML = table(v);
      var bs = document.querySelectorAll('.opt'); for (var i = 0; i < bs.length; i++) { var on = Number(bs[i].getAttribute('data-v')) === v; bs[i].classList.toggle('on', on); bs[i].setAttribute('aria-pressed', on); }
    });
  }
  function ord(n) { var s = ['th', 'st', 'nd', 'rd'], v = n % 100; return n + (s[(v - 20) % 10] || s[v] || s[0]); }
  function renderBudgetPlan() {
    var s = bSummary(); var d = dailyAmt(); var months = programMonths();
    var ab = function (m) { return MONTHS[m.m].slice(0, 3); };
    var dot = function (c) { return '<span class="bdot inl" style="background:' + c + '"></span>'; };
    var row = function (cls, label, vals) { return '<tr class="' + cls + '"><td>' + label + '</td>' + vals.map(function (v) { return '<td>' + v + '</td>'; }).join('') + '</tr>'; };
    var same = function (v) { return months.map(function () { return money(v); }); };
    var end = months[months.length - 1].last;
    var goal = goalTotal();
    var monthSave = function (m) { var t = 0, start = parse(data.settings.startDate); for (var i = 0; i < 56; i++) { var dd = addDays(start, i); if (dd.getMonth() === m.m && dd.getFullYear() === m.first.getFullYear()) t += amountOnDay(i); } return t; };
    setNav('budget');
    app.innerHTML = '<div class="page"><div class="headrow"><div><p class="eyebrow">Your plan for the program</p><h1 style="font-size:34px">Your budget</h1></div>' +
      '<a class="gearbtn" href="#/budget/setup" aria-label="Edit your budget">' + GEAR + '</a></div>' +
      '<section class="card yellow"><h2>' + (d ? 'Saving ' + money(d) + ' a day' : 'No daily amount yet') + '</h2><div class="amount"><span class="big">' + money(goal) + '</span><span>by ' + dayShort(end) + '</span></div>' + '</section>' +
      '<table class="mtable"><thead><tr><th></th>' + months.map(function (m) { return '<th>' + ab(m) + '</th>'; }).join('') + '</tr></thead><tbody>' +
      row('', 'Money in', same(s.inc)) +
      row('', dot('#2D4654') + 'Fixed bills', same(bTotal('bills'))) +
      row('', dot('#E8A56C') + 'Everyday', same(bTotal('everyday'))) +
      row('', dot('#D97556') + 'Comfort and fun', same(bTotal('fun'))) +
      row('save', dot('#E2C677') + 'Savings', months.map(function (m) { return money(monthSave(m)); })) +
      row('left', 'Left over', months.map(function (m) { var l = s.left - monthSave(m); return (l < 0 ? '−' : '') + money(Math.abs(l)); })) +
      '</tbody></table>' +
      '<p class="muted" style="margin:0;font-size:14px;line-height:1.5">Savings changes each month because it’s counted by the days of the program in that month. To change anything, tap the settings icon.</p></div>';
  }
  function renderBudgetSection(id) {
    var sec = BUDGET.filter(function (x) { return x.id === id; })[0];
    if (!sec) { location.hash = '#/budget/setup'; return; }
    var rows = bRows(id);
    if (!rows.length) rows.push({ name: '', amount: '' });
    setNav('budget');
    app.innerHTML = '<div class="page"><a class="back-link" href="#/budget/setup">' + BACK + 'Your month</a>' +
      '<div style="display:flex;align-items:center;gap:10px"><span class="bdot big" style="background:' + sec.color + '"></span><h1 style="font-size:30px">' + sec.title + '</h1></div>' +
      '<p class="muted" style="margin:0;font-size:15px;line-height:1.5">' + sec.desc + ' Amounts are per month.</p>' +
      '<div class="brows">' + rows.map(function (r, i) {
        return '<div class="brow"><label class="sr-only" for="bn' + i + '">Item ' + (i + 1) + '</label><input class="field" id="bn' + i + '" data-bfield="name" data-i="' + i + '" placeholder="' + sec.example + '" value="' + esc(r.name) + '">' +
          '<label class="sr-only" for="ba' + i + '">Amount</label><span class="bcur"><span aria-hidden="true">$</span><input class="field" id="ba' + i + '" data-bfield="amount" data-i="' + i + '" type="number" inputmode="decimal" min="0" step="0.01" placeholder="0" value="' + esc(r.amount) + '"></span>' +
          '<button class="icon-btn light" data-act="brow-del" data-i="' + i + '" aria-label="Remove this line">' + CLOSE + '</button></div>';
      }).join('') + '</div>' +
      '<button class="btn ghost" data-act="brow-add">+ Add a line</button>' +
      '<div class="btotal"><span>Total</span><b id="btot">' + money(bTotal(id)) + '</b></div>' +
      '<a class="btn primary" href="#/budget/setup">Done</a></div>';
    app.setAttribute('data-bsec', id);
  }
  function renderBudget(sub, id) {
    if (sub === 'edit') return renderBudgetSection(id);
    if (sub === 'savings') return renderBudgetStep2();
    if (sub === 'setup' || !budgetDone()) return renderBudgetStep1();
    renderBudgetPlan();
  }
  document.addEventListener('input', function (e) {
    var el = e.target; var f = el.getAttribute && el.getAttribute('data-bfield'); if (!f) return;
    var id = app.getAttribute('data-bsec'); var i = Number(el.getAttribute('data-i'));
    var rows = bRows(id); if (!rows[i]) return;
    rows[i][f] = el.value;
    save();
    var t = document.getElementById('btot'); if (t) t.textContent = money(bTotal(id));
  });


  // ---------- goal check-ins ----------
  function renderRecommit() {
    var s = data.settings || {}; var cur = dailyAmt(); var from = programDay();
    var end = addDays(parse(s.startDate), 55);
    setNav('today');
    app.innerHTML = '<div class="page"><a class="back-link" href="#/today">' + BACK + 'Today</a>' +
      '<div><p class="eyebrow">Week 3 · Daring to dream</p><h1 style="font-size:32px">Recommit to your goal</h1></div>' +
      '<p class="muted" style="margin:0;font-size:15px;line-height:1.5">Now that you’ve let yourself dream bigger, look at your goal again.</p>' +
      '<div class="form"><div class="f"><label class="lbl" for="rcName">What are you saving for?</label><input class="field" id="rcName" placeholder="e.g. a trip to Peru" value="' + esc(s.goalName || '') + '"></div>' +
      '<div class="f"><label class="lbl" for="rcDaily">Your daily amount</label><div class="dayin" style="font-weight:500"><span class="muted">Now ' + money(cur) + ' →</span><span class="bcur"><span aria-hidden="true">$</span><input class="field" id="rcDaily" type="number" inputmode="decimal" min="0" step="0.01" value="' + (cur || '') + '"></span>a day</div></div></div>' +
      '<div id="rcCalc"></div>' +
      '<button class="btn primary" data-act="rc-save">Save my goal</button>' +
      '<button class="btn ghost" data-act="rc-keep">Keep ' + money(cur) + ' a day</button></div>';
    function calc() {
      var v = Number(document.getElementById('rcDaily').value) || 0;
      var before = 0; for (var i = 0; i < from; i++) before += amountOnDay(i);
      var rest = (56 - from) * v; var extra = Math.round((v - cur) * 365 / 12);
      document.getElementById('rcCalc').innerHTML = '<table class="mtable"><tbody>' +
        (from > 0 ? '<tr><td>Days 1–' + from + ' <span class="muted">(so far)</span></td><td>' + money(before) + '</td></tr>' : '') +
        '<tr><td>Days ' + (from + 1) + '–56 at ' + money(v) + '</td><td>' + money(rest) + '</td></tr>' +
        '<tr class="left"><td>Your new goal</td><td>' + money(before + rest + (data.final ? Number(data.final.amount) || 0 : 0)) + '</td></tr></tbody></table>' +
        (v > cur ? '<section class="card" style="background:#F9E1D6;gap:6px;margin-top:16px"><h2>Make room in your budget</h2><p style="margin:0;font-size:15px;line-height:1.5">' + money(v - cur) + ' more a day is about ' + money(extra) + ' more a month. Lower your Comfort and fun or Everyday spending to match, so your plan still adds up.</p>' +
          '<a class="btn ghost small" href="#/budget/setup" style="align-self:flex-start">Open your budget</a></section>' : '');
    }
    document.getElementById('rcDaily').addEventListener('input', calc); calc();
  }
  function renderFinal() {
    var total = savedTotal(); var planned = plannedDaily(); var f = data.final || {};
    var fun = bTotal('fun'); var idea = Math.round(fun / 2);
    var end = addDays(parse(data.settings.startDate), 55);
    setNav('today');
    if (f.done) {
      app.innerHTML = '<div class="page"><a class="back-link" href="#/today">' + BACK + 'Today</a>' +
        '<div><p class="eyebrow">Week 8</p><h1 style="font-size:32px">Final Savings Challenge</h1></div>' +
        '<section class="card yellow" style="gap:4px"><h2>Done. Your end goal</h2><div class="amount"><span class="big">' + money(goalTotal()) + '</span><span>by ' + dayShort(end) + '</span></div><p style="margin:0;font-size:14px">You added ' + money(f.amount) + ' on top of your daily saving.</p></section>' +
        '<button class="btn ghost" data-act="fin-undo">Change my final contribution</button></div>';
      return;
    }
    app.innerHTML = '<div class="page"><a class="back-link" href="#/today">' + BACK + 'Today</a>' +
      '<div><p class="eyebrow">Week 8</p><h1 style="font-size:32px">Final Savings Challenge</h1></div>' +
      '<p class="muted" style="margin:0;font-size:15px;line-height:1.5">You finished your two-week no-buy. Now you can set your own end goal and add whatever you can toward it.</p>' +
      '<section class="card yellow" style="gap:4px"><h2>Where you are</h2><div class="amount"><span class="big">' + money(total.amount) + '</span><span>saved of ' + money(planned) + '</span></div><p style="margin:0;font-size:14px">Your daily saving gets you to ' + money(planned) + ' by ' + dayShort(end) + '.</p></section>' +
      (idea > 0 ? '<section class="card ok" style="gap:6px"><h2>An idea from your budget</h2><p style="margin:0;font-size:15px;line-height:1.5">Your Comfort and fun budget is ' + money(fun) + ' a month. If you skipped it during your two-week no-buy, you should have about <b>' + money(idea) + '</b> you could put toward your goal.</p>' +
        '<button class="btn ghost small" data-act="fin-use" data-v="' + idea + '" style="align-self:flex-start">Use ' + money(idea) + '</button></section>' : '') +
      '<div class="f"><label class="lbl" for="finAmt">Your final contribution</label><div class="dayin"><span class="bcur"><span aria-hidden="true">$</span><input class="field" id="finAmt" type="number" inputmode="decimal" min="0" step="0.01" placeholder="0" value="' + (f.amount || '') + '"></span></div></div>' +
      '<div id="finCalc"></div>' +
      '<button class="btn primary" id="finDone" data-act="fin-done">I moved it to my savings</button>' +
      '<button class="btn ghost" data-act="fin-later">I’ll do it later this week</button></div>';
    function calc() {
      var v = Number(document.getElementById('finAmt').value) || 0;
      document.getElementById('finCalc').innerHTML = '<table class="mtable"><tbody><tr><td>Daily saving, all 56 days</td><td>' + money(planned) + '</td></tr>' +
        '<tr><td>Final contribution</td><td>' + money(v) + '</td></tr><tr class="left"><td>Your new end goal</td><td>' + money(planned + v) + '</td></tr></tbody></table>';
      document.getElementById('finDone').textContent = v ? 'I moved ' + money(v) + ' to my savings' : 'I moved it to my savings';
    }
    document.getElementById('finAmt').addEventListener('input', calc); calc();
  }

  function renderCourse() {
    var p = pos();
    var discs = ['#E2C677', '#E8A56C', '#D97556', '#B5D8D0'];
    setNav('course');
    app.innerHTML = '<div class="page"><div><p class="eyebrow">8 weeks · each starts on Sunday</p><h1 style="font-size:34px">Course</h1></div>' +
      WEEKS.map(function (w) {
        var start = weekStart(w.n);
        var now = !p.before && !p.after && w.n === p.week;
        var done = p.after || (!p.before && w.n < p.week);
        var meta = done ? 'Week ' + w.n + ' · done' : now ? 'This week · started Sunday ' + short(start) : 'Week ' + w.n + ' · opens Sunday ' + short(start);
        var disc = done ? '<span class="disc" style="background:#2E7268">' + CHECK + '</span>' : '<span class="disc" style="background:' + (now ? '#E2C677' : discs[(w.n - 1) % 4]) + '">' + w.n + '</span>';
        return '<a class="week-card' + (now ? ' now' : '') + (done ? ' done' : '') + '" href="#/week/' + w.n + '">' + disc +
          '<span class="txt"><span class="meta">' + meta + '</span><span class="ttl">' + w.title + '</span></span>' + CHEV + '</a>';
      }).join('') + '</div>';
  }

  function renderWeek(n) {
    var w = WEEKS[n - 1]; if (!w) { location.hash = '#/course'; return; }
    var p = pos(); var start = weekStart(n); var end = addDays(start, 6);
    var status = (p.after || (!p.before && n < p.week)) ? 'Done' : (!p.before && n === p.week) ? 'This week' : 'Opens ' + short(start);
    var wr = data.weeks[n] || {};
    setNav('course');
    app.innerHTML = '<header class="week-head" style="background:' + w.bg + ';color:' + w.fg + '">' +
      '<a class="back" href="#/course">' + BACK + 'Course</a>' +
      '<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap"><span style="font-size:14px;font-weight:700;color:' + w.accent + '">Week ' + n + '</span><span class="status">' + status + '</span></div>' +
      '<h1>' + w.title + '</h1><p style="margin:0;font-size:14px">Sunday, ' + short(start) + ' to Saturday, ' + short(end) + '</p></header>' +
      '<article class="week-body">' + w.html + '</article>' +
      '<div class="week-foot"><button class="btn ' + (wr.read ? 'ghost' : 'primary') + '" data-act="mark-read" data-n="' + n + '">' + (wr.read ? 'Read ✓' : 'Mark Week ' + n + ' as read') + '</button></div>';
    window.scrollTo(0, 0);
  }

  var jOpen = {}; // which weekly cards are expanded
  function renderJournal(sub) {
    var p = pos();
    var daily = sub === 'daily';
    var focus = (!daily && sub) ? Number(sub) : null;
    if (focus) jOpen[focus] = true;
    setNav('journal');
    var html = '<div class="page"><div><p class="eyebrow">Private to this phone</p><h1 style="font-size:34px">Journal</h1></div>' +
      '<div class="seg" role="group" aria-label="Journal view"><button aria-pressed="' + !daily + '" data-act="jtab" data-v="weekly">Weekly prompts</button><button aria-pressed="' + daily + '" data-act="jtab" data-v="daily">Daily notes</button></div>';
    if (!daily) {
      html += WEEKS.map(function (w) {
        var start = weekStart(w.n);
        var entry = data.journal[w.n] || '';
        var now = !p.before && !p.after && w.n === p.week;
        var future = !p.after && (p.before || w.n > p.week);
        if (now && !entry && jOpen[w.n] === undefined) jOpen[w.n] = true;
        var open = !!jOpen[w.n];
        var meta = 'Week ' + w.n + (now ? ' · this week' : future ? ' · opens Sunday ' + short(start) : '');
        return '<div class="j-week' + (now ? ' now' : '') + (future ? ' locked' : '') + '" id="jw' + w.n + '">' +
          '<button class="j-head" data-act="jtoggle" data-n="' + w.n + '" aria-expanded="' + open + '">' +
          '<span class="meta"><span>' + meta + '</span><span>' + (entry ? 'Saved ✓' : '') + '</span></span>' +
          '<span class="ttl">' + w.title + '</span></button>' +
          (open ? '<div class="prompt">' + w.prompt + '</div>' +
            '<label class="sr-only" for="je' + w.n + '">Week ' + w.n + ' journal entry</label><textarea class="field" id="je' + w.n + '" placeholder="Start writing…">' + esc(entry) + '</textarea>' +
            '<button class="btn primary small" style="align-self:flex-end" data-act="jsave" data-n="' + w.n + '">Save entry</button>' : '') +
          '</div>';
      }).join('');
    } else {
      var keys = Object.keys(data.days).filter(function (k) { return data.days[k].mood; }).sort().reverse();
      html += '<a class="btn ghost" href="#/mood">' + (data.days[iso(today())] && data.days[iso(today())].mood ? 'Redo today’s check-in' : 'Do today’s mood check') + '</a>';
      html += keys.length ? keys.map(function (k) {
        var m = data.days[k].mood;
        return '<div class="day-note"><div class="top"><b>' + dayShort(parse(k)) + '</b><span style="font-size:13px"><span class="dot" style="background:' + MOOD_COLORS[m.rating - 1] + '"></span>Mood ' + m.rating + ' of 5 · ' + esc(m.word) + '</span></div>' +
          (m.note ? '<p style="margin:0;font-size:15px;line-height:1.45">' + esc(m.note) + '</p>' : '') + '</div>';
      }).join('') : '<p class="empty">Your daily check-ins will show up here.</p>';
    }
    app.innerHTML = html + '</div>';
    if (focus) { var el = document.getElementById('jw' + focus); if (el) el.scrollIntoView({ block: 'start' }); }
  }

  function renderProgress() {
    var p = pos(); var s = data.settings;
    var total = savedTotal();
    var goal = goalTotal();
    var pct = goal ? Math.min(100, total.amount / goal * 100) : 0;
    var cells = '';
    for (var w = 0; w < 8; w++) {
      cells += '<span class="wk">Wk ' + (w + 1) + '</span>';
      for (var d = 0; d < 7; d++) {
        var i = w * 7 + d; var date = addDays(p.start, i); var k = iso(date);
        var saved = data.days[k] && data.days[k].save;
        var cls = 'd' + (saved ? ' saved' : '') + (i === p.idx ? ' today' : '') + (!saved && i < p.idx ? ' missed' : '');
        cells += '<span class="' + cls + '" title="' + dayShort(date) + (saved ? ': saved' : '') + '"></span>';
      }
    }
    var pauses = data.pauses.slice().reverse();
    var no = data.pauses.filter(function (x) { return x.choice === 'no'; }).length;
    setNav('progress');
    app.innerHTML = '<div class="page"><div><p class="eyebrow">' + (p.before ? 'Starts ' + short(p.start) : p.after ? 'Program complete' : 'Week ' + p.week + ' of 8') + '</p><h1 style="font-size:34px">Progress</h1></div>' +
      '<section class="card yellow"><h2>Total saved · ' + esc(s.goalName || 'your goal') + '</h2>' +
      '<div class="amount"><span class="big">' + money(total.amount) + '</span><span>' + (goal ? 'of ' + money(goal) : 'saved') + '</span></div>' +
      '<div class="bar" role="img" aria-label="' + Math.round(pct) + ' percent of goal saved"><div style="width:' + pct.toFixed(1) + '%"></div></div>' +
      '<p style="margin:0;font-size:14px">' + total.days + ' daily contribution' + (total.days === 1 ? '' : 's') + ' so far' + (data.final && data.final.done ? ', plus your ' + money(data.final.amount) + ' final contribution' : '') + '.</p></section>' +
      '<a class="card budget-link" href="#/budget"><span><h2>Your budget</h2><span class="muted" style="font-size:14px">' + (budgetDone() ? 'Saving ' + money(dailyAmt()) + ' a day' : 'Not set up yet') + '</span></span>' + CHEV + '</a>' +
      '<section class="card"><h2>Pause button log</h2><div class="counters"><div style="background:#B5D8D0"><b>' + no + '</b>Let it go</div><div style="background:#E8A56C"><b>' + (data.pauses.length - no) + '</b>Bought</div></div>' +
      (pauses.length ? pauses.map(function (x) {
        var d = new Date(x.ts);
        return '<div class="log-row"><span class="x"><span style="font-size:16px;font-weight:600">' + esc(x.item || 'Unnamed purchase') + '</span><span class="muted" style="font-size:13px">' + dayShort(d) + (x.answers[1] ? ' · felt ' + esc(x.answers[1]) : '') + '</span></span>' +
          '<span class="tag ' + (x.choice === 'no' ? 'no">Let go' : 'yes">Bought') + '</span></div>';
      }).join('') : '<p class="empty">Each time you use the pause button, your decision shows up here.</p>') +
      '</section></div>';
  }

  // ---------- actions ----------
  document.addEventListener('click', function (e) {
    var el = e.target.closest('[data-act]'); if (!el) return;
    var act = el.getAttribute('data-act');
    var t = iso(today());
    if (act === 'brow-add') { bRows(app.getAttribute('data-bsec')).push({ name: '', amount: '' }); save(); renderBudgetSection(app.getAttribute('data-bsec')); var ins = document.querySelectorAll('[data-bfield=name]'); if (ins.length) ins[ins.length - 1].focus(); return; }
    if (act === 'brow-del') { var bid = app.getAttribute('data-bsec'); bRows(bid).splice(Number(el.getAttribute('data-i')), 1); save(); renderBudgetSection(bid); return; }
    if (act === 'rc-save' || act === 'rc-keep') {
      var nm = document.getElementById('rcName').value.trim(); if (data.settings) data.settings.goalName = nm;
      if (act === 'rc-save') { var nv = Number(document.getElementById('rcDaily').value) || 0; if (nv !== dailyAmt()) setDaily(nv); }
      weekRec(3).recommit = true; save(); toast('Goal saved: ' + money(goalTotal())); location.hash = '#/today'; return;
    }
    if (act === 'fin-use') { var fi = document.getElementById('finAmt'); fi.value = el.getAttribute('data-v'); fi.dispatchEvent(new Event('input', { bubbles: true })); return; }
    if (act === 'fin-done' || act === 'fin-later') {
      var fv = Number(document.getElementById('finAmt').value) || 0;
      if (act === 'fin-done' && !fv) { toast('Enter an amount first'); return; }
      data.final = { amount: fv, done: act === 'fin-done', ts: Date.now() }; save();
      toast(act === 'fin-done' ? money(fv) + ' added to your total' : 'Saved for later this week');
      location.hash = '#/today'; return;
    }
    if (act === 'fin-undo') { if (data.final) data.final.done = false; save(); renderFinal(); return; }
    if (act === 'bopt') { var inp = document.getElementById('dailyIn'); inp.value = el.getAttribute('data-v'); inp.dispatchEvent(new Event('input', { bubbles: true })); return; }
    if (act === 'bsave') {
      var dv = Number(document.getElementById('dailyIn').value) || 0;
      if (!dv) { toast('Pick a daily amount first'); return; }
      if (dv !== dailyAmt()) setDaily(dv, budgetDone() ? null : 0);
      bRows('income'); data.budget.setupDone = true; save();
      toast('Budget saved'); location.hash = '#/budget'; return;
    }
    if (act === 'toggle') {
      var key = el.getAttribute('data-key');
      var rec = el.getAttribute('data-scope') === 'day' ? dayRec(t) : weekRec(pos().week);
      rec[key] = !rec[key];
      if (key === 'save') { if (rec[key]) { rec.saveAmt = dailyAmt(); toast(money(rec.saveAmt) + ' added to your total'); } else delete rec.saveAmt; }
      save(); renderToday();
    } else if (act === 'mood-next') { stopBreathing(); flow.mood.step = 1; renderMood(); }
    else if (act === 'mood-rate') { flow.mood.rating = Number(el.getAttribute('data-v')); renderMood(); }
    else if (act === 'mood-word') { flow.mood.word = el.getAttribute('data-v'); renderMood(); }
    else if (act === 'mood-save') {
      var f = flow.mood;
      if (!f.rating || !f.word) { toast('Pick a mood and one word first'); return; }
      dayRec(t).mood = { rating: f.rating, word: f.word, note: f.note.trim() };
      save(); f.step = 2; renderMood();
    } else if (act === 'pause-next') { stopBreathing(); flow.pause.step++; renderPause(); }
    else if (act === 'pause-back') { flow.pause.step = Math.max(0, flow.pause.step - 1); renderPause(); }
    else if (act === 'pause-decide') {
      var pf = flow.pause; pf.choice = el.getAttribute('data-v');
      data.pauses.push({ ts: Date.now(), item: pf.item.trim(), answers: pf.answers.slice(), choice: pf.choice });
      save(); pf.step = 8; renderPause();
    } else if (act === 'flow-end') { flow = {}; }
    else if (act === 'mark-read') { var n = el.getAttribute('data-n'); weekRec(n).read = !weekRec(n).read; save(); renderWeek(Number(n)); }
    else if (act === 'jtab') { location.hash = el.getAttribute('data-v') === 'daily' ? '#/journal/daily' : '#/journal'; }
    else if (act === 'jtoggle') {
      var tn = el.getAttribute('data-n'); jOpen[tn] = !jOpen[tn];
      var keep = window.scrollY; renderJournal(); window.scrollTo(0, keep);
    }
    else if (act === 'jsave') {
      var jn = el.getAttribute('data-n'); var val = document.getElementById('je' + jn).value;
      data.journal[jn] = val; weekRec(jn).journal = !!val.trim();
      save(); jOpen[jn] = false; toast('Entry saved');
      var y = window.scrollY; renderJournal(); window.scrollTo(0, y);
      var card = document.getElementById('jw' + jn); if (card) card.scrollIntoView({ block: 'nearest' });
    } else if (act === 'export') {
      var blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'money-plan-backup-' + t + '.json';
      document.body.appendChild(a); a.click(); a.remove();
    } else if (act === 'reset') {
      if (confirm('Erase all your entries and settings on this phone? This can’t be undone unless you have a backup.')) {
        data = blank(); save(); location.hash = '#/setup';
      }
    }
  });

  // ---------- router ----------
  function route() {
    stopBreathing();
    app.removeAttribute('data-bsec');
    var h = (location.hash || '#/today').replace(/^#\/?/, '').split('/');
    if (!data.settings && h[0] !== 'setup') { location.hash = '#/setup'; return; }
    if (h[0] !== 'mood') delete flow.mood;
    if (h[0] !== 'pause') delete flow.pause;
    switch (h[0]) {
      case 'setup': renderSetup(false); break;
      case 'settings': renderSetup(true); break;
      case 'mood': renderMood(); break;
      case 'pause': renderPause(); break;
      case 'course': renderCourse(); break;
      case 'week': renderWeek(Number(h[1])); break;
      case 'journal': renderJournal(h[1]); break;
      case 'progress': renderProgress(); break;
      case 'budget': renderBudget(h[1], h[2]); break;
      case 'recommit': renderRecommit(); break;
      case 'final': renderFinal(); break;
      default: renderToday();
    }
    if (h[0] !== 'journal' || !h[1] || h[1] === 'daily') window.scrollTo(0, 0);
  }
  window.addEventListener('hashchange', route);
  // Refresh Today when the app comes back after midnight
  document.addEventListener('visibilitychange', function () { if (!document.hidden && (location.hash === '#/today' || !location.hash)) route(); });
  route();

  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    window.addEventListener('load', function () { navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(function (r) { r.update(); }).catch(function () {}); });
  }
})();
