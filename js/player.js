/* One problem on the page: one box at a time, in order. A miss gets a hint for that step; the 2nd miss shows the number. */
(function () {
  'use strict';
  var V = window.MP.voice;
  function $(id) { return document.getElementById(id); }
  var cur = null;   // { way, m, level, tasks, i, misses, firstTry, missed, heard, done, active, locked }

  function withBlanks(s) {
    return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; })
      .replace(/[\d,]+( [×+] [\d,]+)+( = □)?/g, '<span class="nb">$&</span>')   // a number sentence stays on one line
      .replace(/□/g, '<span class="blank" aria-label="blank"></span>');
  }
  var said = {};
  function setText(id, text) { said[id] = text; $(id).innerHTML = withBlanks(text); }
  function showHint(text) { setText('hintText', text); $('hintBox').classList.remove('hidden'); }
  function hideHint() { $('hintBox').classList.add('hidden'); }
  function clean(v) { return String(v).replace(/\D/g, ''); }
  function withCommas(v) { return v ? Number(v).toLocaleString('en-US') : ''; }

  function inputsOf(t) {
    if (t.row) return [$(t.row + 'in')];
    if (t.cell) return [$(t.cell)];
    return t.boxes ? t.boxes.map($) : [$('hbox')];
  }
  function skinsOf(t) { return t.row ? [$(t.row)] : inputsOf(t); }
  function isLong(t) { return !!(t.row || t.cell || t.eq); }   // a whole number is typed, not one digit

  function renderRow(id) {
    var v = $(id + 'in').value, W = $(id + 'in').maxLength;
    for (var p = 0; p < W; p++) $(id + 'c' + p).textContent = v.charAt(v.length - (W - p)) || '';
  }
  function fillStack(i, value, W) {
    var s = String(value);
    for (var p = 0; p < W; p++) { var k = s.length - (W - p); $('a' + i + 'c' + p).textContent = k >= 0 ? s.charAt(k) : ''; }
  }

  function setStages(stage) {
    document.querySelectorAll('#stages span').forEach(function (el, i) { el.className = i < stage ? 'ok' : i === stage ? 'now' : ''; });
  }
  function clearMarks() {
    document.querySelectorAll('#work .hl').forEach(function (el) { el.classList.remove('hl'); });
    document.querySelectorAll('#work .note.now').forEach(function (el) { el.classList.remove('now'); });
  }
  function lock(t) {
    cur.locked = true;
    inputsOf(t).forEach(function (b) { b.disabled = true; });
    if (t.eq && $('hchk')) $('hchk').disabled = true;
    $('rowChk').disabled = true;
  }
  function unlock(t) {
    if (!cur || cur.active !== t) return;
    cur.locked = false;
    var bs = inputsOf(t);
    bs.forEach(function (b) { b.disabled = false; });
    if (t.eq) $('hchk').disabled = false;
    $('rowChk').disabled = !(t.row || t.cell);
    (bs.filter(function (b) { return !b.value; })[0] || bs[0]).focus({ preventScroll: false });
  }

  /* A direction is read before the work the first time it comes up; after that it is read while the boxes are open */
  function shapeOf(t) { return [t.kind, t.pass || 0, t.r ? t.r.bi : '', t.c ? 'add' : ''].join('/'); }

  function runTask() {
    var t = cur.tasks[cur.i];
    cur.active = t; cur.stepMisses = 0;
    clearMarks();
    (t.hl || []).forEach(function (id) { if ($(id)) $(id).classList.add('hl'); });
    if (t.row && $(t.row + 'note')) $(t.row + 'note').classList.add('now');
    if (t.cell && $(t.cell + 'wrap')) $(t.cell + 'wrap').classList.add('hl');
    setStages(t.stage);
    if (t.eq) {
      var line = document.createElement('div');
      line.className = 'hstack now';
      line.innerHTML = stackHtml(t, '<input class="box hbox" id="hbox" inputmode="numeric" maxlength="2" autocomplete="off" aria-label="' +
        t.eq.replace('=', 'equals blank').replace('×', 'times') + '" disabled>') + '<button type="button" class="chk" id="hchk" disabled aria-label="Check">✓</button>';
      $('helper').appendChild(line);
      $('hchk').addEventListener('click', function () { tryCheck(t, true); });
    }
    $('rowChk').classList.toggle('hidden', !(t.row || t.cell));
    inputsOf(t).forEach(function (b) { b.classList.remove('hide'); });
    skinsOf(t).forEach(function (b) { b.classList.add('now'); });
    setText('dirText', t.dir);
    hideHint();
    lock(t);
    var shape = shapeOf(t);
    if (cur.heard[shape]) { unlock(t); V.say(t.dir); } else V.say(t.dir, function () { cur.heard[shape] = true; unlock(t); });
  }

  /* A helper's work up and down: the numbers right-aligned, the sign on the last one, a line, then the answer under it */
  function stackHtml(t, under) {
    var rows = t.stack.map(function (v, i) {
      return '<span class="hs-sign">' + (i === t.stack.length - 1 ? t.sign : '') + '</span><span class="hs-num' + (i === t.carry ? ' hs-carry' : '') + '">' + v + '</span>';
    }).join('');
    return '<div class="hs-grid" role="group" aria-label="' + t.eq.replace('×', 'times').replace('=', 'equals') + '">' + rows + '<span class="hs-rule"></span><span></span><span class="hs-under">' + under + '</span></div>';
  }
  function valueOf(t) { return inputsOf(t).map(function (b) { return clean(b.value); }).join(''); }
  function tryCheck(t, force) {
    if (!cur || cur.active !== t || cur.locked) return;
    var bs = inputsOf(t), val = valueOf(t);
    if (!val) return;
    var full = isLong(t) ? val.length >= t.expect.length : bs.every(function (b) { return b.value; });
    if (!full && !force) return;
    if (val === t.expect) right(t); else if (full || isLong(t)) wrong(t, val);
  }
  function right(t) {
    cur.active = null;   // one right answer counts once, however fast the keys come
    inputsOf(t).forEach(function (b) { b.disabled = true; });
    skinsOf(t).forEach(function (b) { b.classList.remove('now', 'bad', 'focus'); b.classList.add('ok'); });
    if (cur.stepMisses === 0) cur.firstTry++;
    hideHint();
    if (t.eq) { var line = $('hbox').closest('.hstack'); line.className = 'hstack done'; line.innerHTML = stackHtml(t, '<span class="hs-ans">' + t.expect + '</span>') + '<span class="hs-ok">✓</span>'; }
    if (t.row) { var note = $(t.row + 'note'); if (note) { note.classList.remove('now'); note.classList.add('done'); } }
    if (t.cell) $(t.cell).value = withCommas(t.expect);
    if (t.fills !== undefined) fillStack(t.fills, t.expect, cur.m.W);
    $('rowChk').classList.add('hidden');
    cur.i++;
    if (cur.i < cur.tasks.length) { var mine = cur; setTimeout(function () { if (cur === mine) runTask(); }, 250); } else finish();
  }
  function wrong(t, val) {
    cur.stepMisses++;
    if (cur.stepMisses === 1) cur.missed = cur.missed.concat([{ what: t.what, typed: val, right: t.expect }]);
    inputsOf(t).forEach(function (b) { b.value = ''; });
    skinsOf(t).forEach(function (b) { b.classList.remove('bad'); void b.offsetWidth; b.classList.add('bad'); });
    if (t.row) renderRow(t.row);
    var text = cur.way.hint(cur.m, t, val, cur.stepMisses, cur.level);
    showHint(text);
    lock(t);
    V.say(text, function () { unlock(t); });
  }
  function finish() {
    var mine = cur;
    clearMarks();
    setStages(99);
    if ($('ring')) $('ring').classList.remove('hidden');
    setText('dirText', 'You did every step!');
    var result = { problem: mine.m.p, ok: mine.missed.length === 0, boxes: mine.tasks.length, firstTry: mine.firstTry, missed: mine.missed };
    mine.onDone(result);
  }

  /* options: { way, level, problem, heard (shared for a round), onDone(result) } */
  function start(options) {
    V.stop();
    var m = options.way.model(options.problem);
    cur = { way: options.way, m: m, level: options.level, tasks: options.way.tasks(m, options.level), i: 0, stepMisses: 0, firstTry: 0, missed: [],
      heard: options.heard, onDone: options.onDone, active: null, locked: true };
    $('work').innerHTML = options.way.view(m, options.level);
    $('stages').innerHTML = m.stages.map(function (s) { return '<span>' + s + '</span>'; }).join('');
    $('helper').innerHTML = '';
    $('rowChk').classList.add('hidden');
    runTask();
  }
  function stop() { cur = null; V.stop(); if ($('work')) $('work').innerHTML = ''; }

  /* Every box filled in, for the Teacher screen's worked example */
  function fillAll(root, way, m, level) {
    root.innerHTML = way.view(m, level);
    way.tasks(m, level).forEach(function (t) {
      if (t.row) { root.querySelector('#' + t.row + 'in').value = t.expect; renderRow(t.row); }
      else if (t.cell) root.querySelector('#' + t.cell).value = withCommas(t.expect);
      else if (t.boxes) t.boxes.forEach(function (id, i) { var b = root.querySelector('#' + id); b.classList.remove('hide'); b.value = t.expect.charAt(i); });
      if (t.fills !== undefined) fillStack(t.fills, t.expect, m.W);
    });
    root.querySelectorAll('.box.hide').forEach(function (b) { b.style.visibility = 'hidden'; });
    root.querySelectorAll('#ring').forEach(function (r) { r.classList.remove('hidden'); });
  }

  document.addEventListener('input', function (e) {
    var b = e.target;
    if (!cur || !cur.active || !b.classList) return;
    if (b.classList.contains('rin')) {
      b.value = clean(b.value).slice(0, b.maxLength);
      $(b.dataset.row).classList.remove('bad');
      renderRow(b.dataset.row);
    } else if (b.classList.contains('num')) {
      b.value = clean(b.value); b.classList.remove('bad');
    } else if (b.classList.contains('box')) {
      b.value = clean(b.value).slice(0, b.maxLength); b.classList.remove('bad');
      var bs = inputsOf(cur.active), i = bs.indexOf(b);
      if (b.value && i >= 0 && i < bs.length - 1) { bs[i + 1].focus(); if (!bs.every(function (x) { return x.value; })) return; }
    } else return;
    tryCheck(cur.active, false);
  });
  document.addEventListener('keydown', function (e) {
    var b = e.target;
    if (!cur || !cur.active || !b.matches || !b.matches('.box, .rin, .num')) return;
    var bs = inputsOf(cur.active), i = bs.indexOf(b);
    if (e.key === 'Enter') { e.preventDefault(); if (!e.repeat) tryCheck(cur.active, true); }
    else if (e.key === 'Backspace' && b.classList.contains('box') && !b.value && i > 0) { e.preventDefault(); bs[i - 1].value = ''; bs[i - 1].focus(); }
  });
  document.addEventListener('focusin', function (e) { if (e.target.classList && e.target.classList.contains('rin')) e.target.parentNode.classList.add('focus'); });
  document.addEventListener('focusout', function (e) { if (e.target.classList && e.target.classList.contains('rin')) e.target.parentNode.classList.remove('focus'); });

  function listen() {
    $('rowChk').addEventListener('click', function () { if (cur && cur.active) tryCheck(cur.active, true); });
    $('dirSay').addEventListener('click', function () { V.say(said.dirText || ''); });
    $('hintSay').addEventListener('click', function () { V.say(said.hintText || ''); });
  }

  window.MP.player = { start: start, stop: stop, fillAll: fillAll, listen: listen, withBlanks: withBlanks,
    peek: function () { return cur && { tasks: cur.tasks, i: cur.i, active: cur.active, locked: cur.locked, p: cur.m.p }; } };
})();
