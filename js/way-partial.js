/* PARTIAL PRODUCTS, worked the way Mr. O writes them.
   1-digit (his 5.4 board): ones first, one row per place (7 × 4, 7 × 60, 7 × 800), + on the last row, then add the rows.
   2-digit (his 8.3/8.4 board): the bottom ones digit circled red (2 red rows), the tens digit circled blue (2 blue rows), ones first. */
(function () {
  'use strict';
  var inNode = typeof require !== 'undefined';
  var N = inNode ? require('./numbers.js') : window.MP.numbers;
  var G = inNode ? require('./grid.js') : window.MP.grid;
  var A = inNode ? require('./adding.js') : window.MP.adding;

  function rowsOf(p) {
    var d = N.digitsOf(p.top), L = d.length, out = [];
    N.digitsOf(p.bottom).slice().reverse().forEach(function (bd, bi) {
      for (var k = 0; k < L; k++) {
        var digit = d[L - 1 - k], topPart = digit * Math.pow(10, k), botPart = bd * Math.pow(10, bi);
        out.push({ bi: bi, j: L - 1 - k, botDigit: bd, botPart: botPart, digit: digit, topPart: topPart, fact: bd * digit, zeros: k + bi,
          prod: botPart * topPart, place: N.PLACE[k], color: p.bottom < 10 ? '' : bi ? 'blue' : 'red' });
      }
    });
    return out;
  }

  function model(p) {
    var rows = rowsOf(p), answer = p.top * p.bottom, L = String(p.top).length, W = Math.max(String(answer).length, L);
    var stages = p.bottom < 10 ? rows.map(function (r) { return N.cap(r.place); }) : ['Red ones', 'Blue tens'];
    return { way: 'partial', p: p, answer: answer, W: W, L: L, off: W - L, rows: rows,
      cols: A.columns(rows.map(function (r) { return r.prod; }), W), stages: stages.concat(['Add']) };
  }
  /* adding the rows regroups at least once, so the dashed boxes get used */
  function accepts(p) {
    return model(p).cols.some(function (c) { return !c.last && c.tens > 0; });
  }

  function view(m, level) {
    var W = m.W, end = W + 2, two = m.p.bottom >= 10, R0 = 5, rows = m.rows.length, total = R0 + rows + 1, h = '';
    h += G.number(1, m.p.top, W, 't') + G.op(2, '×');
    if (two) h += G.at(2, W, G.digit('m1', Math.floor(m.p.bottom / 10), 'circ blue')) + G.at(2, W + 1, G.digit('m0', m.p.bottom % 10, 'circ red'));
    else h += G.at(2, W + 1, G.digit('m0', m.p.bottom, 'circ'));
    h += G.rule(3, end) + G.addCarries(4, W);
    m.rows.forEach(function (r, i) {
      var line = R0 + i;
      if (i === rows - 1) h += G.op(line, '+');
      h += '<span class="cell wide" style="grid-area:' + line + '/2/' + (line + 1) + '/' + end + '">' +
        G.typedRow('r' + i, W, 'row ' + (i + 1) + ': ' + N.fmt(r.botPart) + ' times ' + N.fmt(r.topPart), r.color) + '</span>';
      if (level === 'help') h += '<span class="note ' + r.color + '" id="r' + i + 'note" style="grid-area:' + line + '/' + end + '">← ' + N.fmt(r.botPart) + ' × ' + N.fmt(r.topPart) + '</span>';
    });
    h += G.rule(total - 1, end) + G.answer(total, W) + G.ring(total, end);
    var heights = ['1.15em', '1.15em', '.25em', '1.05em'].concat(m.rows.map(function () { return '1.2em'; }), ['.25em', '1.3em']);
    return G.frame('pp', W, heights, h, N.fmt(m.p.top) + ' times ' + m.p.bottom + ', partial products', level === 'help');
  }

  function rowDir(m, r, i, level) {
    var lead = i === 0 ? 'Start with the ones.' : 'Next row.', two = m.p.bottom >= 10;
    if (level === 'help') return lead + ' Do ' + N.fmt(r.botPart) + ' × ' + N.fmt(r.topPart) + '. Type the answer in the row.';
    if (!two) return lead + ' Multiply the ' + r.place + '. Type the answer in the row.';
    return (i === 0 ? 'Start with the red ' + r.botDigit + '.' : i === m.L ? 'Now use the blue ' + r.botDigit + '. It is ' + r.botDigit + ' tens.' : 'Next row. Use the ' + r.color + ' ' + r.botDigit + ' again.') +
      ' Multiply the ' + r.place + ' of ' + m.p.top + '.';
  }

  function tasks(m, level) {
    var out = m.rows.map(function (r, i) {
      return { kind: 'row', r: r, row: 'r' + i, stage: m.p.bottom < 10 ? i : r.bi, expect: String(r.prod), dir: rowDir(m, r, i, level),
        hl: ['t' + (m.off + r.j), 'm' + r.bi], what: N.fmt(r.botPart) + ' × ' + N.fmt(r.topPart) };
    });
    return out.concat(A.steps(m.cols, level, m.stages.length - 1, function (i, p) { return 'r' + i + 'c' + p; }));
  }

  function hint(m, t, val, misses, level) {
    if (t.c) return A.hint(t, val, misses, level);
    var r = t.r, zeros = r.zeros === 1 ? 'the zero' : 'the ' + r.zeros + ' zeros', whole = N.fmt(r.botPart) + ' × ' + N.fmt(r.topPart);
    if (misses >= 2) return whole + ' = ' + N.fmt(r.prod) + '. Type ' + r.prod + '.';
    if (r.zeros === 0) return 'Not yet. Try ' + r.botDigit + ' × ' + r.digit + ' again.';
    if (val === String(r.fact)) return 'You did ' + r.botDigit + ' × ' + r.digit + ' = ' + r.fact + '. Now put ' + zeros + ' back: ' + whole + ' = □';
    var ends = /0*$/.exec(val)[0].length;
    if (val.replace(/0+$/, '') === String(r.fact).replace(/0+$/, '') && ends !== N.zerosOf(r.prod)) return 'The fact is right. Count the zeros in ' + whole + '. Put back ' + zeros + '.';
    return 'Cover ' + zeros + ': ' + r.botDigit + ' × ' + r.digit + ' = □. Then put ' + zeros + ' back.';
  }

  var api = { id: 'partial', label: 'Partial Products', say: 'partial products', icon: '🧩', accepts: accepts, model: model, view: view, tasks: tasks, hint: hint };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else { window.MP = window.MP || {}; window.MP.ways = Object.assign(window.MP.ways || {}, { partial: api }); }
})();
