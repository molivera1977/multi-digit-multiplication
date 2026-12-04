const test = require('node:test');
const assert = require('node:assert');
const A = require('../js/assign.js');

const row = (extra = {}) => ({ name: 'Kid, A #100', sessionId: 'MA-1-1', form: '3-digit × 1-digit · The Short Way · Get 3 right · With helpers · Stop after 6 tries', score: 100, correct: 100, total: 0, done: false, ...extra });

test('a row is read: size, way, level, goal, limit; the score in Correct means 0 right', () => {
  const a = A.parse(row(), 'Kid, A');
  assert.equal(a.size, 'd31'); assert.equal(a.way, 'short'); assert.equal(a.level, 'help'); assert.equal(a.goal, 3); assert.equal(a.limit, 6);
  assert.equal(a.right, 0); assert.equal(a.order, 100);
  assert.equal(A.formOf(a), row().form);
  assert.equal(A.parse(row({ correct: 2, total: 4 }), 'Kid, A').right, 2);
});
test('someone else’s, taken away or unreadable rows never lock a student out', () => {
  for (const bad of [row({ name: 'Kid, B #100' }), row({ name: 'Kid, A' }), row({ form: 'None' }), row({ form: '5-digit × 1-digit · The Short Way · Get 3 right · With helpers' }),
    row({ form: '3-digit × 1-digit · Magic · Get 3 right · With helpers' }), row({ form: '3-digit × 1-digit · Area Model · Get 0 right · With helpers' }),
    row({ form: '3-digit × 1-digit · Area Model · Get 3 right · Sometimes' }), row({ form: '3-digit × 1-digit · Area Model · Get 3 right · On my own · Stop soon' }), row({ sessionId: '' }), null, {}]) assert.equal(A.parse(bad, 'Kid, A'), null);
});
test('every size, way and level has a form that reads back the same', () => {
  const N = require('../js/numbers.js');
  for (const s of N.SIZES) for (const w of Object.keys(A.WAY_IDS)) for (const l of Object.keys(A.LEVELS)) {
    const form = `${s.label} · ${w} · Get 5 right · ${l} · Stop after 10 tries`, a = A.parse(row({ form }), 'Kid, A');
    assert.ok(a, form); assert.equal(A.formOf(a), form); assert.equal(a.size, s.id);
  }
});
test('the list is in order: front (minus) first, then the order given; done ones are skipped', () => {
  const rows = [row({ name: 'Kid, A #300', sessionId: 'c' }), row({ name: 'Kid, A #-400', sessionId: 'a' }), row({ name: 'Kid, A #200', sessionId: 'b', done: true })];
  const list = A.listOf(rows, 'Kid, A', []);
  assert.deepEqual(list.map(a => a.id), ['a', 'b', 'c']);
  assert.equal(A.firstOpen(list).id, 'a');
  assert.equal(A.firstOpen(list.slice(1)).id, 'c');
  assert.equal(A.firstOpen([]), null);
});
test('finishing: the goal, or the try limit; a wrong problem never takes one away', () => {
  let a = A.parse(row(), 'Kid, A');
  const before = JSON.stringify(a);
  const wrong = { ok: false, missed: [{ what: '7 × 6', typed: '41' }] }, right = { ok: true, missed: [] };
  let b = A.withResult(a, wrong, '7 × 864', 30);
  assert.equal(JSON.stringify(a), before, 'the old one is not changed');
  assert.equal(b.right, 0); assert.equal(b.answered, 1); assert.deepEqual(b.missed, ['7 × 864: 7 × 6 (41)']);
  for (let i = 0; i < 3; i++) b = A.withResult(b, right, 'x', 60);
  assert.ok(A.finished(b)); assert.ok(!A.stopped(b));
  let c = a;
  for (let i = 0; i < 6; i++) c = A.withResult(c, wrong, 'x', 60);
  assert.ok(A.stopped(c)); assert.ok(A.finished(c));
});
test('this device’s copy and the sheet: the most progress wins; another assignment’s copy is ignored', () => {
  const sheet = A.parse(row({ correct: 1, total: 2 }), 'Kid, A');
  const m = A.merge(sheet, { ...sheet, right: 2, answered: 3, missed: ['m'] });
  assert.equal(m.right, 2); assert.equal(m.answered, 3); assert.deepEqual(m.missed, ['m']);
  assert.equal(A.merge(sheet, { ...sheet, id: 'other', right: 9 }).right, 1);
});
