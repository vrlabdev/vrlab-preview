// Calculators of the club site, look A «Билет»: a couple of answers in, a ticket with the sum out.
// A page asks for one with an empty box: <div class="calc-box" data-calc="time|party|pass|away" hidden></div>.
// Without this file the boxes stay hidden and the price lists above them say everything.
//
// ONE PRICE TABLE for all four. The numbers repeat prices.html and the off-site block of index.html:
// when the club changes a price, change it there and here.
// REAL CALL: GET {API}/api/public/prices gives the same rows (kind: time, pass); fill P from it.
(function () {
  'use strict';
  var d = document;
  var P = {
    time: { 30: 800, 60: 1500, 90: 2200, 120: 3000, 180: 4400 },   // minutes on one system -> ₽
    hour: 1500,                                                    // an hour outside any pass
    personal: [[5, 6800], [10, 11800], [20, 20000]],               // personal pass: hours -> ₽
    group: [[8, 10400], [12, 15000], [16, 19700], [24, 27000]],    // group pass: hours over all systems -> ₽
    twoPlusTwo: 4800,                                              // «2+2»: two systems, two hours each
    stations: 8,
    away: [['Соло', 1, 22500, 20], ['Дуо', 2, 45000, 30], ['Максимум', 4, 90000, 40]],   // name, sets, ₽, promo code %
    awayMinutes: 180                                               // a visit lasts three hours
  };
  var TEL = 'tel:+79502944441';
  var LEN = { 30: '30 минут', 60: '1 час', 90: '1,5 часа', 120: '2 часа', 180: '3 часа' };

  var rub = function (v) { return String(Math.round(v)).replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0') + '\u00a0₽'; };
  var pl = function (n, one, few, many) {
    var a = n % 10, b = n % 100;
    return a === 1 && b !== 11 ? one : a >= 2 && a <= 4 && (b < 12 || b > 14) ? few : many;
  };
  var hours = function (h) {
    if (h === 0.5) return 'полчаса';
    return h % 1 ? String(h).replace('.', ',') + '\u00a0часа' : h + '\u00a0' + pl(h, 'час', 'часа', 'часов');
  };
  var list = function (a) { return a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' и ' + a[a.length - 1]; };

  // ---- what each calculator asks and how it counts. calc(state) returns the lines of the ticket.
  var KINDS = {
    // players and time by the price list; a pass is named only when it covers exactly these hours
    time: {
      title: 'Посчитать на компанию',
      fields: [
        { key: 'n', type: 'step', label: 'Сколько человек играет', min: 1, max: P.stations, value: 2, less: 'Меньше игроков', more: 'Больше игроков' },
        { key: 'min', type: 'chips', label: 'Сколько времени', value: 60, options: [30, 60, 90, 120].map(function (m) { return [m, LEN[m]]; }) }
      ],
      go: 'Забронировать',
      calc: function (s) {
        var total = P.time[s.min] * s.n, h = s.n * s.min / 60, tip = '';
        var pass = P.group.filter(function (g) { return g[0] === h; })[0];
        if (s.n === 2 && s.min === 120) tip = 'С абонементом «2+2» выйдет ' + rub(P.twoPlusTwo) + '.';
        else if (pass && pass[1] < total) tip = 'С групповым абонементом на ' + hours(h) + ' выйдет ' + rub(pass[1]) + '.';
        return {
          what: s.n + ' ' + pl(s.n, 'игрок', 'игрока', 'игроков') + ', ' + LEN[s.min],
          sub: s.n > 1 ? 'по ' + rub(P.time[s.min]) + ' с человека' : '',
          tip: tip, sum: total, href: 'book.html?players=' + s.n + '&min=' + s.min
        };
      }
    },

    // a party: guests take turns on up to eight systems; the cheapest of the price list and one group pass
    party: {
      title: 'Посчитать праздник',
      hint: 'Гостей может быть больше восьми: тогда играют по очереди.',
      fields: [
        { key: 'guests', type: 'step', label: 'Сколько гостей', min: 2, max: 30, value: 10, less: 'Меньше гостей', more: 'Больше гостей' },
        { key: 'min', type: 'chips', label: 'Сколько играем', value: 120, options: [60, 90, 120, 180].map(function (m) { return [m, LEN[m]]; }) }
      ],
      go: 'Забронировать',
      calc: function (s) {
        var sys = Math.min(s.guests, P.stations), need = sys * s.min / 60, byTime = sys * P.time[s.min];
        var best = { price: byTime, hours: 0, name: '' };
        P.group.forEach(function (g) { if (g[0] >= need && g[1] < best.price) best = { price: g[1], hours: g[0], name: 'групповой абонемент на ' + hours(g[0]) }; });
        if (sys === 2 && s.min === 120 && P.twoPlusTwo < best.price) best = { price: P.twoPlusTwo, hours: need, name: 'абонемент «2+2»' };
        var tip = '';
        if (best.name) {
          tip = 'Выгоднее ' + best.name + ': по времени вышло бы ' + rub(byTime) + '.';
          if (best.hours > need) tip += ' Останется ' + hours(best.hours - need) + ' на следующий раз.';
        }
        return {
          what: sys + ' ' + pl(sys, 'система', 'системы', 'систем') + ' на ' + LEN[s.min],
          sub: s.guests > sys ? s.guests + ' ' + pl(s.guests, 'гость играет', 'гостя играют', 'гостей играют') + ' по очереди' : 'каждый гость в своём шлеме',
          tip: tip, sum: best.price, href: 'book.html?players=' + sys + '&min=' + s.min
        };
      }
    },

    // a personal pass: the cheapest way to get at least this many hours out of passes and single hours
    pass: {
      title: 'Подобрать абонемент',
      hint: 'Личный абонемент: часы на одного игрока, тратить можно за несколько визитов.',
      fields: [
        { key: 'h', type: 'step', label: 'Сколько часов хотите наиграть', min: 2, max: 40, value: 10, less: 'Меньше часов', more: 'Больше часов' }
      ],
      go: 'Позвонить',
      calc: function (s) {
        var best = null, a, b, c, got, rest, price;
        for (a = 0; a <= 2; a++) for (b = 0; b <= 1; b++) for (c = 0; c <= 1; c++) {
          got = 20 * a + 10 * b + 5 * c;
          rest = Math.max(0, s.h - got);
          price = a * P.personal[2][1] + b * P.personal[1][1] + c * P.personal[0][1] + rest * P.hour;
          if (!best || price < best.price || (price === best.price && got > best.got)) best = { price: price, got: got, rest: rest, a: a, b: b, c: c };
        }
        var names = [];
        if (best.a) names.push('20');
        if (best.b) names.push('10');
        if (best.c) names.push('5');
        var total = best.got + best.rest, saved = s.h * P.hour - best.price, tip = '';
        if (!names.length) tip = 'На столько часов абонемент не нужен: он выгоден с ' + P.personal[0][0] + ' часов.';
        else {
          tip = 'На ' + rub(saved) + ' дешевле, чем по часу.';
          if (total > s.h) tip += ' Останется ' + hours(total - s.h) + ' про запас.';
        }
        return {
          what: !names.length ? 'Без абонемента' : best.a === 2 ? 'Два абонемента на 20\u00a0часов'
            : (names.length > 1 ? 'Абонементы на ' : 'Абонемент на ') + list(names) + '\u00a0часов',
          sub: (best.rest && names.length ? 'плюс ' + hours(best.rest) + ' по обычной цене, ' : '') + 'час выходит в ' + rub(best.price / total),
          tip: tip, sum: best.price, href: TEL
        };
      }
    },

    // off-site: the smallest set that lets every guest have a turn within the three hours
    away: {
      title: 'Подобрать выезд',
      hint: 'Установки работают 3 часа. Считаем без пауз на смену игрока.',
      fields: [
        { key: 'guests', type: 'step', label: 'Сколько гостей', min: 5, max: 100, step: 5, value: 20, less: 'Меньше гостей', more: 'Больше гостей' },
        { key: 'min', type: 'chips', label: 'По сколько минут играет каждый', value: 10, options: [5, 10, 15, 20].map(function (m) { return [m, m + ' минут']; }) }
      ],
      go: 'Заказать',
      calc: function (s) {
        var fit = P.away.filter(function (p) { return p[1] * P.awayMinutes >= s.guests * s.min; })[0];
        var p = fit || P.away[P.away.length - 1], turns = Math.floor(p[1] * P.awayMinutes / s.min);
        return {
          what: p[0] + ': ' + p[1] + ' ' + pl(p[1], 'установка', 'установки', 'установок'),
          sub: 'за 3 часа успеют ' + turns + ' ' + pl(turns, 'человек', 'человека', 'человек') + ' по ' + s.min + ' минут',
          tip: fit ? 'К выезду дадим промокод: скидка ' + p[3] + '% на игры в клубе.'
                   : 'На ' + s.guests + ' гостей этого мало. Уменьшите время на игрока или позвоните, подберём вместе.',
          sum: p[2], href: TEL
        };
      }
    }
  };

  // ---- one builder for all of them
  var uid = 0;
  var build = function (box) {
    var kind = KINDS[box.dataset.calc];
    if (!kind) return;
    var id = 'calc' + (++uid), state = {}, html = '<div class="calc-form"><h3>' + kind.title + '</h3>';
    if (kind.hint) html += '<p class="calc-hint">' + kind.hint + '</p>';
    kind.fields.forEach(function (f, i) {
      state[f.key] = f.value;
      var lid = id + '-l' + i;
      if (f.type === 'step') {
        html += '<div class="calc-row"><span class="calc-l" id="' + lid + '">' + f.label + '</span>' +
          '<div class="stepper" data-key="' + f.key + '"><button type="button" data-step="-1" aria-label="' + f.less + '">−</button>' +
          '<output aria-labelledby="' + lid + '">' + f.value + '</output>' +
          '<button type="button" data-step="1" aria-label="' + f.more + '">+</button></div></div>';
      } else {
        html += '<fieldset class="calc-row"><legend class="calc-l">' + f.label + '</legend><div class="chips wide">' +
          f.options.map(function (o) {
            return '<label class="chip"><input type="radio" name="' + id + '-' + f.key + '" data-key="' + f.key + '" value="' + o[0] + '"' +
              (o[0] === f.value ? ' checked' : '') + '><span class="chip-in"><b>' + o[1] + '</b></span></label>';
          }).join('') + '</div></fieldset>';
      }
    });
    html += '</div><div class="ticket calc-ticket" aria-live="polite"><span><span class="t-name" data-o="what"></span>' +
      '<span class="t-sub" data-o="sub"></span><span class="t-sub calc-tip" data-o="tip"></span></span>' +
      '<span class="stub"><span class="t-price" data-o="sum"></span><a class="btn btn-red btn-small" data-o="go">' + kind.go + '</a></span></div>';
    box.innerHTML = html;

    var o = {};
    [].forEach.call(box.querySelectorAll('[data-o]'), function (el) { o[el.dataset.o] = el; });
    var ticket = box.querySelector('.calc-ticket');
    var draw = function (first) {
      var r = kind.calc(state);
      o.what.textContent = r.what;
      o.sub.textContent = r.sub; o.sub.hidden = !r.sub;
      o.tip.textContent = r.tip; o.tip.hidden = !r.tip;
      o.sum.textContent = rub(r.sum);
      o.go.href = r.href;
      kind.fields.forEach(function (f) {
        if (f.type !== 'step') return;
        var st = box.querySelector('.stepper[data-key="' + f.key + '"]'), b = st.querySelectorAll('button');
        st.querySelector('output').textContent = state[f.key];
        b[0].disabled = state[f.key] <= f.min;
        b[1].disabled = state[f.key] >= f.max;
      });
      if (!first) { ticket.classList.remove('print'); void ticket.offsetWidth; ticket.classList.add('print'); }
    };
    var bump = function (f, dir) {
      var v = Math.max(f.min, Math.min(f.max, state[f.key] + dir * (f.step || 1)));
      if (v === state[f.key]) return false;
      state[f.key] = v; draw();
      return true;
    };
    kind.fields.forEach(function (f) {
      if (f.type !== 'step') return;
      [].forEach.call(box.querySelectorAll('.stepper[data-key="' + f.key + '"] button'), function (b) {
        // a click steps once; holding the button keeps stepping
        var wait = 0, run = 0, held = false, dir = +b.dataset.step;
        var stop = function () { clearTimeout(wait); clearInterval(run); };
        var drop = function () { stop(); held = false; };
        b.addEventListener('click', function () { if (held) { held = false; return; } bump(f, dir); });
        b.addEventListener('pointerdown', function () {
          held = false; stop();
          wait = setTimeout(function () { held = true; run = setInterval(function () { if (!bump(f, dir)) stop(); }, 90); }, 420);
        });
        b.addEventListener('pointerup', stop);
        ['pointerleave', 'pointercancel', 'blur'].forEach(function (ev) { b.addEventListener(ev, drop); });
      });
    });
    box.addEventListener('change', function (e) {
      var k = e.target.dataset && e.target.dataset.key;
      if (!k) return;
      state[k] = +e.target.value; draw();
    });
    box.hidden = false;
    draw(true);
  };
  [].forEach.call(d.querySelectorAll('[data-calc]'), build);
})();
