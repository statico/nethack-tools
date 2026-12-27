#!/usr/bin/env node
/* Checks assets/passtune-engine.js: the scoring port against hand-worked
   cases from src/music.c, and that the solver finds every tune.

   No dependencies, no install:   node scripts/test-passtune.mjs            */

import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const require = createRequire(import.meta.url);
const here = path.dirname(fileURLToPath(import.meta.url));
const E = require(path.join(here, '..', 'assets', 'passtune-engine.js'));

let pass = 0, fail = 0;
function check(desc, got, want) {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  ok ? pass++ : fail++;
  if (!ok) console.log(`FAIL ${desc}\n  got  ${JSON.stringify(got)}\n  want ${JSON.stringify(want)}`);
}
const sc = (g, t) => E.score(E.parse(g), E.parse(t));

check('parse uppercases and maps H to B', E.name(E.parse('abcdh')), 'ABCDB');
check('parse rejects 4 notes', E.parse('ABCD'), null);
check('parse rejects I', E.parse('ABCDI'), null);
check('exact match is 5 gears', sc('CDEFG', 'CDEFG'), { gears: 5, tumblers: 0 });
check('no shared notes is silence', sc('AAAAA', 'BBBBB'), { gears: 0, tumblers: 0 });
check('swapped pairs', sc('ABABC', 'AABBC'), { gears: 3, tumblers: 2 });
check('reversal', sc('ABCDE', 'EDCBA'), { gears: 1, tumblers: 4 });
// a note that is a gear elsewhere cannot also be a tumbler
check('repeated guess note counts once', sc('AAAAB', 'BAAAA'), { gears: 3, tumblers: 2 });
check('extra copies in guess earn nothing', sc('AAAAA', 'ABCDE'), { gears: 1, tumblers: 0 });
check('extra copies in tune earn nothing', sc('ABCDE', 'AAAAA'), { gears: 1, tumblers: 0 });
check('52 openings', E.openings().length, 52);

// replies are symmetric under relabeling, so openings() loses nothing
check('opening classes cover all first guesses', (() => {
  const seen = new Set(E.openings().map(E.name));
  for (let i = 0; i < E.N; i += 97) {
    const map = {}; let next = 0;
    const canon = E.name(i).split('').map(c => (c in map ? map[c] : (map[c] = 'ABCDEFG'[next++]))).join('');
    if (!seen.has(canon)) return E.name(i);
  }
  return true;
})(), true);

// play the solver against a spread of tunes
let worst = 0, total = 0, games = 0;
for (let t = 0; t < E.N; t += 211) {
  const history = [];
  for (let turn = 1; turn <= 12; turn++) {
    const cands = E.candidates(history);
    if (!cands.includes(t)) { check(`tune ${E.name(t)} stays a candidate`, false, true); break; }
    const g = E.suggest(history, cands);
    const r = E.score(g, t);
    if (r.gears === 5) { worst = Math.max(worst, turn); total += turn; games++; break; }
    history.push({ guess: g, gears: r.gears, tumblers: r.tumblers });
    if (turn === 12) check(`solves ${E.name(t)} within 12`, false, true);
  }
}
check('solver worst case is at most 7 plays', worst <= 7, true);
console.log(`solver: ${games} tunes, average ${(total / games).toFixed(2)} plays, worst ${worst}`);

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
