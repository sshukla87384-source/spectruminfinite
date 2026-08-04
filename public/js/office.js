'use strict';
/* Back-office enhancements. Everything here is optional: each screen works
   fully without JavaScript, this only makes it pleasanter. */
(function () {
  /* ---- live character counters on SEO fields ---- */
  document.querySelectorAll('[data-counter]').forEach(function (el) {
    var out = document.getElementById(el.getAttribute('data-counter'));
    if (!out) return;
    var update = function () { out.textContent = el.value.length; };
    el.addEventListener('input', update);
    update();
  });

  /* ---- drag to reorder content lists ---- */
  var table = document.querySelector('table.sortable');
  if (table) {
    var url = table.getAttribute('data-reorder');
    var csrf = table.getAttribute('data-csrf');
    var body = table.querySelector('tbody');
    var dragged = null;

    body.addEventListener('dragstart', function (e) {
      var row = e.target.closest('tr[data-id]');
      if (!row) return;
      dragged = row;
      row.classList.add('dragging');
      e.dataTransfer.effectAllowed = 'move';
      try { e.dataTransfer.setData('text/plain', row.dataset.id); } catch (_) {}
    });

    body.addEventListener('dragend', function () {
      if (dragged) dragged.classList.remove('dragging');
      dragged = null;
      persist();
    });

    body.addEventListener('dragover', function (e) {
      if (!dragged) return;
      e.preventDefault();
      var over = e.target.closest('tr[data-id]');
      if (!over || over === dragged) return;
      var rect = over.getBoundingClientRect();
      var after = (e.clientY - rect.top) / rect.height > 0.5;
      body.insertBefore(dragged, after ? over.nextSibling : over);
    });

    var timer = null;
    function persist() {
      clearTimeout(timer);
      timer = setTimeout(function () {
        var ids = Array.prototype.map.call(
          body.querySelectorAll('tr[data-id]'), function (r) { return r.dataset.id; });
        fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'x-csrf-token': csrf },
          body: 'order=' + encodeURIComponent(ids.join(',')) + '&_csrf=' + encodeURIComponent(csrf),
        }).then(function (r) {
          if (!r.ok) throw new Error('save failed');
          flash('Order saved.');
        }).catch(function () {
          flash('Could not save the new order. Reload and try again.', true);
        });
      }, 400);
    }

    function flash(text, bad) {
      var el = document.getElementById('js-flash');
      if (!el) {
        el = document.createElement('div');
        el.id = 'js-flash';
        document.querySelector('.main').prepend(el);
      }
      el.className = 'flash ' + (bad ? 'flash-err' : 'flash-ok');
      el.textContent = text;
      clearTimeout(el._t);
      el._t = setTimeout(function () { el.remove(); }, 2600);
    }
  }

  /* ---- auto-fill slug from title on new pages ---- */
  var title = document.getElementById('title');
  var slug = document.getElementById('slug');
  if (title && slug && !slug.value) {
    title.addEventListener('input', function () {
      slug.value = title.value.toLowerCase()
        .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 190);
    });
  }

  /* ---- warn before leaving a form with unsaved edits ---- */
  var form = document.querySelector('form[action^="/admin/content/"]');
  if (form) {
    var dirty = false;
    form.addEventListener('input', function () { dirty = true; });
    form.addEventListener('submit', function () { dirty = false; });
    window.addEventListener('beforeunload', function (e) {
      if (!dirty) return undefined;
      e.preventDefault();
      e.returnValue = '';
      return '';
    });
  }
})();
