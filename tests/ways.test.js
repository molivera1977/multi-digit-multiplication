const test = require('node:test');
const assert = require('node:assert');
const N = require('../js/numbers.js');
const A = require('../js/adding.js');
const banned = require('../js/banned.js');
const WAYS = [require('../js/way-short.js'), require('../js/way-partial.js'), require('../js/way-area.js')];
const LEVELS = ['help', 'own'];

/* a repeatable random */
function rng(seed) { let s = seed; return () => { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296; }; }

/* Solve a problem by typing what each step expects, writing into a map of box ids; read the answer back out of the boxes. */
function play(way, p, level) {
  const m = way.model(p), tasks = way.tasks(m, level), html = way.view(m, level), wrote = {};
  const ids = new Set([...html.matchAll(/id="([^"]+)"/g)].map(x => x[1]));
  tasks.forEach(t => {
    (t.boxes || []).forEach((id, i) => { assert.ok(ids.has(id), `${way.id} ${N.keyOf(p)} ${level}: no box ${id}`); assert.ok(!(id in wrote), `box ${id} used twice`); wrote[id] = t.expect[i]; });
    if (t.row) assert.ok(ids.has(t.row + 'in'), 'no row ' + t.row);
    if (t.cell) assert.ok(ids.has(t.cell), 'no cell ' + t.cell);
    if (t.boxes) assert.equal(t.boxes.length, t.expect.length, `${t.kind}: one box per digit`);
    (t.hl || []).forEach(id => assert.ok(ids.has(id), `${way.id} ${N.keyOf(p)} ${level} ${t.kind}: highlight ${id} is not on the page`));
    assert.ok(t.dir && t.expect && Number.isInteger(t.stage) && t.stage < m.stages.length, 'step complete: ' + JSON.stringify(t));
    assert.ok(t.what, 'every step can be named on the dashboard: ' + t.kind);
  });
  return { m, tasks, ids, wrote, answer: Number(Array.from({ length: m.W }, (_, k) => wrote['w' + k] ?? 'x').join('')) };
}

test('the sizes make the numbers they say', () => {
  const opts = { random: rng(1), isBanned: banned.isBanned };
  for (const size of N.SIZES) for (const way of WAYS) for (let k = 0; k < 60; k++) {
    const p = N.pickOne(size.id, way.accepts, opts);
    assert.ok(p, `${size.id} ${way.id}: no problem found`);
    assert.equal(String(p.top).length, Number(size.id[1]));
    assert.equal(String(p.bottom).length, Number(size.id[2]));
    assert.doesNotMatch(`${p.top}${p.bottom}`, /[01]/);
    assert.ok(!banned.isBanned(p.top, p.bottom), 'used already: ' + N.keyOf(p));
    assert.ok(way.accepts(p));
  }
});

test('every way, size and level ends at the right answer, with every box on the page used once', () => {
  let seen = 0;
  for (const size of N.SIZES) for (const way of WAYS) for (const level of LEVELS) {
    const random = rng(7 + seen);
    for (let k = 0; k < 150; k++) {
      const p = N.pickOne(size.id, way.accepts, { random });
      const r = play(way, p, level);
      assert.equal(r.answer, p.top * p.bottom, `${way.id} ${level} ${N.keyOf(p)}`);
      const unused = [...r.ids].filter(id => /^(w|c\d_|r\d+b)\d+$/.test(id) && !(id in r.wrote));
      const hidden = new Set([...way.view(r.m, level).matchAll(/class="box [^"]*hide[^"]*" id="([^"]+)"/g)].map(x => x[1]));
      assert.deepEqual(unused.filter(id => !hidden.has(id)), [], `${way.id} ${level} ${N.keyOf(p)}: a box nobody fills`);
      seen++;
    }
  }
  assert.equal(seen, 4 * 3 * 2 * 150);
});

test('EVERY 2-digit problem and the whole 2 × 2 table end right (not only the random ones)', () => {
  let n = 0;
  for (let top = 22; top <= 99; top++) for (let bottom = 2; bottom <= 99; bottom++) {
    if (bottom > 9 && bottom < 22) continue;
    const p = { top, bottom };
    if (!N.hasOnlyBigDigits(top) || !N.hasOnlyBigDigits(bottom)) continue;
    for (const way of WAYS) if (way.accepts(p)) for (const level of LEVELS) { assert.equal(play(way, p, level).answer, top * bottom); n++; }
  }
  assert.ok(n > 10000, 'checked ' + n);
});

test('the parts of each way add up, worked out separately', () => {
  const p = { top: 437, bottom: 6 };
  assert.deepEqual(WAYS[1].model(p).rows.map(r => r.prod), [42, 180, 2400]);                  // ones first
  assert.deepEqual(WAYS[2].model(p).boxes.map(b => b.prod), [2400, 180, 42]);                 // greatest first
  const q = { top: 86, bottom: 47 };
  assert.deepEqual(WAYS[0].model(q).rows, [602, 3440]);
  assert.deepEqual(WAYS[1].model(q).rows.map(r => r.prod), [42, 560, 240, 3200]);            // ones first: 7 × 6, 7 × 80, then 40 × 6, 40 × 80
  assert.deepEqual(WAYS[2].model(q).boxes.map(b => b.prod), [3200, 240, 560, 42]);            // across the rows
  assert.deepEqual(WAYS[2].model(q).boxes.map(b => b.label), ['80 × 40', '6 × 40', '80 × 7', '6 × 7']);
});

test('the short way: regrouped numbers for a known problem', () => {
  const m = WAYS[0].model({ top: 437, bottom: 6 });
  assert.deepEqual(m.passes[0].map(s => [s.sum, s.ones, s.tens]), [[42, 2, 4], [22, 2, 2], [26, 6, 2]]);
  const two = WAYS[0].tasks(WAYS[0].model({ top: 67, bottom: 48 }), 'own');
  assert.ok(two.some(t => t.kind === 'zero' && t.expect === '0'));
});

test('a set is easiest first, with no problem twice and none seen before', () => {
  for (const size of N.SIZES) for (const way of WAYS) {
    const random = rng(99), avoid = {};
    for (let s = 0; s < 6; s++) {
      const set = N.pickSet(size.id, 5, way.accepts, { random, avoid, isBanned: banned.isBanned });
      assert.equal(set.length, 5);
      assert.equal(new Set(set.map(N.keyOf)).size, 5);
      set.forEach(p => { assert.ok(!avoid[N.keyOf(p)]); avoid[N.keyOf(p)] = true; });
      const d = set.map(N.difficulty);
      assert.deepEqual(d, d.slice().sort((x, y) => x - y));
    }
  }
});

test('a set still comes when every problem was already seen', () => {
  const all = {};
  for (let t = 22; t < 100; t++) for (let b = 2; b < 10; b++) all[`${t}x${b}`] = true;
  assert.equal(N.pickSet('d21', 5, WAYS[0].accepts, { random: rng(3), avoid: all }).length, 5);
});

test('there are plenty of unused problems for every size and way', () => {
  const pool = {};
  for (const size of N.SIZES) for (const way of WAYS) {
    let n = 0;
    for (let top = size.lowTop; top <= size.highTop; top += size.id === 'd41' ? 7 : 1) for (let b = size.lowBottom; b <= size.highBottom; b++) {
      if (N.hasOnlyBigDigits(top) && N.hasOnlyBigDigits(b) && !banned.isBanned(top, b) && way.accepts({ top, bottom: b })) n++;
    }
    pool[`${size.id} ${way.id}`] = n;
    assert.ok(n >= 60, `${size.id} ${way.id}: only ${n}`);
  }
  console.log(pool);
});

test('hints: the planted mistakes each get their own words, and the 2nd miss shows the number', () => {
  const [S, P, R] = WAYS, p = { top: 437, bottom: 6 };
  const hintOf = (way, prob, level, pick, val, n = 1) => { const m = way.model(prob), t = way.tasks(m, level).find(pick); return way.hint(m, t, val, n, level); };
  assert.match(hintOf(S, p, 'help', t => t.kind === 'add', '18'), /forget the regrouped 4/);
  assert.match(hintOf(S, p, 'help', t => t.kind === 'write', '4'), /That is the tens digit/);
  assert.match(hintOf(S, p, 'own', t => t.kind === 'write' && t.s.carryIn, '8'), /Did you add the regrouped 4/);
  assert.match(hintOf(S, p, 'own', t => t.kind === 'writeAll', '24'), /Did you add the regrouped 2/);
  assert.match(hintOf(S, p, 'help', t => t.kind === 'carry', '2'), /tens digit goes up in the box/);
  assert.match(hintOf(S, { top: 67, bottom: 48 }, 'own', t => t.kind === 'zero', '2'), /Write 0 first/);
  assert.match(hintOf(P, p, 'own', t => t.r && t.r.zeros === 1, '18'), /put the zero back: 6 × 30/);
  assert.match(hintOf(P, p, 'help', t => t.r && t.r.zeros === 2, '240'), /Count the zeros/);
  assert.match(hintOf(P, p, 'help', t => t.r && t.r.zeros === 2, '250'), /Cover the 2 zeros/);
  assert.match(hintOf(R, p, 'own', t => t.kind === 'part', '4'), /4 is the digit/);
  assert.match(hintOf(R, p, 'help', t => t.kind === 'abox', '24'), /put the 2 zeros back/);
  assert.match(hintOf(R, p, 'help', t => t.kind === 'abox', '406'), /That is plus/);
  assert.match(hintOf(R, { top: 86, bottom: 47 }, 'help', t => t.kind === 'abox', '32'), /put the 2 zeros back: 80 × 40/);
  for (const way of WAYS) for (const prob of [p, { top: 67, bottom: 48 }, { top: 48, bottom: 7 }, { top: 6483, bottom: 7 }]) for (const level of LEVELS) {
    const m = way.model(prob);
    way.tasks(m, level).forEach(t => {
      const second = way.hint(m, t, '1', 2, level);
      assert.match(second.replace(/,/g, ''), new RegExp(`Type ${t.expect}\\.`), `${way.id} ${level} ${t.kind}: ${second}`);
      const first = way.hint(m, t, '1', 1, level);
      assert.doesNotMatch(first, /undefined|NaN|null/);
      assert.doesNotMatch(t.dir + second, /undefined|NaN|null/);
    });
  }
});

test('the first hint never gives the number away when the step is a fact or a product', () => {
  for (const way of WAYS) for (const prob of [{ top: 437, bottom: 6 }, { top: 67, bottom: 48 }]) for (const level of LEVELS) {
    const m = way.model(prob);
    way.tasks(m, level).filter(t => ['fact', 'row', 'abox', 'asum', 'add'].includes(t.kind)).forEach(t => {
      const words = way.hint(m, t, '1', 1, level).replace(/,/g, '').split(/[^0-9]+/);
      assert.ok(!words.includes(t.expect) || t.expect.length === 1, `${way.id} ${level} ${t.kind} gives ${t.expect}: ${way.hint(m, t, '1', 1, level)}`);
    });
  }
});

test('columns: adding is right for rows of different lengths', () => {
  const cols = A.columns([42, 180, 2400], 4);
  assert.deepEqual(cols.map(c => c.sum), [2, 12, 6, 2]);
  assert.equal(A.digitAt(42, 0, 4), null);
  assert.equal(A.digitAt(42, 3, 4), 2);
});

test('used problems are refused in either order', () => {
  for (const [a, b] of [[3, 467], [25, 14], [14, 25], [6, 8732]]) assert.ok(banned.isBanned(a, b), `${a} × ${b} is on the 12-3 sheet`);
  assert.ok(banned.count > 1000);
});

test('the page shows no used problem in the clear', () => {
  const fs = require('fs'), path = require('path');
  const list = JSON.parse(fs.readFileSync(path.join(__dirname, '../tools/banned_pairs.json')));
  assert.ok(list.every(k => { const [a, b] = k.split('x').map(Number); return banned.isBanned(a, b); }));
});

test('labels on the menu use unused numbers too', () => {
  N.SIZES.forEach(s => { const [a, b] = s.example.replace(/,/g, '').split(' × ').map(Number); assert.ok(!banned.isBanned(a, b), s.example); });
});

test('the short way: every step regroups, and the first product never ends in 0 (his 5.5 and 8.5 rules)', () => {
  for (const size of N.SIZES) {
    const random = rng(5);
    for (let k = 0; k < 200; k++) {
      const p = N.pickOne(size.id, WAYS[0].accepts, { random });
      N.digitsOf(p.bottom).forEach(b => assert.notEqual((p.top % 10) * b % 10, 0, N.keyOf(p)));
      WAYS[0].model(p).passes.forEach(pass => pass.forEach(s => { if (!s.last) assert.ok(s.tens > 0, N.keyOf(p)); }));
    }
  }
  assert.ok(!WAYS[0].accepts({ top: 245, bottom: 4 }), '4 × 5 = 20 ends in 0');
  assert.ok(!WAYS[0].accepts({ top: 432, bottom: 3 }), '3 × 2 does not regroup');
});

test('a set never asks the same problem twice, even when the dice repeat', () => {
  const base = rng(11);
  let buffer = [], n = 0;   // every pair of throws comes up twice in a row
  const random = () => { if (n % 4 < 2) { const v = base(); buffer[n % 4] = v; n++; return v; } return buffer[(n++ % 4) - 2]; };
  const set = N.pickSet('d31', 5, () => true, { random });
  assert.equal(new Set(set.map(N.keyOf)).size, 5);
});
