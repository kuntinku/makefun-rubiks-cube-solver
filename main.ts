// Rubik's Cube solver for make.fun — "Build the best Rubik's Cube solver, 6 December 2026".
// Approach: Herbert Kociemba's two-phase algorithm as cubejs 1.3.2 implements it
// (twophase.mjs / cube.mjs, MIT, see NOTICE), run in BOTH directions and keep the
// shorter solution:
//   - forward: solve the scrambled cube directly;
//   - inverse: solve the inverse cube, then invert that solution (reverse order,
//     invert each move). The inverse is a different cube for the two-phase search
//     (different phase-1 / phase-2 coordinates), so it often finds a shorter
//     solution than the forward search for the same node budget.
// Each direction gets a fixed node budget (10,000,000 search nodes), never the
// clock, so the two runs are deterministic and byte-identical. If both searches
// somehow find nothing (not seen at this budget on the practice set), fall back
// to the house baseline's first solution of at most 22 moves, so every instance
// is always answered with a valid solving sequence.
// Node budget: 10M nodes/direction/cube ≈ 0.85s/cube locally, ≈ 9s for 10 cubes
// plus ~1s table init — well inside the 60s wall budget.
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Cube, moveName } from './cube.mjs';
import { initTables, solve } from './twophase.mjs';

const NODES_PER_DIRECTION = 10000000;
const MAX_LENGTH = 22;

const I = process.env.MAKEFUN_INPUT_DIR ?? '/input';
const O = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

function inverseCube(cube) {
  const inv = new Cube();
  for (let i = 0; i < 8; i++) {
    inv.cp[cube.cp[i]] = i;
    inv.co[cube.cp[i]] = (3 - cube.co[i]) % 3;
  }
  for (let i = 0; i < 12; i++) {
    inv.ep[cube.ep[i]] = i;
    inv.eo[cube.ep[i]] = cube.eo[i];
  }
  return inv;
}

function invertMoves(moves) {
  return moves
    .slice()
    .reverse()
    .map((m) => {
      const face = (m / 3) | 0;
      const power = m % 3;
      return face * 3 + (power === 0 ? 2 : power === 1 ? 1 : 0);
    });
}

initTables();
for (const id of readdirSync(I).sort()) {
  const cube = Cube.fromFacelets(readFileSync(join(I, id, 'cube.txt'), 'utf8').trim());
  if (cube === null) throw new Error(`${id}/cube.txt names no cube`);
  const forward = solve(cube, { maxLength: MAX_LENGTH, nodes: NODES_PER_DIRECTION, first: false });
  const inverse = solve(inverseCube(cube), { maxLength: MAX_LENGTH, nodes: NODES_PER_DIRECTION, first: false });
  let best = forward.moves;
  if (inverse.moves !== null) {
    const back = invertMoves(inverse.moves);
    if (best === null || back.length < best.length) best = back;
  }
  if (best === null) {
    const fallback = solve(cube, { maxLength: MAX_LENGTH, first: true });
    best = fallback.moves ?? [];
  }
  mkdirSync(join(O, id), { recursive: true });
  writeFileSync(join(O, id, 'solution.txt'), best.map(moveName).join(' ') + '\n');
}
