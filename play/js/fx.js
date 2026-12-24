// Motion for the club site, look A «Билет»: scroll reveals, counting prices, confetti, card tilt.
// No libraries. The pages work without this file: the stylesheet holds the looks, this adds classes
// and a few CSS variables. Loaded with defer, after site.js.
(function () {
  'use strict';
  var d = document, root = d.documentElement;
  window.__motion = 1;
  var $ = function (s, el) { return Array.prototype.slice.call((el || d).querySelectorAll(s)); };

  // ---- the calculator in the price block: players and time in, a ticket with the sum out.
  // Prices are the rows of the price list; a pass is named only when it covers exactly these hours.
  (function () {
    var box = d.getElementById('calc');
    if (!box) return;
    var PRICE = { 30: 800, 60: 1500, 90: 2200, 120: 3000 };
    var NAME = { 30: '30 минут', 60: '1 час', 90: '1,5 часа', 120: '2 часа' };
    var PASS = { 8: 10400, 12: 15000, 16: 19700 };   // group passes: hours on all systems together -> price
    var id = function (x) { return d.getElementById(x); };
    var out = id('calc-n'), what = id('calc-what'), each = id('calc-each'), tip = id('calc-tip'), sum = id('calc-sum'), go = id('calc-go');
    var ticket = box.querySelector('.calc-ticket'), btns = $('.stepper button', box), n = 2;
    var rub = function (v) { return String(v).replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0') + '\u00a0₽'; };
    var word = function (k) { return k === 1 ? 'игрок' : k < 5 ? 'игрока' : 'игроков'; };
    var draw = function (first) {
      var min = +box.querySelector('input[name="calc-min"]:checked').value, total = PRICE[min] * n, hours = n * min / 60, t = '';
      out.textContent = n;
      what.textContent = n + ' ' + word(n) + ', ' + NAME[min];
      each.textContent = 'по ' + rub(PRICE[min]) + ' с человека';
      each.hidden = n === 1;
      if (n === 2 && min === 120) t = 'С абонементом «2+2» выйдет ' + rub(4800) + '.';
      else if (PASS[hours] && PASS[hours] < total) t = 'С групповым абонементом на ' + hours + ' часов выйдет ' + rub(PASS[hours]) + '.';
      tip.textContent = t;
      tip.hidden = !t;
      sum.textContent = rub(total);
      go.href = 'book.html?players=' + n + '&min=' + min;
      btns[0].disabled = n <= 1;
      btns[1].disabled = n >= 8;
      if (!first) { ticket.classList.remove('print'); void ticket.offsetWidth; ticket.classList.add('print'); }
    };
    btns.forEach(function (b) { b.addEventListener('click', function () { n = Math.max(1, Math.min(8, n + (+b.dataset.step))); draw(); }); });
    box.addEventListener('change', function () { draw(); });
    box.hidden = false;
    draw(true);
  })();

  // ---- the mascot: it hops when poked; the eyes follow the pointer and blink
  var mascots = $('.mascot');
  mascots.forEach(function (m) {
    m.addEventListener('click', function () { m.classList.remove('hop'); void m.offsetWidth; m.classList.add('hop'); });
  });

  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  if (mascots.length) {
    var look = function (x, y) {
      mascots.forEach(function (m) {
        var r = m.getBoundingClientRect();
        if (r.bottom < -100 || r.top > innerHeight + 100) return;
        var dx = x - (r.left + r.width / 2), dy = y - (r.top + r.height * .6), k = Math.sqrt(dx * dx + dy * dy) || 1, f = Math.min(1, k / 160);
        m.style.setProperty('--ex', (dx / k * 5.5 * f).toFixed(1) + 'px');
        m.style.setProperty('--ey', (dy / k * 4.5 * f).toFixed(1) + 'px');
      });
    };
    var mr = 0, mx = 0, my = 0, touch = !matchMedia('(hover: hover) and (pointer: fine)').matches;
    if (!touch) d.addEventListener('pointermove', function (e) {
      mx = e.clientX; my = e.clientY;
      if (!mr) mr = requestAnimationFrame(function () { mr = 0; look(mx, my); });
    }, { passive: true });
    setInterval(function () {
      if (d.hidden) return;
      mascots.forEach(function (m) { m.classList.add('blink'); });
      setTimeout(function () { mascots.forEach(function (m) { m.classList.remove('blink'); }); }, 140);
      // on a phone nothing points, so now and then the eyes look somewhere else
      if (touch) look(Math.random() * innerWidth, Math.random() * innerHeight);
    }, 3700);
  }

  // children of these lists appear one after another
  $('.tickets, .games, .gallery, .faq, .contact-list, .ranks').forEach(function (list) {
    Array.prototype.forEach.call(list.children, function (li, i) { li.style.setProperty('--i', i); });
  });

  // ---- prices count up once ("1 500 ₽")
  function count(el) {
    if (el.dataset.c || el.children.length) return;
    var m = /^(\d[\d\u00a0 ]*?)(\u00a0?₽)$/.exec(el.textContent.trim());
    if (!m) return;
    el.dataset.c = 1;
    var to = parseInt(m[1].replace(/\D/g, ''), 10), t0 = 0, dur = 1100;
    el.style.minWidth = el.getBoundingClientRect().width + 'px';
    var fmt = function (v) { return String(v).replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0') + m[2]; };
    var step = function (t) {
      if (!t0) t0 = t;
      var k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 4);
      el.textContent = fmt(Math.round(to * e / 50) * 50 || (k < 1 ? 0 : to));
      if (k < 1) requestAnimationFrame(step); else el.textContent = fmt(to);
    };
    requestAnimationFrame(step);
  }

  // ---- confetti: two poppers from the lower corners of a block, once
  function confetti(host) {
    if (host.dataset.pop) return;
    host.dataset.pop = 1;
    var c = d.createElement('canvas'), r = host.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1);
    c.className = 'confetti'; c.setAttribute('aria-hidden', 'true');
    c.width = r.width * dpr; c.height = r.height * dpr;
    host.appendChild(c);
    var x = c.getContext('2d'), colors = ['#b8321c', '#1b1a17', '#ffffff', '#ffd23c', '#1f8f4e'], P = [], i;
    x.scale(dpr, dpr);
    for (i = 0; i < 140; i++) {
      var left = i % 2 === 0, a = (left ? -1.15 : -1.99) + (Math.random() - .5) * .9, v = 7 + Math.random() * 10;
      P.push({ x: left ? 0 : r.width, y: r.height, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 1.25, w: 7 + Math.random() * 9, h: 4 + Math.random() * 6,
        r: Math.random() * 6, vr: (Math.random() - .5) * .5, c: colors[i % colors.length] });
    }
    var t0 = 0, life = 2600;
    var tick = function (t) {
      if (!t0) t0 = t;
      var k = (t - t0) / life;
      x.clearRect(0, 0, r.width, r.height);
      P.forEach(function (p) {
        p.vy += .3; p.vx *= .99; p.x += p.vx; p.y += p.vy; p.r += p.vr;
        x.save(); x.translate(p.x, p.y); x.rotate(p.r); x.globalAlpha = Math.max(0, 1 - k * k);
        x.fillStyle = p.c; x.fillRect(-p.w / 2, -p.h / 2, p.w, p.h * Math.abs(Math.cos(p.r * 2)) + 1); x.restore();
      });
      if (k < 1) requestAnimationFrame(tick); else c.remove();
    };
    requestAnimationFrame(tick);
  }

  // ---- reveals: the stylesheet hides these under html.js, .in shows them
  var WATCH = '.sec-head, .note, .sec .more, .panel, .calc-box, .outro, .split > .prose, .find > .prose, .price-sec > h2, .define, .g-facts > div, .aside > *, .step, .g-cols .prose > h2, .g-cols .prose > p, .tickets, .games, .gallery, .split, .faq, .contact-list, .map';
  var items = $(WATCH);
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (entries) {
      var n = 0;
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        var el = e.target;
        io.unobserve(el);
        if (el.classList.contains('in')) return;
        el.style.setProperty('--d', Math.min(n++, 6) * 80 + 'ms');
        el.classList.add('in');
        setTimeout(function () { el.classList.add('fin'); el.style.removeProperty('--d'); }, 1500 + el.children.length * 110);
        if (el.matches('.tickets')) setTimeout(function () { $('.t-price', el).forEach(count); }, 250);
        if (el.hasAttribute('data-confetti')) setTimeout(function () { confetti(el); }, 500);
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.1 });
    items.forEach(function (el) { io.observe(el); });
    var loops = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { e.target.classList.toggle('is-off', !e.isIntersecting); });
    });
    $('.hero, .tape, .panel-yellow, .outro').forEach(function (el) { loops.observe(el); });
  } else {
    items.forEach(function (el) { el.classList.add('in', 'fin'); });
  }
  setTimeout(function () { $('.hero .facts b').forEach(count); }, 800);

  // ---- header shadow, reading line, phone bar that comes up after the first screen
  var top = d.querySelector('.top'), bar = d.querySelector('.phone-bar'), hero = d.querySelector('.hero');
  var cssScroll = window.CSS && CSS.supports && CSS.supports('animation-timeline: scroll()');
  var ticking = false;
  var onScroll = function () {
    ticking = false;
    var y = window.scrollY;
    if (top) {
      top.classList.toggle('is-scrolled', y > 10);
      if (!cssScroll) top.style.setProperty('--p', Math.min(1, y / Math.max(1, root.scrollHeight - innerHeight)));
    }
    if (bar) bar.classList.toggle('is-up', !hero || y > 380);
  };
  var queue = function () { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } };
  addEventListener('scroll', queue, { passive: true });
  queue();

  // ---- the picture of the clicked game flies into its page (browsers with view transitions)
  d.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('.game a[href$="game.html"]');
    var pic = a && a.closest('.game').querySelector('img');
    if (pic) pic.style.viewTransitionName = 'game';
  });

  // ---- booking form: the total and the player count answer a change, the done card gets confetti
  var total = d.getElementById('total'), done = d.getElementById('done'), players = d.getElementById('players');
  var bump = function (el) { el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); };
  if (total && window.MutationObserver) {
    var last = total.textContent;
    new MutationObserver(function () { if (total.textContent !== last) { last = total.textContent; bump(total); } }).observe(total, { childList: true, characterData: true, subtree: true });
    total.style.transformOrigin = '0 50%';
    total.style.display = 'block';
  }
  if (players) $('.stepper button').forEach(function (b) { b.addEventListener('click', function () { bump(players); }); });
  if (done && window.MutationObserver) {
    new MutationObserver(function () { if (!done.hidden) { delete done.dataset.pop; setTimeout(function () { confetti(done); }, 250); } }).observe(done, { attributes: true, attributeFilter: ['hidden'] });
  }

  // ---- with a mouse the game cards lean after the pointer
  if (!matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  var cur = null, raf = 0, px = 0, py = 0;
  var apply = function () {
    raf = 0;
    if (!cur) return;
    var r = cur.getBoundingClientRect();
    cur.style.setProperty('--ry', (((px - r.left) / r.width - .5) * 12).toFixed(2) + 'deg');
    cur.style.setProperty('--rx', ((.5 - (py - r.top) / r.height) * 10).toFixed(2) + 'deg');
  };
  d.addEventListener('pointermove', function (e) {
    var el = e.target.closest ? e.target.closest('.games.fin > .game') : null;
    if (el !== cur) { if (cur) { cur.style.removeProperty('--rx'); cur.style.removeProperty('--ry'); } cur = el; }
    if (!cur) return;
    px = e.clientX; py = e.clientY;
    if (!raf) raf = requestAnimationFrame(apply);
  }, { passive: true });
})();
