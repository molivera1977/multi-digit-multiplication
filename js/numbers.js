/* The four sizes, and how problems are picked. Pure: no page, no clock. */
(function () {
  'use strict';
  var SIZES = [
    { id: 'd21', label: '2-digit × 1-digit', say: '2 digit times 1 digit', example: '7 × 86', lowTop: 22, highTop: 99, lowBottom: 2, highBottom: 9 },
    { id: 'd31', label: '3-digit × 1-digit', say: '3 digit times 1 digit', example: '7 × 864', lowTop: 222, highTop: 999, lowBottom: 3, highBottom: 9 },
    { id: 'd41', label: '4-digit × 1-digit', say: '4 digit times 1 digit', example: '7 × 8,647', lowTop: 2222, highTop: 9999, lowBottom: 3, highBottom: 9 },
    { id: 'd22', label: '2-digit × 2-digit', say: '2 digit times 2 digit', example: '86 × 47', lowTop: 22, highTop: 99, lowBottom: 22, highBottom: 99 }
  ];
  var PLACE = ['ones', 'tens', 'hundreds', 'thousands', 'ten thousands'];

  function sizeOf(id) { return SIZES.filter(function (s) { return s.id === id; })[0] || null; }
  function fmt(n) { return Number(n).toLocaleString('en-US'); }
  function digitsOf(n) { return String(n).split('').map(Number); }
  function cap(s) { return s.charAt(0).toUpperCase() + s.slice(1); }
  /* 4,096 → the zeros at its end, as a number of zeros (400 → 2) */
  function zerosOf(n) { var m = /0*$/.exec(String(n)); return m ? m[0].length : 0; }
  /* 437 → [400, 30, 7], greatest first */
  function partsOf(n) {
    var d = digitsOf(n);
    return d.map(function (x, i) { return x * Math.pow(10, d.length - 1 - i); });
  }
  /* The problem written sideways, the way Mr. O's sheets print it: 7 × 864, 86 × 47 */
  function sideways(p) { return p.bottom < 10 ? p.bottom + ' × ' + fmt(p.top) : p.top + ' × ' + p.bottom; }
  function keyOf(p) { return p.top + 'x' + p.bottom; }

  function hasOnlyBigDigits(n) { return !/[01]/.test(String(n)); }   // no 0 or 1: every step is a real fact
  /* Rough work of a problem: bigger facts and more regrouping = harder. Used to put a set easiest first. */
  function difficulty(p) {
    var total = 0;
    digitsOf(p.bottom).slice().reverse().forEach(function (b) {
      var carry = 0;
      digitsOf(p.top).slice().reverse().forEach(function (t) {
        var v = t * b + carry;
        total += t * b + (v >= 10 ? 5 : 0);
        carry = Math.floor(v / 10);
      });
    });
    return total;
  }

  function between(low, high, random) { return low + Math.floor(random() * (high - low + 1)); }

  /* One problem of a size that a way accepts. avoid = { 'top x bottom': true } already seen this visit. */
  function pickOne(sizeId, accepts, options) {
    var size = sizeOf(sizeId), random = options.random || Math.random, avoid = options.avoid || {};
    for (var k = 0; k < 6000; k++) {
      var p = { top: between(size.lowTop, size.highTop, random), bottom: between(size.lowBottom, size.highBottom, random) };
      var fine = hasOnlyBigDigits(p.top) && hasOnlyBigDigits(p.bottom) && !avoid[keyOf(p)] &&
        !(options.isBanned && options.isBanned(p.top, p.bottom)) && accepts(p);
      if (fine) return p;
    }
    return null;
  }

  /* A set of problems, all different, easiest first */
  function pickSet(sizeId, count, accepts, options) {
    var seen = Object.assign({}, options.avoid), out = [];
    for (var i = 0; i < count; i++) {
      var p = pickOne(sizeId, accepts, Object.assign({}, options, { avoid: seen }));
      if (!p) p = pickOne(sizeId, accepts, Object.assign({}, options, { avoid: {} }));   // every one seen already: start over
      if (!p) break;
      seen = Object.assign({}, seen); seen[keyOf(p)] = true;
      out = out.concat([p]);
    }
    return out.slice().sort(function (x, y) { return difficulty(x) - difficulty(y); });
  }

  var api = { SIZES: SIZES, PLACE: PLACE, sizeOf: sizeOf, fmt: fmt, digitsOf: digitsOf, cap: cap, zerosOf: zerosOf, partsOf: partsOf,
    sideways: sideways, keyOf: keyOf, difficulty: difficulty, hasOnlyBigDigits: hasOnlyBigDigits, pickOne: pickOne, pickSet: pickSet };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else { window.MP = window.MP || {}; window.MP.numbers = api; }
})();
