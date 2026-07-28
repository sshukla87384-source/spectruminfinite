/* ============================================================
   SPECTRUM HOME JS (GSAP EDITION)
   1) Scroll reveals (IntersectionObserver, reduced-motion aware)
   2) Before/after rig slider interaction
   3) Diagnostic accordion slide & dial sweeps (GSAP)
   4) Circular Assembly Floor sequential highlights & orbits (GSAP)
   5) Stats counters countUp (GSAP)
   ============================================================ */
(function(){
  var rm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  /* ---------- 0) GSAP safety net -------------------------------------------
     The diagnostic accordion below calls gsap.set()/gsap.to() unconditionally.
     If the GSAP CDN is unreachable (offline, corporate proxy, ad/script
     blocker) that threw a TypeError on load and aborted this entire script -
     which meant the scroll-reveal step never ran and every .rv element stayed
     at opacity:0, i.e. a visually blank page. This shim stands in for GSAP and
     applies each tween's end state immediately, so the page renders and the
     accordion still opens; only the animation is lost. */
  if (typeof gsap === 'undefined') {
    window.gsap = (function(){
      var PX = { maxHeight:1, minHeight:1, width:1, height:1, top:1, left:1, right:1, bottom:1 };
      var SKIP = { duration:1, ease:1, repeat:1, delay:1, onUpdate:1, onComplete:1, stagger:1, yoyo:1 };
      function apply(target, vars){
        vars = vars || {};
        var els;
        if (typeof target === 'string') els = document.querySelectorAll(target);
        else if (target && target.nodeType) els = [target];
        else if (target && typeof target.length === 'number') els = target;
        else els = null;
        if (!els) {                       /* plain-object tween (stat counters) */
          if (target) for (var p in vars) if (!SKIP[p]) target[p] = vars[p];
          if (typeof vars.onUpdate === 'function') vars.onUpdate();
          return api;
        }
        Array.prototype.forEach.call(els, function(el){
          for (var k in vars){
            if (SKIP[k] || k === 'rotation' || k === 'scale') continue;  /* decorative */
            var v = vars[k];
            if (k === 'strokeDashoffset') { el.style.strokeDashoffset = v; continue; }
            el.style[k] = (typeof v === 'number' && PX[k]) ? v + 'px' : v;
          }
          if (typeof vars.onUpdate === 'function') vars.onUpdate();
        });
        return api;
      }
      var api = { set: apply, to: apply, from: apply, fromTo: function(t,a,b){ return apply(t,b); },
                  pause: function(){ return api; }, play: function(){ return api; },
                  kill: function(){ return api; } };
      return api;
    })();
  }


  /* ---------- 1) Conveyor duplicate ---------- */
  var belt = document.getElementById('belt');
  if (belt) belt.innerHTML += belt.innerHTML;

  /* ---------- 2) Before/after comparison slider ---------- */
  var rig = document.getElementById('rig'), range = document.getElementById('rigRange');
  if (rig && range) {
    var set = function(v){ rig.style.setProperty('--cut', v + '%'); };
    set(range.value);
    range.addEventListener('input', function(){ set(range.value); });
  }

  /* ---------- 3) GSAP Background spins for registration marks ---------- */
  if (!rm && typeof gsap !== 'undefined') {
    gsap.to(".reg-mark svg", { rotation: 360, duration: 30, repeat: -1, ease: "none" });
  }

  /* ---------- 4) Diagnostic accordion driven by GSAP ---------- */
  var rows = Array.prototype.slice.call(document.querySelectorAll('.d-row'));
  rows.forEach(function(row){
    var head = row.querySelector('.d-head'), body = row.querySelector('.d-body');
    var ringActive = row.querySelector('.ring-active');
    var dialRing = row.querySelector('.dial-ring');
    
    // Set initial layout values
    gsap.set(body, { maxHeight: 0, overflow: "hidden" });
    if (ringActive) gsap.set(ringActive, { strokeDashoffset: 100 });
    if (dialRing) gsap.set(dialRing, { rotation: -90 });

    head.addEventListener('click', function(){
      var isOpen = row.classList.contains('open');
      
      // Close other rows
      rows.forEach(function(r){
        r.classList.remove('open');
        r.querySelector('.d-head').setAttribute('aria-expanded','false');
        gsap.to(r.querySelector('.d-body'), { maxHeight: 0, duration: 0.4, ease: "power2.out" });
        
        var otherRing = r.querySelector('.ring-active');
        var otherDial = r.querySelector('.dial-ring');
        if (otherRing) gsap.to(otherRing, { strokeDashoffset: 100, duration: 0.4 });
        if (otherDial) gsap.to(otherDial, { rotation: -90, duration: 0.4 });
      });

      if (!isOpen) {
        row.classList.add('open');
        head.setAttribute('aria-expanded','true');
        
        // Dynamic slide down
        gsap.to(body, { maxHeight: body.scrollHeight + 120, duration: 0.5, ease: "power2.out" });
        
        // Active Circular Gauge Sweep
        if (ringActive) gsap.to(ringActive, { strokeDashoffset: 25, duration: 0.6, ease: "power2.out" });
        if (dialRing) gsap.to(dialRing, { rotation: 270, duration: 0.6, ease: "power2.out" });
      }
    });
  });

  /* ---------- 5) GSAP Circular Assembly Floor logic ---------- */
  var stations = Array.prototype.slice.call(document.querySelectorAll('.station-node'));
  var launchCard = document.querySelector('.launch-card');
  var laserWrapper = document.getElementById('laserWrapper');
  var assemblyTimer = null;
  var laserTween = null;
  
  // Continuous smooth rotation for the laser sweep wrapper
  if (!rm && laserWrapper && typeof gsap !== 'undefined') {
    laserTween = gsap.to(laserWrapper, { rotation: 360, duration: 10.8, repeat: -1, ease: "none" });
  }

  function activateStation(index) {
    stations.forEach(function(st, idx) {
      if (idx === index) {
        st.setAttribute('data-active', 'true');
        if (!rm && typeof gsap !== 'undefined') {
          gsap.to(st, { scale: 1.08, zIndex: 12, duration: 0.3, ease: "power2.out" });
        }
      } else {
        st.removeAttribute('data-active');
        if (!rm && typeof gsap !== 'undefined') {
          gsap.to(st, { scale: 1, zIndex: 3, duration: 0.3, ease: "power2.out" });
        }
      }
    });
    
    if (index === stations.length) {
      if (launchCard) {
        launchCard.setAttribute('data-shipped', 'true');
        if (!rm && typeof gsap !== 'undefined') {
          gsap.to(launchCard, { scale: 1.08, duration: 0.3, ease: "power2.out" });
        }
      }
    } else {
      if (launchCard) {
        launchCard.removeAttribute('data-shipped');
        if (!rm && typeof gsap !== 'undefined') {
          gsap.to(launchCard, { scale: 1, duration: 0.3, ease: "power2.out" });
        }
      }
    }
  }

  function startAssemblySequence() {
    if (rm) {
      stations.forEach(function(st) { st.setAttribute('data-active', 'true'); });
      if (launchCard) launchCard.setAttribute('data-shipped', 'true');
      return;
    }
    
    var step = 0;
    activateStation(-1);
    
    function nextStep() {
      if (step <= stations.length) {
        activateStation(step);
        step++;
        assemblyTimer = setTimeout(nextStep, 1800);
      } else {
        assemblyTimer = setTimeout(startAssemblySequence, 6000);
      }
    }
    
    nextStep();
  }

  stations.forEach(function(st, idx) {
    st.addEventListener('mouseenter', function() {
      if (assemblyTimer) clearTimeout(assemblyTimer);
      if (laserTween) laserTween.pause();
      activateStation(idx);
    });
    st.addEventListener('mouseleave', function() {
      if (laserTween && !rm) laserTween.play();
      assemblyTimer = setTimeout(startAssemblySequence, 2000);
    });
    st.addEventListener('click', function() {
      var diagSection = document.getElementById('diag');
      if (diagSection) {
        diagSection.scrollIntoView({ behavior: 'smooth' });
        setTimeout(function() {
          var targetRow = rows[idx];
          if (targetRow) {
            var head = targetRow.querySelector('.d-head');
            var isOpen = targetRow.classList.contains('open');
            if (!isOpen) {
              head.click();
            }
          }
        }, 600);
      }
    });
  });

  startAssemblySequence();

  /* ---------- 6) GSAP Stats Counter tween ---------- */
  function countUp(el){
    var target = parseInt(el.getAttribute('data-count'), 10);
    if (rm) { el.textContent = target; return; }
    if (typeof gsap === 'undefined') { el.textContent = target; return; }
    
    var obj = { val: 0 };
    gsap.to(obj, {
      val: target,
      duration: 1.4,
      ease: "power2.out",
      onUpdate: function() {
        var suffix = el.getAttribute('data-suffix') || '';
        el.textContent = Math.floor(obj.val) + suffix;
      }
    });
  }

  /* ---------- 7) Scroll reveals (IntersectionObserver) ---------- */
  var watch = document.querySelectorAll('.rv, .stamp-watch, #track, #numbers');
  if (rm || !('IntersectionObserver' in window)) {
    watch.forEach(function(el){
      el.classList.add('on','stamped');
      if (el.id === 'track') el.classList.add('go');
    });
    document.querySelectorAll('[data-count]').forEach(function(el){
      var suffix = el.getAttribute('data-suffix') || '';
      el.textContent = el.getAttribute('data-count') + suffix;
    });
  } else {
    var io = new IntersectionObserver(function(entries){
      entries.forEach(function(e){
        if (!e.isIntersecting) return;
        var el = e.target;
        el.classList.add('on');
        if (el.classList.contains('stamp-watch')) {
          setTimeout(function(){ el.classList.add('stamped'); }, 250 + Math.random() * 350);
        }
        if (el.id === 'track') el.classList.add('go');
        if (el.id === 'numbers' || el.closest && el.id === 'numbers') {
          el.querySelectorAll('[data-count]').forEach(countUp);
        }
        io.unobserve(el);
      });
    }, { threshold: 0.25 });
    watch.forEach(function(el){ io.observe(el); });
    /* hero stat counters run on load since they're above the fold */
    document.querySelectorAll('.hero [data-count]').forEach(countUp);
  }
})();
