// Menu button and the "open now" line. Shared by both looks; no libraries.
(function () {
  'use strict';

  // phone menu: a button with aria-expanded opens the list of links
  var btn = document.querySelector('[data-menu-button]');
  var menu = document.getElementById(btn ? btn.getAttribute('aria-controls') : '');
  if (btn && menu) {
    var close = function () { btn.setAttribute('aria-expanded', 'false'); menu.classList.remove('is-open'); };
    btn.addEventListener('click', function () {
      var open = btn.getAttribute('aria-expanded') !== 'true';
      btn.setAttribute('aria-expanded', String(open));
      menu.classList.toggle('is-open', open);
    });
    menu.addEventListener('click', function (e) { if (e.target.closest('a')) close(); });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && btn.getAttribute('aria-expanded') === 'true') { close(); btn.focus(); }
    });
  }

  // "Сейчас открыто до 22:00": club hours as published (Mon-Thu 11-22, Fri-Sun 11-23), Vladivostok time (UTC+10).
  // On the real site the hours come with the price list from the system (venue.hours).
  var HOURS = [[11, 22], [11, 22], [11, 22], [11, 22], [11, 23], [11, 23], [11, 23]]; // index 0 = Monday
  var spots = document.querySelectorAll('[data-open-now]');
  if (spots.length) {
    var now = new Date(Date.now() + 10 * 3600 * 1000); // read with getUTC* = Vladivostok wall clock
    var day = (now.getUTCDay() + 6) % 7;
    var h = now.getUTCHours() + now.getUTCMinutes() / 60;
    var today = HOURS[day];
    var text;
    if (h >= today[0] && h < today[1]) text = 'Сейчас открыто, до ' + today[1] + ':00';
    else if (h < today[0]) text = 'Сейчас закрыто, откроемся в ' + today[0] + ':00';
    else text = 'Сейчас закрыто, завтра откроемся в ' + HOURS[(day + 1) % 7][0] + ':00';
    var closed = text.indexOf('закрыто') > 0;
    spots.forEach(function (el) { el.textContent = text; el.hidden = false; el.classList.toggle('is-closed', closed); });
  }
})();
