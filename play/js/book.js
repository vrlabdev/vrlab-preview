// Booking form for the looks. Runs on built-in sample data and sends nothing.
// Every place where the real site talks to the club's system is marked «REAL CALL».
// The form markup is the same in both looks (ids below); only the CSS differs.
(function () {
  'use strict';
  var form = document.getElementById('book');
  if (!form) return;

  // ---- price list --------------------------------------------------------------------------------------------
  // REAL CALL: GET {API}/api/public/prices  ->  { venue: { tz, hours, slot_min }, tariffs: [{ kind, name, minutes, price }] }
  // Sample = the time rows of crm/server/src/seed.ts (prices in kopecks). Lengths with no row of their own are priced
  // the way the system prices them: the longest row whose minutes divide the length, times the quotient (2 ч = 1 ч × 2).
  var TARIFFS = [
    { minutes: 15, price: 40000 }, { minutes: 30, price: 80000 }, { minutes: 45, price: 120000 },
    { minutes: 60, price: 150000 }, { minutes: 90, price: 220000 },
  ];
  var LENGTHS = [15, 30, 45, 60, 90, 120, 180];
  var HOURS = [[11, 22], [11, 22], [11, 22], [11, 22], [11, 23], [11, 23], [11, 23]]; // Mon..Sun, as published
  var STEP = 30; // the grid shown to guests; the system's own grid is 15 minutes (venue.slot_min)
  var VR_STATIONS = 8;

  function priceOf(min) {
    var exact = TARIFFS.filter(function (t) { return t.minutes === min; })[0];
    if (exact) return exact.price;
    var fit = TARIFFS.filter(function (t) { return min % t.minutes === 0; }).sort(function (a, b) { return b.minutes - a.minutes; })[0];
    return fit ? fit.price * (min / fit.minutes) : null;
  }
  function rub(kop) { return String(Math.round(kop / 100)).replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0') + '\u00a0₽'; }
  function lengthName(min) {
    if (min < 60) return min + '\u00a0мин';
    if (min === 60) return '1\u00a0час';
    if (min === 90) return '1,5\u00a0часа';
    var h = min / 60;
    return h + '\u00a0' + (h < 5 ? 'часа' : 'часов');
  }
  function pad(n) { return (n < 10 ? '0' : '') + n; }

  // ---- dates: today and the next six days, Vladivostok time -----------------------------------------------------
  var WD = ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'];
  var MON = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
  var vNow = new Date(Date.now() + 10 * 3600 * 1000); // getUTC* of this = wall clock in Vladivostok
  var days = [];
  for (var i = 0; i < 7; i++) {
    var d = new Date(Date.UTC(vNow.getUTCFullYear(), vNow.getUTCMonth(), vNow.getUTCDate() + i));
    days.push({
      iso: d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCDate()),
      label: i === 0 ? 'Сегодня' : i === 1 ? 'Завтра' : WD[d.getUTCDay()],
      date: d.getUTCDate() + ' ' + MON[d.getUTCMonth()],
      weekday: (d.getUTCDay() + 6) % 7, // 0 = Monday
      today: i === 0,
    });
  }

  // ---- free slots -------------------------------------------------------------------------------------------------
  // REAL CALL: GET {API}/api/public/free?day=YYYY-MM-DD&minutes=60&players=4&unit=vr|sim
  //   -> { day, minutes, players, slots: [{ starts_at, free }] }  (the same logic as /api/free in the journal)
  // Sample: a made-up but repeatable number of free stations per start time, busier in the evening and at weekends.
  function sampleFree(day, startMin, unit) {
    var seed = 0, s = day.iso + ':' + startMin + ':' + unit;
    for (var k = 0; k < s.length; k++) seed = (seed * 31 + s.charCodeAt(k)) >>> 0;
    var r = (seed % 1000) / 1000;
    var busy = (startMin >= 17 * 60 ? 0.35 : 0) + (day.weekday >= 5 ? 0.3 : 0);
    if (unit === 'sim') return r < 0.45 + busy / 2 ? 0 : 1;
    return Math.max(0, Math.min(VR_STATIONS, Math.round(VR_STATIONS * (1 - busy) * (0.35 + r * 0.8))));
  }
  function slotsFor(day, minutes, unit) {
    var h = HOURS[day.weekday], out = [];
    var nowMin = vNow.getUTCHours() * 60 + vNow.getUTCMinutes();
    for (var m = h[0] * 60; m + minutes <= h[1] * 60; m += STEP) {
      if (day.today && m < nowMin + 30) continue; // not in the past, and not in the next half hour
      out.push({ min: m, free: sampleFree(day, m, unit) });
    }
    return out;
  }

  // ---- elements -----------------------------------------------------------------------------------------------------
  var $ = function (id) { return document.getElementById(id); };
  var datesBox = $('dates'), lengthsBox = $('lengths'), slotsBox = $('slots'), slotsNote = $('slots-note');
  var players = $('players'), plMinus = $('pl-minus'), plPlus = $('pl-plus'), playersRow = $('players-row');
  var total = $('total'), done = $('done');

  var params = new URLSearchParams(location.search);
  var state = {
    unit: params.get('unit') === 'sim' ? 'sim' : 'vr',
    day: 0,
    minutes: LENGTHS.indexOf(parseInt(params.get('min'), 10)) >= 0 ? parseInt(params.get('min'), 10) : 60,
    players: Math.max(1, Math.min(VR_STATIONS, parseInt(params.get('players'), 10) || 2)),
    time: null,
  };

  function radio(name, value, checked, html, disabled, describedby) {
    var id = name + '-' + String(value).replace(/\W/g, '');
    return '<label class="chip' + (disabled ? ' is-off' : '') + '" for="' + id + '">' +
      '<input type="radio" name="' + name + '" id="' + id + '" value="' + value + '"' + (checked ? ' checked' : '') +
      (disabled ? ' disabled' : '') + (describedby ? ' aria-describedby="' + describedby + '"' : '') + '>' +
      '<span class="chip-in">' + html + '</span></label>';
  }

  function drawDates() {
    datesBox.innerHTML = days.map(function (d, i) {
      return radio('day', i, i === state.day, '<b>' + d.label + '</b><small>' + d.date + '</small>');
    }).join('');
  }
  function drawLengths() {
    lengthsBox.innerHTML = LENGTHS.map(function (m) {
      return radio('minutes', m, m === state.minutes, '<b>' + lengthName(m) + '</b><small>' + rub(priceOf(m)) + '</small>');
    }).join('');
  }
  function drawSlots() {
    var need = state.unit === 'sim' ? 1 : state.players;
    var list = slotsFor(days[state.day], state.minutes, state.unit);
    var any = false;
    slotsBox.innerHTML = list.map(function (s) {
      var ok = s.free >= need;
      if (ok) any = true;
      var t = pad(Math.floor(s.min / 60)) + ':' + pad(s.min % 60);
      if (!ok && state.time === s.min) state.time = null;
      return radio('time', s.min, ok && state.time === s.min, '<b>' + t + '</b>' + (ok ? '' : '<small>занято</small>'), !ok);
    }).join('');
    if (!list.length) slotsNote.textContent = 'На сегодня запись уже закрыта. Выберите другой день.';
    else if (!any) slotsNote.textContent = 'В этот день нет времени сразу на ' + need + ' ' + plural(need, 'систему', 'системы', 'систем') + '. Выберите другой день или позвоните нам.';
    else slotsNote.textContent = 'Зачёркнутое время уже занято.';
  }
  function plural(n, one, few, many) {
    var a = n % 10, b = n % 100;
    return a === 1 && b !== 11 ? one : a >= 2 && a <= 4 && (b < 12 || b > 14) ? few : many;
  }
  function drawTotal() {
    var n = state.unit === 'sim' ? 1 : state.players;
    var p = priceOf(state.minutes);
    var what = state.unit === 'sim' ? 'автосимулятор' : n + '\u00a0' + plural(n, 'система', 'системы', 'систем');
    total.innerHTML = lengthName(state.minutes) + ', ' + what + ': <b>' + rub(p * n) + '</b>';
  }
  function drawPlayers() {
    players.value = state.players;
    plMinus.disabled = state.players <= 1;
    plPlus.disabled = state.players >= VR_STATIONS;
    playersRow.hidden = state.unit === 'sim';
  }
  function redraw() { drawPlayers(); drawSlots(); drawTotal(); }

  // ---- events -------------------------------------------------------------------------------------------------------
  form.addEventListener('change', function (e) {
    var t = e.target;
    if (t.name === 'unit') state.unit = t.value;
    else if (t.name === 'day') { state.day = +t.value; state.time = null; }
    else if (t.name === 'minutes') state.minutes = +t.value;
    else if (t.name === 'time') { state.time = +t.value; clearErr('time'); return; }
    else if (t.id === 'players') { state.players = Math.max(1, Math.min(VR_STATIONS, parseInt(t.value, 10) || 1)); }
    else return;
    redraw();
  });
  plMinus.addEventListener('click', function () { state.players = Math.max(1, state.players - 1); redraw(); });
  plPlus.addEventListener('click', function () { state.players = Math.min(VR_STATIONS, state.players + 1); redraw(); });

  function setErr(name, text) {
    var el = $(name + '-err'), input = name === 'time' ? null : $(name);
    el.textContent = text; el.hidden = false;
    if (input) input.setAttribute('aria-invalid', 'true');
  }
  function clearErr(name) {
    var el = $(name + '-err'), input = name === 'time' ? null : $(name);
    el.textContent = ''; el.hidden = true;
    if (input) input.removeAttribute('aria-invalid');
  }
  ['name', 'phone', 'consent'].forEach(function (n) { $(n).addEventListener('input', function () { clearErr(n); }); });

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var bad = [];
    var name = $('name').value.trim(), phone = $('phone').value.replace(/\D/g, '');
    ['time', 'name', 'phone', 'consent'].forEach(clearErr);
    if (state.time === null) { setErr('time', 'Выберите время начала.'); bad.push(slotsBox.querySelector('input:not([disabled])') || slotsBox); }
    if (!name) { setErr('name', 'Напишите, как к вам обращаться.'); bad.push($('name')); }
    if (phone.length < 10 || phone.length > 11) { setErr('phone', 'Нужен номер из 10 или 11 цифр, например +7 900 000-00-00.'); bad.push($('phone')); }
    if (!$('consent').checked) { setErr('consent', 'Без согласия мы не можем принять заявку.'); bad.push($('consent')); }
    if (bad.length) { bad[0].focus(); return; }

    var day = days[state.day];
    var n = state.unit === 'sim' ? 1 : state.players;
    var request = {
      day: day.iso,
      start: pad(Math.floor(state.time / 60)) + ':' + pad(state.time % 60), // Vladivostok time; the system turns it into starts_at
      minutes: state.minutes,
      players: n,
      unit: state.unit,
      name: name,
      phone: phone.length === 10 ? '7' + phone : phone.replace(/^8/, '7'),
      consent: true,
      consent_version: '2026-12', // which text of the policy the guest agreed to
      source: 'site',
    };
    // REAL CALL: POST {API}/api/public/bookings  body = request
    //   -> 201 { booking: { id, status: 'new', day, start, minutes, players, unit, price_hint } }
    //   -> 409 { error: 'slot_taken' }  the time went while the guest was typing: redraw the slots and say so
    //   -> 429 { error: 'rate_limited' }  too many requests from one phone or address
    // In the look nothing is sent: the confirmation below is shown straight away.
    showDone(request, day);
  });

  function showDone(r, day) {
    var list = $('done-list');
    var what = r.unit === 'sim' ? 'Автосимулятор' : r.players + '\u00a0' + plural(r.players, 'система', 'системы', 'систем') + ' VR';
    var rows = [
      ['Когда', day.label + ', ' + day.date + ', в\u00a0' + r.start],
      ['Что', what + ', ' + lengthName(r.minutes)],
      ['Стоимость', rub(priceOf(r.minutes) * r.players)],
      ['Имя', r.name],
      ['Телефон', '+' + r.phone.replace(/^(\d)(\d{3})(\d{3})(\d{2})(\d{2})$/, '$1 $2 $3-$4-$5')],
    ];
    list.innerHTML = rows.map(function (x) { return '<dt>' + x[0] + '</dt><dd>' + esc(x[1]) + '</dd>'; }).join('');
    form.hidden = true;
    done.hidden = false;
    var title = $('done-title');
    title.focus();
    window.scrollTo(0, done.getBoundingClientRect().top + window.scrollY - 80);
  }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  $('again').addEventListener('click', function () {
    done.hidden = true; form.hidden = false; state.time = null; redraw();
    form.querySelector('input, button').focus();
  });

  // first draw
  var unitInput = form.querySelector('input[name="unit"][value="' + state.unit + '"]');
  if (unitInput) unitInput.checked = true;
  drawDates(); drawLengths(); redraw();
})();
