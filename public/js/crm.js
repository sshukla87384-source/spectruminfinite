'use strict';
/* Pipeline drag and drop. Progressive enhancement: without JS the board still
   renders and every stage change can be made from the lead detail page. */
(function () {
  var board = document.querySelector('.board');
  if (!board) return;
  var csrf = board.getAttribute('data-csrf');
  var dragged = null;

  board.addEventListener('dragstart', function (e) {
    var card = e.target.closest('.card');
    if (!card) return;
    dragged = card;
    card.classList.add('dragging');
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', card.dataset.id);
  });

  board.addEventListener('dragend', function () {
    if (dragged) dragged.classList.remove('dragging');
    dragged = null;
    board.querySelectorAll('.col.over').forEach(function (c) { c.classList.remove('over'); });
  });

  board.addEventListener('dragover', function (e) {
    var col = e.target.closest('.col');
    if (!col || !dragged) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    board.querySelectorAll('.col.over').forEach(function (c) { c.classList.remove('over'); });
    col.classList.add('over');
  });

  board.addEventListener('drop', function (e) {
    var col = e.target.closest('.col');
    if (!col || !dragged) return;
    e.preventDefault();
    col.classList.remove('over');

    var card = dragged;
    var id = card.dataset.id;
    var status = col.dataset.status;
    var from = card.closest('.col');
    if (from === col) return;

    // Move optimistically, roll back if the request fails.
    var body = col.querySelector('.col-body');
    var placeholder = body.querySelector('.col-empty');
    if (placeholder) placeholder.remove();
    body.appendChild(card);

    fetch('/crm/api/leads/' + encodeURIComponent(id) + '/status', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-csrf-token': csrf },
      body: JSON.stringify({ status: status, _csrf: csrf }),
    })
      .then(function (r) { return r.json().then(function (j) { return { ok: r.ok, j: j }; }); })
      .then(function (res) {
        if (!res.ok || !res.j.ok) throw new Error(res.j.error || 'Request failed');
        refreshTotals();
      })
      .catch(function (err) {
        from.querySelector('.col-body').appendChild(card);
        refreshTotals();
        alert('Could not move that lead: ' + err.message + '\nReload the page and try again.');
      });
  });

  /* Recompute the per-column count and value from what is on screen. */
  function refreshTotals() {
    board.querySelectorAll('.col').forEach(function (col) {
      var cards = col.querySelectorAll('.card');
      var total = 0;
      cards.forEach(function (c) {
        var m = (c.querySelector('.card-meta') || {}).textContent || '';
        var found = m.match(/\$([\d,]+)/);
        if (found) total += Number(found[1].replace(/,/g, '')) || 0;
      });
      var label = col.querySelector('.col-head span');
      if (label) label.textContent = cards.length + ' · $' + total.toLocaleString('en-US');
      var body = col.querySelector('.col-body');
      var empty = body.querySelector('.col-empty');
      if (!cards.length && !empty) {
        var p = document.createElement('p');
        p.className = 'col-empty';
        p.textContent = 'Empty';
        body.appendChild(p);
      } else if (cards.length && empty) {
        empty.remove();
      }
    });
  }
})();
