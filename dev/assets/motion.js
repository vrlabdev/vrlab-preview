// Motion for vrlab.dev: scroll reveals, counting numbers, tilt, header, page-to-page picture morph.
// No libraries. The page works without this file; style.css holds the looks, this only adds classes
// and a few CSS variables. Loaded with defer.
(function () {
  'use strict';
  var d = document, root = d.documentElement;
  window.__motion = 1;
  var still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
  var $ = function (s, el) { return Array.prototype.slice.call((el || d).querySelectorAll(s)); };

  // ---- the stack of screens in the hero: the front one leaves, the next comes forward.
  // The arrows work for everyone; the stack turns by itself only when motion is welcome.
  (function () {
    var reel = d.querySelector('[data-reel]');
    if (!reel) return;
    var slides = $('.reel-s', reel), n = slides.length, front = 0, timer = 0, held = false, seen = true;
    var num = reel.querySelector('.reel-n b');
    var place = function (skip) {
      slides.forEach(function (el, i) {
        var pos = (i - front + n) % n;
        if (el !== skip) el.dataset.pos = Math.min(pos, 3);
        el.querySelector('a').tabIndex = pos ? -1 : 0;
      });
      if (num) num.textContent = ('0' + (front + 1)).slice(-2);
    };
    var park = function (el, pos) { el.classList.add('jump'); el.dataset.pos = pos; void el.offsetWidth; el.classList.remove('jump'); };
    var go = function (dir) {
      if (dir > 0) {
        var out = slides[front];
        out.dataset.pos = 'out';
        front = (front + 1) % n;
        place(out);
        setTimeout(function () { if (out.dataset.pos === 'out') park(out, Math.min((slides.indexOf(out) - front + n) % n, 3)); }, 650);
      } else {
        front = (front - 1 + n) % n;
        park(slides[front], 'out');
        place();
      }
    };
    var wait = function () {
      clearTimeout(timer);
      reel.classList.remove('run');
      if (still || held || !seen || d.hidden) return;
      void reel.offsetWidth;
      reel.classList.add('run');
      timer = setTimeout(function () { go(1); wait(); }, 5000);
    };
    $('.reel-b', reel).forEach(function (b) { b.addEventListener('click', function () { go(+b.dataset.dir); wait(); }); });
    reel.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse') { held = true; wait(); } });
    reel.addEventListener('pointerleave', function () { held = false; wait(); });
    reel.addEventListener('focusin', function () { held = true; wait(); });
    reel.addEventListener('focusout', function () { held = false; wait(); });
    var x0 = null;
    reel.addEventListener('touchstart', function (e) { x0 = e.touches[0].clientX; }, { passive: true });
    reel.addEventListener('touchend', function (e) {
      if (x0 === null) return;
      var dx = e.changedTouches[0].clientX - x0; x0 = null;
      if (Math.abs(dx) > 40) { go(dx < 0 ? 1 : -1); wait(); }
    }, { passive: true });
    d.addEventListener('visibilitychange', wait);
    if ('IntersectionObserver' in window) new IntersectionObserver(function (en) { seen = en[0].isIntersecting; wait(); }).observe(reel);
    place();
    setTimeout(function () { reel.classList.add('set'); wait(); }, 1600);
  })();

  if (still) return;

  // ---- reveals: the stylesheet hides these under html.js, .in shows them
  var REVEAL = '.sec-head, main > section > h2, main > section > .sec-intro, .about-text > *, .recog > h2, .contacts-text, .legal, .more > h3, .sec-link, .st-all, .n-all, .g-more, .pf-nav, .case-links, .sub > h2, .next > h2, .case-plate, .w, .pf-card, .n-list > li, .tour-grid > li, .photo-grid > figure, .gallery > figure, .st-list > li, .more-list > li, .r-list > li, .contact-list > div, .case-meta > div, .g, .about-img, .recog-img, .svc-intro figure, .s-list > li, .p-sec, .contacts, .case-cta';
  var show = function (el, i) {
    if (el.classList.contains('in')) return;
    el.style.setProperty('--d', Math.min(i, 7) * 70 + 'ms');
    el.classList.add('in');
    setTimeout(function () { el.classList.add('done'); el.style.removeProperty('--d'); }, 1300 + i * 70);
  };
  var items = $(REVEAL);
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (entries) {
      var n = 0;
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        io.unobserve(e.target);
        show(e.target, n++);
        // a row that scrolls sideways shows all its cards at once, or a swipe would bring in blanks
        var row = e.target.parentNode;
        if (e.target.classList.contains('g') && row.scrollWidth > row.clientWidth + 4) $('.g', row).forEach(function (g, k) { io.unobserve(g); show(g, k); });
        $('.w-plate-n, .plate-n', e.target).forEach(count);
      });
    }, { rootMargin: '0px 0px -6% 0px', threshold: 0.08 });
    items.forEach(function (el) { io.observe(el); });
    // pause the endless loops while they are off screen
    var loops = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { e.target.classList.toggle('is-off', !e.isIntersecting); });
    });
    $('.hero, .marquee').forEach(function (el) { loops.observe(el); });
    // the hero numbers start counting when their row has faded in
    var facts = d.querySelector('.facts');
    if (facts) setTimeout(function () { $('.f-n', facts).forEach(count); }, 900);
  } else {
    items.forEach(function (el) { el.classList.add('in', 'done'); });
  }

  // ---- numbers count up once ("1000+", "1,000+", "2016", "30+")
  function count(el) {
    if (el.dataset.c) return;
    el.dataset.c = 1;
    var m = /^(\D*)(\d[\d,\s]*)(\D*)$/.exec(el.textContent.trim());
    if (!m) return;
    var raw = m[2], to = parseInt(raw.replace(/\D/g, ''), 10), comma = raw.indexOf(',') > 0;
    var year = !m[3] && to > 1900 && to < 2100, from = year ? to - 30 : 0, t0 = 0, dur = 1400;
    el.style.display = 'inline-block';
    el.style.minWidth = el.getBoundingClientRect().width + 'px';
    var fmt = function (v) { return m[1] + (comma ? v.toLocaleString('en-US') : String(v)) + m[3]; };
    var step = function (t) {
      if (!t0) t0 = t;
      var k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 4);
      el.textContent = fmt(Math.round(from + (to - from) * e));
      if (k < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  // ---- header hides on the way down, returns on the way up; progress bar where CSS cannot do it
  var head = d.querySelector('.site-head'), bar = d.querySelector('.progress');
  var cssScroll = window.CSS && CSS.supports && CSS.supports('animation-timeline: view()');
  var bands = cssScroll ? [] : $('.band span');
  var lastY = 0, ticking = false;
  var onScroll = function () {
    ticking = false;
    var y = window.scrollY;
    if (head) {
      head.classList.toggle('is-scrolled', y > 20);
      head.classList.toggle('is-hidden', y > 500 && y > lastY + 4);
      if (y < lastY - 4 || y <= 500) head.classList.remove('is-hidden');
    }
    lastY = y;
    if (!cssScroll) {
      if (bar) bar.style.setProperty('--p', Math.min(1, y / Math.max(1, root.scrollHeight - innerHeight)));
      bands.forEach(function (b) {
        var r = b.parentNode.getBoundingClientRect();
        var k = Math.min(1, Math.max(0, 1 - (r.top + r.height) / (innerHeight + r.height)));
        b.style.setProperty('--bx', (8 - 46 * k) + '%');
      });
    }
  };
  var queue = function () { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } };
  addEventListener('scroll', queue, { passive: true });
  queue();   // not called straight away: reading the scroll position here would force the first layout early

  // ---- the picture of the clicked project flies into its page (browsers with view transitions)
  d.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href*="/ourwork/"]');
    var card = a && a.closest('.w, .pf-card, .n-list li, .reel-s');
    var pic = card && card.querySelector('img');
    if (!pic) return;
    var cover = d.querySelector('.case-cover img');
    if (cover) cover.style.viewTransitionName = 'none';
    pic.style.viewTransitionName = 'case';
  });

  if (!fine) return;

  // ---- a project tile opens from anywhere on it, and a badge follows the cursor over pictures
  d.addEventListener('click', function (e) {
    var w = e.target.closest && e.target.closest('.w');
    if (!w || e.target.closest('a')) return;
    var a = w.querySelector('.w-link a');
    if (a) a.click();
  });
  var badge = d.createElement('div');
  badge.className = 'cur';
  badge.setAttribute('aria-hidden', 'true');
  badge.innerHTML = '<span>' + (root.lang === 'ru' ? 'Смотреть' : 'View') + '</span>';
  d.body.appendChild(badge);
  var HOT = '.w-media, .pf-card img, .n-list img, .tour-grid img, .reel-s[data-pos="0"] img';
  addEventListener('scroll', function () { badge.classList.remove('on'); }, { passive: true });

  // ---- the light in the hero follows the pointer
  var hero = d.querySelector('.hero'), glow = d.querySelector('.hero-glow'), gr = 0, gx = 0, gy = 0;
  if (hero && glow) hero.addEventListener('pointermove', function (e) {
    gx = e.clientX; gy = e.clientY;
    if (gr) return;
    gr = requestAnimationFrame(function () {
      gr = 0;
      var r = hero.getBoundingClientRect();
      glow.style.setProperty('--mx', (gx - r.left).toFixed(0) + 'px');
      glow.style.setProperty('--my', (gy - r.top).toFixed(0) + 'px');
    });
  }, { passive: true });

  // ---- pointer: tilt with a light spot, buttons that lean towards the cursor
  var TILT = '.reel, .w, .pf-card a, .n-list a, .st-list li, .tour-grid a, .s-list li';
  var cur = null, raf = 0, px = 0, py = 0;
  var apply = function () {
    raf = 0;
    if (!cur) return;
    var r = cur.getBoundingClientRect();
    var x = (px - r.left) / r.width, y = (py - r.top) / r.height;
    var max = cur.matches('.reel') ? 9 : cur.matches('.s-list li') ? 0 : Math.min(6, 2200 / r.width);
    cur.style.setProperty('--ry', ((x - .5) * 2 * max).toFixed(2) + 'deg');
    cur.style.setProperty('--rx', ((.5 - y) * 2 * max).toFixed(2) + 'deg');
    cur.style.setProperty('--gx', (x * 100).toFixed(1) + '%');
    cur.style.setProperty('--gy', (y * 100).toFixed(1) + '%');
    cur.style.setProperty('--g', 1);
  };
  var reset = function (el) { ['--rx', '--ry', '--g'].forEach(function (v) { el.style.removeProperty(v); }); };
  d.addEventListener('pointermove', function (e) {
    var el = e.target.closest ? e.target.closest(TILT) : null;
    if (el !== cur) { if (cur) reset(cur); cur = el; }
    var hot = e.target.closest ? e.target.closest(HOT) : null;
    badge.classList.toggle('on', !!hot);
    if (hot) badge.style.transform = 'translate3d(' + e.clientX + 'px,' + e.clientY + 'px,0)';
    var b = e.target.closest ? e.target.closest('.btn') : null;
    if (b) {
      var r = b.getBoundingClientRect();
      b.style.setProperty('--bx', ((e.clientX - r.left - r.width / 2) * .18).toFixed(1) + 'px');
      b.style.setProperty('--by', ((e.clientY - r.top - r.height / 2) * .3).toFixed(1) + 'px');
      if (!b.dataset.m) { b.dataset.m = 1; b.addEventListener('pointerleave', function () { b.style.removeProperty('--bx'); b.style.removeProperty('--by'); }); }
    }
    if (!cur) return;
    px = e.clientX; py = e.clientY;
    if (!raf) raf = requestAnimationFrame(apply);
  }, { passive: true });
  d.addEventListener('pointerleave', function () { if (cur) { reset(cur); cur = null; } });
})();
