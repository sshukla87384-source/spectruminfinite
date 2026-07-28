'use strict';
/* Public site behaviour. No dependencies, no CDN, so nothing external can
   fail and leave the page blank. Everything degrades to visible content. */
(function () {
  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---- mobile nav ---- */
  var burger = document.querySelector('.burger');
  var list = document.getElementById('navlist');
  if (burger && list) {
    burger.addEventListener('click', function () {
      var open = list.classList.toggle('open');
      burger.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
  }

  /* ---- conveyor belt: duplicate once so the loop is seamless ---- */
  var belt = document.getElementById('belt');
  if (belt && !reduced) belt.innerHTML += belt.innerHTML;

  /* ---- diagnostic accordion (CSS handles the animation) ---- */
  var rows = Array.prototype.slice.call(document.querySelectorAll('.d-row'));
  rows.forEach(function (row) {
    var head = row.querySelector('.d-head');
    if (!head) return;
    head.addEventListener('click', function () {
      var wasOpen = row.classList.contains('open');
      rows.forEach(function (r) {
        r.classList.remove('open');
        var h = r.querySelector('.d-head');
        if (h) h.setAttribute('aria-expanded', 'false');
      });
      if (!wasOpen) {
        row.classList.add('open');
        head.setAttribute('aria-expanded', 'true');
      }
    });
  });

  /* ---- stat counters ---- */
  function countUp(el) {
    var target = parseInt(el.getAttribute('data-count'), 10);
    var suffix = el.getAttribute('data-suffix') || '';
    if (!isFinite(target)) return;
    if (reduced) { el.textContent = target + suffix; return; }
    var start = null;
    var dur = 1200;
    function frame(ts) {
      if (start === null) start = ts;
      var p = Math.min((ts - start) / dur, 1);
      var eased = 1 - Math.pow(1 - p, 3);
      el.textContent = Math.floor(target * eased) + suffix;
      if (p < 1) requestAnimationFrame(frame);
      else el.textContent = target + suffix;
    }
    requestAnimationFrame(frame);
  }

  /* ---- scroll reveals ---- */
  var watch = document.querySelectorAll('.rv');
  var counters = document.querySelectorAll('[data-count]');
  if (reduced || !('IntersectionObserver' in window)) {
    Array.prototype.forEach.call(watch, function (el) { el.classList.add('on'); });
    Array.prototype.forEach.call(counters, function (el) {
      el.textContent = el.getAttribute('data-count') + (el.getAttribute('data-suffix') || '');
    });
    return;
  }

  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      if (!e.isIntersecting) return;
      e.target.classList.add('on');
      io.unobserve(e.target);
    });
  }, { threshold: 0.15 });
  Array.prototype.forEach.call(watch, function (el) { io.observe(el); });

  var cio = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      if (!e.isIntersecting) return;
      countUp(e.target);
      cio.unobserve(e.target);
    });
  }, { threshold: 0.5 });
  Array.prototype.forEach.call(counters, function (el) { cio.observe(el); });
})();
