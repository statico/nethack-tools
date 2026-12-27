/* ==========================================================================
   passtune-engine.js — Castle drawbridge passtune solver. Pure logic, zero
   DOM access.

   The tune is 5 notes, each 'A' + rn2(7) (src/dungeon.c init_castle_tune),
   so there are 7^5 = 16807 possible tunes. A wrong tune played next to the
   drawbridge reports gears (right note, right place) and tumblers (right
   note, wrong place). score() is a direct port of the loop in
   do_play_instrument(), src/music.c, which is the same in 3.6, 3.7, 5.0.0
   and 5.0.1. It is a single left-to-right pass, so it is ported as written
   rather than replaced by the textbook Mastermind formula.

   Loadable as a plain <script> (defines window.PasstuneEngine) or via
   require() from node for scripts/test-passtune.mjs.
   ========================================================================== */
var PasstuneEngine = (function () {
  'use strict';

  var NOTES = 'ABCDEFG';
  var N = 16807;

  /* every tune as digits 0..6, 5 per tune, in lexical order (AAAAA first) */
  var TUNES = new Uint8Array(N * 5);
  for (var i = 0; i < N; i++) {
    for (var p = 4, v = i; p >= 0; p--, v = (v / 7) | 0) TUNES[i * 5 + p] = v % 7;
  }

  function name(idx) {
    var s = '';
    for (var p = 0; p < 5; p++) s += NOTES[TUNES[idx * 5 + p]];
    return s;
  }

  /* "abcdh" -> "ABCDB" like the game does; null if not 5 notes A-G */
  function parse(text) {
    var s = String(text).toUpperCase().replace(/H/g, 'B').replace(/\s+/g, '');
    if (!/^[A-G]{5}$/.test(s)) return null;
    var idx = 0;
    for (var p = 0; p < 5; p++) idx = idx * 7 + NOTES.indexOf(s[p]);
    return idx;
  }

  /* src/music.c do_play_instrument(): buf is the guess, tune the answer */
  function scoreDigits(buf, bo, tune, to) {
    var gears = 0, tumblers = 0, matched = 0; // matched: bitmask of tune slots
    for (var x = 0; x < 5; x++) {
      if (buf[bo + x] === tune[to + x]) {
        gears++;
        matched |= 1 << x;
      } else {
        for (var y = 0; y < 5; y++) {
          if (!(matched & (1 << y)) && buf[bo + x] === tune[to + y]
              && buf[bo + y] !== tune[to + y]) {
            tumblers++;
            matched |= 1 << y;
            break;
          }
        }
      }
    }
    return gears * 6 + tumblers; // 0..30, one key per possible reply
  }

  function score(guessIdx, tuneIdx) {
    var k = scoreDigits(TUNES, guessIdx * 5, TUNES, tuneIdx * 5);
    return { gears: (k / 6) | 0, tumblers: k % 6 };
  }

  /* history: [{guess: idx, gears, tumblers}] -> indices still possible */
  function candidates(history) {
    var out = [];
    for (var t = 0; t < N; t++) {
      var ok = true;
      for (var h = 0; h < history.length && ok; h++) {
        var g = history[h];
        ok = scoreDigits(TUNES, g.guess * 5, TUNES, t * 5) === g.gears * 6 + g.tumblers;
      }
      if (ok) out.push(t);
    }
    return out;
  }

  /* Opening guesses up to relabeling of notes: AAAAA, AAAAB, AAABA, ...
     (restricted growth strings, 52 of them). Every other first guess
     scores the same as one of these. */
  function openings() {
    var out = [];
    (function rec(prefix, max) {
      if (prefix.length === 5) {
        var idx = 0;
        for (var p = 0; p < 5; p++) idx = idx * 7 + prefix[p];
        out.push(idx);
        return;
      }
      for (var c = 0; c <= max + 1 && c < 7; c++) rec(prefix.concat(c), Math.max(max, c));
    })([], -1);
    return out;
  }

  /* expected number of tunes left after playing guess: sum(size^2)/n */
  function cost(guess, cands, counts) {
    counts.fill(0);
    for (var i = 0; i < cands.length; i++) {
      counts[scoreDigits(TUNES, guess * 5, TUNES, cands[i] * 5)]++;
    }
    var s = 0;
    for (var k = 0; k < 31; k++) s += counts[k] * counts[k];
    return s / cands.length;
  }

  /* The next tune to play: the one that leaves the fewest tunes on
     average, preferring one that could itself be the answer. */
  function suggest(history, cands) {
    if (!cands.length) return null;
    if (cands.length <= 2) return cands[0];
    var pool;
    if (!history.length) pool = openings();
    else if (cands.length * N <= 25e6) pool = null; // try every tune
    else {
      // big candidate set: sample the candidates themselves
      pool = [];
      var step = cands.length / 1500;
      for (var j = 0; j < 1500; j++) pool.push(cands[Math.floor(j * step)]);
    }
    var isCand = new Uint8Array(N);
    for (var c = 0; c < cands.length; c++) isCand[cands[c]] = 1;
    var counts = new Int32Array(31);
    var best = -1, bestCost = Infinity, size = pool ? pool.length : N;
    for (var i = 0; i < size; i++) {
      var g = pool ? pool[i] : i;
      var cst = cost(g, cands, counts) - (isCand[g] ? 1e-9 : 0);
      if (cst < bestCost) { bestCost = cst; best = g; }
    }
    return best;
  }

  return {
    N: N,
    name: name,
    parse: parse,
    score: score,
    candidates: candidates,
    openings: openings,
    suggest: suggest
  };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = PasstuneEngine;
if (typeof window !== 'undefined') window.PasstuneEngine = PasstuneEngine;
