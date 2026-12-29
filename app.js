/* ==========================================================================
   Label vs Field Hover Testbed — CON-7655
   --------------------------------------------------------------------------
   Detects whether an automation step's hover rests on a field's NAME (label)
   or on the FIELD itself, and renders a machine-readable verdict the test
   can assert on.
   ========================================================================== */

(function () {
  'use strict';

  /* A hover only counts once the pointer has RESTED for this long, so a
     mouse merely travelling across a label is not reported as a landing. */
  var DWELL_MS = 250;

  var state = {
    labelHovers:    0,
    fieldHovers:    0,
    lastHoverTarget: '—',
    arrowShown:     false,
    dropdownOpened: false,
    saveClicked:    false,
    selections:     {},
    events:         []
  };

  var el = {
    hoverTarget:     document.getElementById('hover-target'),
    labelHoverCount: document.getElementById('label-hover-count'),
    fieldHoverCount: document.getElementById('field-hover-count'),
    arrowShown:      document.getElementById('arrow-shown'),
    dropdownOpened:  document.getElementById('dropdown-opened'),
    selectedCount:   document.getElementById('selected-count'),
    saveClicked:     document.getElementById('save-clicked'),
    valPrimary:      document.getElementById('val-primary'),
    valSecondary:    document.getElementById('val-secondary'),
    valMapping:      document.getElementById('val-mapping'),
    verdict:         document.getElementById('verdict'),
    verdictReason:   document.getElementById('verdict-reason'),
    verdictCard:     document.getElementById('verdict-card'),
    eventLog:        document.getElementById('event-log'),
    saveBanner:      document.getElementById('save-banner')
  };

  /* ---------------------------------------------------------------- utils */

  function stamp() {
    var d = new Date();
    return String(d.getHours()).padStart(2, '0') + ':' +
           String(d.getMinutes()).padStart(2, '0') + ':' +
           String(d.getSeconds()).padStart(2, '0');
  }

  function log(message, tone) {
    state.events.push({ at: stamp(), message: message, tone: tone || '' });
    if (state.events.length > 60) state.events.shift();
    renderLog();
  }

  function renderLog() {
    el.eventLog.innerHTML = '';
    if (!state.events.length) {
      var empty = document.createElement('li');
      empty.className = 'muted';
      empty.textContent = 'Nothing yet.';
      el.eventLog.appendChild(empty);
      return;
    }
    state.events.forEach(function (e) {
      var li = document.createElement('li');
      if (e.tone) li.className = 'ev-' + e.tone;
      li.textContent = e.at + '  ' + e.message;
      el.eventLog.appendChild(li);
    });
    el.eventLog.scrollTop = el.eventLog.scrollHeight;
  }

  /* -------------------------------------------------------------- rendering */

  function render() {
    el.hoverTarget.textContent     = state.lastHoverTarget;
    el.labelHoverCount.textContent = state.labelHovers;
    el.fieldHoverCount.textContent = state.fieldHovers;
    el.arrowShown.textContent      = state.arrowShown ? 'yes' : 'no';
    el.dropdownOpened.textContent  = state.dropdownOpened ? 'yes' : 'no';
    el.saveClicked.textContent     = state.saveClicked ? 'yes' : 'no';

    var keys = Object.keys(state.selections);
    el.selectedCount.textContent = keys.length;
    el.valPrimary.textContent    = state.selections['Primary Object Type']   || '—';
    el.valSecondary.textContent  = state.selections['Secondary Object Type'] || '—';
    el.valMapping.textContent    = state.selections['Mapping Object Type']   || '—';

    renderVerdict();
  }

  function renderVerdict() {
    var verdict, reason;

    if (state.saveClicked) {
      verdict = 'FAIL';
      reason  = 'Save was clicked — a step landed on the wrong element.';
    } else if (state.labelHovers > 0) {
      verdict = 'FAIL';
      reason  = 'A hover rested on a field name instead of the field (' +
                state.labelHovers + 'x).';
    } else if (Object.keys(state.selections).length > 0) {
      verdict = 'PASS';
      reason  = 'Every hover stayed on a field and the dropdown opened normally.';
    } else {
      verdict = 'PENDING';
      reason  = 'No dropdown selected yet.';
    }

    el.verdict.textContent       = verdict;
    el.verdictReason.textContent = reason;
    el.verdictCard.dataset.state = verdict.toLowerCase();
    document.body.dataset.verdict = verdict;
  }

  /* ----------------------------------------------------------- hover watch */

  function watchDwell(node, onRest) {
    var timer = null;

    node.addEventListener('mouseenter', function () {
      timer = window.setTimeout(function () {
        timer = null;
        onRest();
      }, DWELL_MS);
    });

    node.addEventListener('mouseleave', function () {
      if (timer !== null) {
        window.clearTimeout(timer);
        timer = null;
      }
    });
  }

  function fieldNameOf(node) {
    var wrap = node.closest('.field-wrap');
    if (wrap && wrap.dataset.field) return wrap.dataset.field;
    return (node.textContent || '').trim();
  }

  /* Everything written into the sidebar or the log refers to elements by ID,
     never by a field's full name. Printing the name would put a second copy
     of it on the page, a text=<Label> locator would then resolve to two
     elements, and the bug this page exists to catch would stop reproducing. */
  function idRefOf(node) {
    var wrap = node.closest ? node.closest('.field-wrap') : null;
    var input = wrap ? wrap.querySelector('.field-input') : null;
    if (input && input.id) return '#' + input.id;
    if (node.id) return '#' + node.id;
    return '(unidentified element)';
  }

  /* Labels — the bad landing spot. */
  Array.prototype.forEach.call(document.querySelectorAll('.field-label'), function (label) {
    watchDwell(label, function () {
      state.labelHovers += 1;
      state.lastHoverTarget = 'NAME ' + idRefOf(label);
      log('Hover rested on the NAME ' + idRefOf(label) +
          ' — the field was not reached.', 'bad');
      render();
    });
  });

  /* Fields — the correct landing spot. */
  Array.prototype.forEach.call(document.querySelectorAll('.field-wrap'), function (wrap) {
    watchDwell(wrap, function () {
      state.fieldHovers += 1;
      state.lastHoverTarget = 'FIELD ' + idRefOf(wrap);
      if (wrap.querySelector('.dropdown-arrow')) {
        state.arrowShown = true;
      }
      log('Hover rested on the FIELD ' + idRefOf(wrap) + '.', 'ok');
      render();
    });
  });

  /* ------------------------------------------------------------- dropdowns */

  function closeAllDropdowns(except) {
    Array.prototype.forEach.call(document.querySelectorAll('.dropdown-list'), function (list) {
      if (list === except) return;
      list.hidden = true;
      var wrap = list.closest('.field-wrap');
      if (wrap) wrap.classList.remove('is-open');
    });
  }

  Array.prototype.forEach.call(document.querySelectorAll('.dropdown-arrow'), function (arrow) {
    arrow.addEventListener('click', function (event) {
      event.stopPropagation();

      var list = document.getElementById(arrow.dataset.opens);
      var wrap = arrow.closest('.field-wrap');
      if (!list || !wrap) return;

      var willOpen = list.hidden;
      closeAllDropdowns(list);
      list.hidden = !willOpen;
      wrap.classList.toggle('is-open', willOpen);

      if (willOpen) {
        state.dropdownOpened = true;
        log('Dropdown opened for ' + idRefOf(wrap) + '.', 'ok');
      } else {
        log('Dropdown closed for ' + idRefOf(wrap) + '.');
      }
      render();
    });
  });

  Array.prototype.forEach.call(document.querySelectorAll('.dropdown-list li'), function (option) {
    option.addEventListener('click', function (event) {
      event.stopPropagation();

      var list  = option.closest('.dropdown-list');
      var wrap  = option.closest('.field-wrap');
      var input = wrap ? wrap.querySelector('.field-input') : null;
      var value = option.dataset.value || (option.textContent || '').trim();
      if (!wrap || !input) return;

      input.value = value;
      list.hidden = true;
      wrap.classList.remove('is-open');

      state.selections[wrap.dataset.field] = value;
      log('Option chosen for ' + idRefOf(wrap) + '.', 'ok');
      render();
    });
  });

  document.addEventListener('click', function () { closeAllDropdowns(null); });

  /* --------------------------------------------------------------- buttons */

  document.getElementById('save').addEventListener('click', function () {
    state.saveClicked = true;
    el.saveBanner.hidden = false;
    log('Clicked #save.', 'bad');
    render();
  });

  document.getElementById('btn-cancel').addEventListener('click', function () {
    log('Clicked #btn-cancel.');
  });

  document.getElementById('btn-submit-request').addEventListener('click', function () {
    log('Clicked #btn-submit-request.');
  });

  /* ------------------------------------------------- control-field tracking */

  document.getElementById('account-name').addEventListener('change', function () {
    log('Text entered into #account-name.');
  });

  document.getElementById('record-status').addEventListener('change', function () {
    log('Selection made in #record-status.');
  });

  /* ----------------------------------------------------------------- reset */

  document.getElementById('reset-state').addEventListener('click', function () {
    state.labelHovers = 0;
    state.fieldHovers = 0;
    state.lastHoverTarget = '—';
    state.arrowShown = false;
    state.dropdownOpened = false;
    state.saveClicked = false;
    state.selections = {};
    state.events = [];

    el.saveBanner.hidden = true;
    closeAllDropdowns(null);

    Array.prototype.forEach.call(
      document.querySelectorAll('#primary-object-type, #secondary-object-type, #mapping-object-type, #account-name'),
      function (input) { input.value = ''; }
    );
    document.getElementById('record-status').value = '';

    renderLog();
    render();
  });

  /* ------------------------------------------------------------------ boot */

  render();
  renderLog();

  /* Small hook so a Playwright / ContextQA step can read the state directly. */
  window.__testbed = {
    get: function () { return JSON.parse(JSON.stringify(state)); },
    verdict: function () { return el.verdict.textContent; }
  };
})();
