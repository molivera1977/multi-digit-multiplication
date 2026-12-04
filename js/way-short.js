/* THE SHORT WAY (standard algorithm), worked the way Mr. O writes it.
   1-digit (his 5.6 board): the 1-digit number circled, each regrouped number small in a dashed box over the next place.
   2-digit (his 8.5 board): the bottom ones digit circled red, the tens digit circled blue; row 1 in red = top × ones;
   row 2 in blue = write 0 first, then top × tens; add the two rows. */
(function () {
  'use strict';
  var inNode = typeof require !== 'undefined';
  var N = inNode ? require('./numbers.js') : window.MP.numbers;
  var G = inNode ? require('./grid.js') : window.MP.grid;
  var A = inNode ? require('./adding.js') : window.MP.adding;

  /* one pass of "this digit times the top number", ones first */
  function pass(mult, top) {
    var d = N.digitsOf(top), L = d.length, out = [], carry = 0;
    for (var j = L - 1; j >= 0; j--) {
      var prod = mult * d[j], sum = prod + carry, last = j === 0;
      out.push({ j: j, mult: mult, digit: d[j], place: N.PLACE[L - 1 - j], next: N.PLACE[L - j], prod: prod, carryIn: carry, sum: sum, last: last,
        ones: sum % 10, tens: Math.floor(sum / 10) });
      carry = last ? 0 : Math.floor(sum / 10);
    }
    return out;
  }
  /* every step regroups, and the ones product does not end in 0 (his 5.5 and 8.5 rules). A 2-digit problem may end small (3 × 28 = 84). */
  function passGood(steps, smallEndOk) {
    return steps[0].prod % 10 !== 0 && steps.every(function (s) { return s.last ? (smallEndOk || s.sum >= 10) : s.tens > 0; });
  }
  function accepts(p) {
    var two = p.bottom >= 10;
    return N.digitsOf(p.bottom).every(function (m) { return passGood(pass(m, p.top), two || p.top < 100); });
  }

  function model(p) {
    var answer = p.top * p.bottom, W = String(answer).length, L = String(p.top).length;
    if (p.bottom < 10) {
      return { way: 'short', p: p, answer: answer, W: W, L: L, off: W - L, passes: [pass(p.bottom, p.top)],
        stages: pass(p.bottom, p.top).map(function (s) { return N.cap(s.place); }) };
    }
    var ones = p.bottom % 10, tens = Math.floor(p.bottom / 10), rows = [p.top * ones, p.top * tens * 10];
    return { way: 'short', p: p, answer: answer, W: W, L: L, off: W - L, passes: [pass(ones, p.top), pass(tens, p.top)], rows: rows,
      cols: A.columns(rows, W), stages: ['Ones', 'Write 0', 'Tens', 'Add'] };
  }

  function view(m) {
    var W = m.W, end = W + 2, label = N.fmt(m.p.top) + ' times ' + m.p.bottom + ', written up and down', h = '';
    if (m.passes.length === 1) {
      for (var i = 0; i < m.L - 1; i++) h += G.at(1, m.off + i + 2, G.box('c0_' + i, 'carry', 'regrouped number over the ' + N.PLACE[m.L - 1 - i]));
      h += G.number(2, m.p.top, W, 't') + G.op(3, '×') + G.at(3, W + 1, G.digit('m0', m.p.bottom, 'circ'));
      h += G.rule(4, end) + G.answer(5, W) + G.ring(5, end);
      return G.frame('', W, ['1.05em', '1.15em', '1.15em', '.25em', '1.3em'], h, label);
    }
    h += G.at(1, W, G.box('c1_0', 'carry blue hide', 'regrouped number from the tens')) + G.at(2, W, G.box('c0_0', 'carry red hide', 'regrouped number from the ones'));
    h += G.number(3, m.p.top, W, 't') + G.op(4, '×') + G.at(4, W, G.digit('m1', Math.floor(m.p.bottom / 10), 'circ blue')) + G.at(4, W + 1, G.digit('m0', m.p.bottom % 10, 'circ red'));
    h += G.rule(5, end) + G.addCarries(6, W);
    m.rows.forEach(function (v, r) {
      var len = String(v).length;
      for (var p = W - len; p < W; p++) h += G.at(7 + r, p + 2, G.box('r' + r + 'b' + p, r ? 'blue' : 'red', 'row ' + (r + 1) + ', ' + N.PLACE[W - 1 - p] + ' place'));
    });
    h += G.op(8, '+') + G.rule(9, end) + G.answer(10, W) + G.ring(10, end);
    return G.frame('small', W, ['.95em', '.95em', '1.1em', '1.15em', '.25em', '.95em', '1.25em', '1.25em', '.25em', '1.3em'], h, label);
  }

  /* the steps of one pass. at(col) = the id of the box to write in; first = what to say at its start */
  function passTasks(m, r, level, stageOf, opts) {
    var out = [], passSteps = m.passes[r];
    passSteps.forEach(function (s, k) {
      var stage = stageOf(k), mult = 'm' + r, d = 't' + (m.off + s.j), carryId = 'c' + r + '_' + s.j;
      var col = m.off + s.j - (r ? 1 : 0), ids = [], digits = String(s.sum).length;
      if (s.last) { for (var q = col - digits + 1; q <= col; q++) ids.push(opts.box(q)); } else ids = [opts.box(col)];
      var open = k === 0 && opts.open ? opts.open + ' ' : '', under = opts.under || ' under the line';
      var place = m.passes.length === 2 ? 'the ' + s.place + ' of ' + m.p.top : 'the ' + s.place;
      var base = { s: s, stage: stage, pass: r };
      function add(t) { out.push(Object.assign({}, base, t)); }
      if (level === 'help') {
        add({ kind: 'fact', expect: String(s.prod), eq: s.mult + ' × ' + s.digit + ' =', stack: [s.digit, s.mult], sign: '×', carry: -1, dir: open + 'Multiply ' + place + '. ' + s.mult + ' × ' + s.digit + ' = □', hl: [d, mult], what: s.mult + ' × ' + s.digit });
        if (s.carryIn) add({ kind: 'add', expect: String(s.sum), eq: s.prod + ' + ' + s.carryIn + ' =', stack: [s.prod, s.carryIn], sign: '+', carry: 1, dir: 'Add the regrouped number. ' + s.prod + ' + ' + s.carryIn + ' = □', hl: [carryId], what: s.prod + ' + ' + s.carryIn });
        if (s.last) add({ kind: 'writeAll', expect: String(s.sum), boxes: ids, dir: 'Last step' + (m.passes.length === 2 ? ' of this row' : '') + '. Write all of ' + s.sum + under + '.', what: 'writing ' + s.sum });
        else add({ kind: 'write', expect: String(s.ones), boxes: ids, dir: s.tens ? 'Write the ones digit of ' + s.sum + (m.passes.length === 2 ? under + '.' : ' under the ' + s.place + '.') : 'Write ' + s.sum + under + '.', what: 'the ' + s.place + ' digit' });
        if (!s.last && s.tens) add({ kind: 'carry', expect: String(s.tens), boxes: ['c' + r + '_' + (s.j - 1)], dir: 'Write the tens digit of ' + s.sum + ' in the box over the ' + s.next + '.', what: 'the number regrouped over the ' + s.next });
      } else {
        var hl = [d, mult].concat(s.carryIn ? [carryId] : []);
        var lead = open + 'Multiply ' + place + (s.carryIn ? ' and add the regrouped number.' : '.');
        if (s.last) add({ kind: 'writeAll', expect: String(s.sum), boxes: ids, hl: hl, dir: lead + ' Write the whole number' + under + '.', what: 'the ' + s.place + ' step' });
        else {
          add({ kind: 'write', expect: String(s.ones), boxes: ids, hl: hl, dir: lead + ' Write the ones digit' + under + '.', what: 'the ' + s.place + ' digit' });
          if (s.tens) add({ kind: 'carry', expect: String(s.tens), boxes: ['c' + r + '_' + (s.j - 1)], hl: hl, dir: 'Regroup. Write the tens digit in the box over the ' + s.next + '.', what: 'the number regrouped over the ' + s.next });
        }
      }
    });
    return out;
  }

  function tasks(m, level) {
    if (m.passes.length === 1) return passTasks(m, 0, level, function (k) { return k; }, { box: function (q) { return 'w' + q; } });
    var o = m.p.bottom % 10, t = Math.floor(m.p.bottom / 10), W = m.W;
    var row1 = passTasks(m, 0, level, function () { return 0; }, { box: function (q) { return 'r0b' + q; }, open: 'Row 1. Use the red ' + o + '.', under: ' in row 1' });
    var zero = [{ kind: 'zero', stage: 1, expect: '0', boxes: ['r1b' + (W - 1)], hl: ['m1'], what: 'the 0 that starts row 2',
      dir: 'Row 2. The blue ' + t + ' is ' + t + ' tens. So write 0 first.' }];
    var row2 = passTasks(m, 1, level, function () { return 2; }, { box: function (q) { return 'r1b' + q; }, open: 'Now use the blue ' + t + '.', under: ' in row 2' });
    return row1.concat(zero, row2, A.steps(m.cols, level, 3, function (i, p) { return 'r' + i + 'b' + p; }));
  }

  function hint(m, t, val, misses, level) {
    if (t.c) return A.hint(t, val, misses, level);
    if (t.kind === 'zero') return misses >= 2 ? 'Type 0.' : 'The blue digit is tens, so this row ends in 0. Write 0 first.';
    var s = t.s, work = s.mult + ' × ' + s.digit + ' = ' + s.prod + (s.carryIn ? '. ' + s.prod + ' + ' + s.carryIn + ' = ' + s.sum : '');
    var forgot = s.carryIn && (val === String(s.prod) || (t.kind === 'write' && val === String(s.prod % 10) && level === 'own'));
    if (t.kind === 'fact') return misses >= 2 ? s.mult + ' × ' + s.digit + ' = ' + s.prod + '. Type ' + s.prod + '.' : 'Not yet. Try ' + s.mult + ' × ' + s.digit + ' again.';
    if (t.kind === 'add') {
      if (misses >= 2) return s.prod + ' + ' + s.carryIn + ' = ' + s.sum + '. Type ' + s.sum + '.';
      return forgot ? 'Don’t forget the regrouped ' + s.carryIn + ' in the dashed box. ' + s.prod + ' + ' + s.carryIn + ' = □' : 'Not yet. Add again. ' + s.prod + ' + ' + s.carryIn + ' = □';
    }
    if (t.kind === 'write') {
      if (misses >= 2) return (level === 'help' ? 'The ones digit of ' + s.sum + ' is ' + s.ones : work) + '. Type ' + s.ones + '.';
      if (s.tens && val === String(s.tens)) return 'That is the tens digit. The ones digit goes here.';
      if (forgot) return 'Did you add the regrouped ' + s.carryIn + '? Look in the dashed box.';
      return level === 'help' ? 'Look at ' + s.sum + '. The ones digit is the last digit.'
        : 'Not yet. Multiply ' + s.mult + ' × ' + s.digit + (s.carryIn ? ', then add the regrouped ' + s.carryIn : '') + '. Write the ones digit.';
    }
    if (t.kind === 'carry') {
      if (misses >= 2) return (level === 'help' ? 'The tens digit of ' + s.sum + ' is ' + s.tens : work) + '. Type ' + s.tens + '.';
      return val === String(s.ones) ? 'You already wrote the ones digit. The tens digit goes up in the box.' : 'Not yet. The tens digit of ' + s.sum + ' goes in the box.';
    }
    if (misses >= 2) return (level === 'help' ? '' : work + '. ') + 'Type ' + s.sum + '.';
    if (level === 'help') return 'This is the last step, so write all of ' + s.sum + '.';
    if (forgot) return 'Did you add the regrouped ' + s.carryIn + '? Look in the dashed box.';
    return 'Not yet. Multiply ' + s.mult + ' × ' + s.digit + (s.carryIn ? ', add the regrouped ' + s.carryIn + ',' : '') + ' and write the whole number.';
  }

  var api = { id: 'short', label: 'The Short Way', say: 'the short way', icon: '✏️', accepts: accepts, model: model, view: view, tasks: tasks, hint: hint };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else { window.MP = window.MP || {}; window.MP.ways = Object.assign(window.MP.ways || {}, { short: api }); }
})();
