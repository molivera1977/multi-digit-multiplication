/* AREA MODELS, drawn the way Mr. O draws them.
   1-digit (his 5.2/5.3 board): the big number's parts across the top, greatest first, the 1-digit number down the left.
   2-digit (his 8.3 board): the first number's tens and ones across the top, the second number's down the left; "top × side" in each
   box; the four parts added ACROSS the rows (200, 80, 60, 24). The parts drop into the adding by themselves. */
(function () {
  'use strict';
  var inNode = typeof require !== 'undefined';
  var N = inNode ? require('./numbers.js') : window.MP.numbers;
  var G = inNode ? require('./grid.js') : window.MP.grid;
  var A = inNode ? require('./adding.js') : window.MP.adding;

  function model(p) {
    var tops = N.partsOf(p.top), sides = N.partsOf(p.bottom), answer = p.top * p.bottom, W = String(answer).length, boxes = [];
    sides.forEach(function (s, r) {
      tops.forEach(function (t, c) {
        boxes.push({ r: r, c: c, top: t, side: s, prod: t * s, id: 'b' + (r * tops.length + c), zeros: N.zerosOf(t) + N.zerosOf(s),
          fact: Number(String(t).charAt(0)) * Number(String(s).charAt(0)),
          label: p.bottom < 10 ? s + ' × ' + N.fmt(t) : t + ' × ' + s });
      });
    });
    return { way: 'area', p: p, answer: answer, W: W, tops: tops, sides: sides, boxes: boxes,
      cols: A.columns(boxes.map(function (b) { return b.prod; }), W), stages: ['Parts', 'Boxes', 'Add'] };
  }
  function accepts(p) {
    return model(p).cols.some(function (c) { return !c.last && c.tens > 0; });
  }

  function typed(id, len, label, cls) {
    return '<input class="num ' + cls + '" id="' + id + '" inputmode="numeric" maxlength="' + (len + 2) + '" autocomplete="off" aria-label="' + label + '" disabled>';
  }
  function sideCell(id, value, level, label) {
    return level === 'help' ? '<span class="part" id="' + id + '">' + N.fmt(value) + '</span>' : typed(id, String(value).length, label, 'part-in');
  }

  function view(m, level) {
    var weight = { 1: 1, 2: 1.25, 3: 1.4, 4: 1.55 };
    var cols = m.tops.map(function (t) { return 'minmax(0,' + weight[String(t).length] + 'fr)'; }).join(' ');
    var h = '<span></span>';
    m.tops.forEach(function (t, c) { h += '<span class="top">' + sideCell('top' + c, t, level, 'top part ' + (c + 1)) + '</span>'; });
    m.sides.forEach(function (s, r) {
      h += '<span class="sidep">' + (m.sides.length === 1 ? '<span class="part" id="side0">' + s + '</span>' : sideCell('side' + r, s, level, 'side part ' + (r + 1))) + '</span>';
      m.boxes.filter(function (b) { return b.r === r; }).forEach(function (b) {
        h += '<span class="abox" id="' + b.id + 'wrap">' + (level === 'help' ? '<span class="alabel">' + b.label + '</span>' : '') +
          typed(b.id, String(b.prod).length, 'box: ' + b.label.replace('×', 'times'), 'area-in') + '</span>';
      });
    });
    var rows = m.boxes.length, W = m.W, end = W + 2, g = G.addCarries(1, W);
    m.boxes.forEach(function (b, i) {
      if (i === rows - 1) g += G.op(2 + i, '+');
      for (var p = 0; p < W; p++) g += G.at(2 + i, p + 2, '<span class="dg fill" id="a' + i + 'c' + p + '"></span>');
    });
    g += G.rule(2 + rows, end) + G.answer(3 + rows, W) + G.ring(3 + rows, end);
    var heights = ['1.05em'].concat(m.boxes.map(function () { return '1.1em'; }), ['.25em', '1.3em']);
    return '<div class="area-wrap' + (m.sides.length > 1 ? ' two' : '') + '"><div class="problem-line">' + N.sideways(m.p) + '</div><div class="area" style="grid-template-columns:auto ' + cols + '">' + h + '</div>' +
      G.frame('stack', W, heights, g, 'adding the parts of ' + N.sideways(m.p)) + '</div>';
  }

  function partTasks(m, which, value, parts, prefix) {
    return parts.map(function (v, i) {
      var place = N.PLACE[String(v).length - 1];
      return { kind: 'part', stage: 0, expect: String(v), cell: prefix + i, v: v, place: place, value: value, what: 'the ' + place + ' part of ' + N.fmt(value),
        dir: (i === 0 ? 'Break apart the ' + (which === 'on the top' ? 'top' : 'side') + ' number. ' : '') + 'Type the ' + place + ' part ' + which + '.' };
    });
  }
  function tasks(m, level) {
    var out = [];
    if (level === 'own') {
      out = partTasks(m, 'on the top', m.p.top, m.tops, 'top');
      if (m.sides.length > 1) out = out.concat(partTasks(m, 'on the side', m.p.bottom, m.sides, 'side'));
    }
    m.boxes.forEach(function (b, i) {
      out.push({ kind: 'abox', b: b, stage: 1, expect: String(b.prod), cell: b.id, hl: ['top' + b.c, 'side' + b.r], fills: i, what: b.label,
        dir: level === 'help' ? (i === 0 ? 'Multiply to fill in each box. ' : 'Next box. ') + b.label + ' = □'
          : (i === 0 ? 'Multiply to fill in each box. ' : 'Next box. ') + 'Multiply the top part by the side part.' });
    });
    return out.concat(A.steps(m.cols, level, 2, function (i, p) { return 'a' + i + 'c' + p; }));
  }

  function hint(m, t, val, misses, level) {
    if (t.c) return A.hint(t, val, misses, level);
    if (t.kind === 'part') {
      if (misses >= 2) return 'The ' + t.place + ' part is ' + N.fmt(t.v) + '. Type ' + t.v + '.';
      var d = String(t.v).charAt(0);
      if (t.v >= 10 && val === d) return d + ' is the digit. But it is ' + d + ' ' + t.place + '. What is ' + d + ' ' + t.place + ' worth?';
      return 'Not yet. Look at the ' + t.place + ' digit. What is it worth?';
    }
    var b = t.b, zeros = b.zeros === 1 ? 'the zero' : 'the ' + b.zeros + ' zeros', one = String(b.top).charAt(0), two = String(b.side).charAt(0);
    var fact = m.p.bottom < 10 ? two + ' × ' + one : one + ' × ' + two;
    if (misses >= 2) return b.label + ' = ' + N.fmt(b.prod) + '. Type ' + b.prod + '.';
    if (val === String(b.top + b.side)) return 'That is plus. Each box is times: ' + b.label + ' = □';
    if (b.zeros === 0) return 'Not yet. Try ' + b.label + ' again.';
    if (val === String(b.fact)) return 'You did ' + fact + ' = ' + b.fact + '. Now put ' + zeros + ' back: ' + b.label + ' = □';
    if (val.replace(/0+$/, '') === String(b.fact).replace(/0+$/, '')) return 'The fact is right. Count the zeros in ' + b.label + '. Put back ' + zeros + '.';
    return 'Cover ' + zeros + ': ' + fact + ' = □. Then put ' + zeros + ' back.';
  }

  var api = { id: 'area', label: 'Area Model', say: 'area model', icon: '🟦', accepts: accepts, model: model, view: view, tasks: tasks, hint: hint };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else { window.MP = window.MP || {}; window.MP.ways = Object.assign(window.MP.ways || {}, { area: api }); }
})();
