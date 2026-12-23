// Old Wix links used ?lang=en on the Russian address: send them to the English twin.
(function () {
  if (!/(^|[?&])lang=en(&|$)/.test(location.search.slice(1))) return;
  var l = document.querySelector('link[rel="alternate"][hreflang="en"]');
  if (l) location.replace(l.href.indexOf('#') < 0 ? l.href.replace(/^https:\/\/vrlab\.dev/, '/vrlab-preview/dev') + location.hash : l.href.replace(/^https:\/\/vrlab\.dev/, '/vrlab-preview/dev'));
})();
