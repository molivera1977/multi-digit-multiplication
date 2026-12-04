/* Adding rows of numbers up and down, ones first: shared by partial products, the area model and the 2-digit short way. */
(function () {
  'use strict';
  var N = typeof require !== 'undefined' ? require('./numbers.js') : window.MP.numbers;

  /* The digit of v in grid column p (0 = far left, W columns). null = nothing is written there. */
  function digitAt(v, p, W) {
    var s = String(v), i = s.length - (W - p);
    return i >= 0 ? Number(s.charAt(i)) : null;
  }

  function columns(rows, W) {
    var out = [], carry = 0;
    for (var p = W - 1; p >= 0; p--) {
      var terms = [];
      rows.forEach(function (v, i) { var d = digitAt(v, p, W); if (d !== null) terms.push({ i: i, v: d }); });
      var sum = terms.reduce(function (t, x) { return t + x.v; }, carry), last = p === 0;
      out.push({ p: p, place: N.PLACE[W - 1 - p], next: N.PLACE[W - p], terms: terms, carryIn: carry, sum: sum, last: last,
        ones: sum % 10, tens: Math.floor(sum / 10), expr: (carry ? [carry] : []).concat(terms.map(function (x) { return x.v; })).join(' + ') });
      carry = Math.floor(sum / 10);
    }
    return out;
  }

  /* One list of steps for the adding. cell(i, p) = the id of row i's digit box in column p (to highlight it). */
  function steps(cols, level, stage, cell) {
    var out = [];
    cols.forEach(function (c, ci) {
      var hl = c.terms.map(function (x) { return cell(x.i, c.p); }).concat(c.carryIn ? ['k' + c.p] : []);
      var opener = ci === 0 ? 'Now add the rows. Start with the ones.' : 'Add the ' + c.place + '.';
      var helpLine = level === 'help' && c.expr.indexOf('+') >= 0;
      var want = String(c.last ? c.sum : c.ones);
      if (helpLine) {
        out.push({ kind: 'asum', c: c, stage: stage, expect: String(c.sum), eq: c.expr + ' =', stack: (c.carryIn ? [c.carryIn] : []).concat(c.terms.map(function (x) { return x.v; })), sign: '+', carry: c.carryIn ? 0 : -1, hl: hl, dir: opener + ' ' + c.expr + ' = □', what: c.expr });
        out.push({ kind: 'awrite', c: c, stage: stage, expect: want, boxes: ['w' + c.p], hl: hl, what: 'the ' + c.place + ' of the answer',
          dir: !c.last && c.sum >= 10 ? 'Write the ones digit of ' + c.sum + ' under the ' + c.place + '.' : 'Write ' + c.sum + ' under the ' + c.place + '.' });
      } else {
        var lead = ci === 0 ? opener : c.carryIn ? 'Add the ' + c.place + ' and the regrouped number.' : opener;
        out.push({ kind: 'awrite', c: c, stage: stage, expect: want, boxes: ['w' + c.p], hl: hl, what: 'the ' + c.place + ' of the answer',
          dir: lead + (level === 'own' && !c.last && c.sum >= 10 ? ' Write the ones digit under the line.' : ' Write the answer under the line.') });
      }
      if (!c.last && c.tens) out.push({ kind: 'acarry', c: c, stage: stage, expect: String(c.tens), boxes: ['k' + (c.p - 1)], hl: level === 'own' ? hl : [],
        what: 'the number regrouped over the ' + c.next,
        dir: level === 'help' ? 'Write the tens digit of ' + c.sum + ' in the box over the ' + c.next + '.' : 'Regroup. Write the tens digit in the box over the ' + c.next + '.' });
    });
    return out;
  }

  function hint(t, val, misses, level) {
    var c = t.c;
    if (t.kind === 'asum') {
      if (misses >= 2) return 'The ' + c.place + ' add up to ' + c.sum + '. Type ' + c.sum + '.';
      return c.carryIn && val === String(c.sum - c.carryIn)
        ? 'Don’t forget the regrouped ' + c.carryIn + ' in the dashed box. ' + c.expr + ' = □' : 'Not yet. Add again. ' + c.expr + ' = □';
    }
    if (t.kind === 'awrite') {
      var want = c.last ? c.sum : c.ones;
      if (c.expr.indexOf('+') < 0) return misses >= 2 ? 'Type ' + want + '.' : 'Not yet. Look at the ' + c.place + ' column. Only ' + c.expr + ' is there.';
      if (misses >= 2) return 'The ' + c.place + ' add up to ' + c.sum + '. Type ' + want + '.';
      if (!c.last && c.sum >= 10 && val === String(c.tens)) return 'That is the tens digit. The ones digit of ' + c.sum + ' goes under the line.';
      if (c.carryIn && val === String((c.sum - c.carryIn) % 10)) return 'Did you add the regrouped ' + c.carryIn + '? Look in the dashed box.';
      if (level === 'help' && c.sum >= 10) return 'Look at ' + c.sum + '. The ones digit is the last digit.';
      return 'Not yet. Add the ' + c.place + '. ' + c.expr + ' = □' + (c.last || c.sum < 10 ? '' : '. Write the ones digit.');
    }
    if (misses >= 2) return 'The tens digit of ' + c.sum + ' is ' + c.tens + '. Type ' + c.tens + '.';
    return val === String(c.ones) ? 'The ones digit is already under the line. The tens digit goes up in the box.' : 'Look at ' + c.sum + '. The tens digit is the first digit.';
  }

  var api = { columns: columns, steps: steps, hint: hint, digitAt: digitAt };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else { window.MP = window.MP || {}; window.MP.adding = api; }
})();
