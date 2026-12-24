(function (root) {
  "use strict";
  const rows = 5, cols = 4;
  const FULL = (1 << (rows * cols)) - 1;
  // A dot is outside a piece. H is an opening, T a tail, and # solid grass.
  // The two beavers on A have separate tails pointing into the same cell.
  const pieces = {
    A: ["TH", "H."], B: ["#H", ".T"], C: ["HT"], D: ["T#", "H."],
    E: ["#T", ".H"], F: [".#", "TH"], G: ["#.", "TH"]
  };
  const names = Object.keys(pieces);
  const puzzles = [
    ["0110", "1010", "0010", "1000", "1010"],
    ["1001", "0111", "0000", "1101", "0000"],
    ["0110", "1010", "0010", "1001", "1000"],
    ["0010", "1100", "1010", "0110", "1000"],
    ["1010", "0010", "0100", "1010", "1010"]
  ].map(lines => [...lines.join("")].reduce((mask, v, i) => mask | (Number(v) << i), 0));
  const bit = (r, c) => 1 << (r * cols + c);
  const intersects = (a, b) => (a & b) !== 0;
  const count = n => {
    let total = 0;
    while (n) { n &= n - 1; total++; }
    return total;
  };

  function rotate(matrix) {
    return [...matrix[0]].map((_, c) => matrix.map(row => row[c]).reverse().join(""));
  }

  function orientations(shape) {
    const variants = [];
    for (let t = 0; t < 4; t++) {
      const cells = [];
      shape.forEach((line, y) => [...line].forEach((role, x) => {
        if (role !== ".") cells.push({ y, x, role });
      }));
      const anchor = cells.find(cell => cell.role === "H");
      const offsets = cells.map(({ y, x, role }) =>
        ({ dy: y - anchor.y, dx: x - anchor.x, role }));
      variants.push({ shape, anchor, offsets });
      shape = rotate(shape);
    }
    return variants;
  }

  const variants = Object.fromEntries(names.map(name => [name, orientations(pieces[name])]));
  function makePlacement(name, turn, cell) {
    const row = Math.floor(cell / cols), col = cell % cols;
    let footprint = 0, holes = 0;
    const cells = [];
    for (const {dy, dx, role} of variants[name][turn].offsets) {
      const r = row + dy, c = col + dx;
      if (r < 0 || c < 0 || r >= rows || c >= cols) return null;
      const index = r * cols + c;
      footprint |= bit(r, c);
      if (role === "H") holes |= bit(r, c);
      cells.push({index, role});
    }
    return { name, turn, cell, footprint, holes, cells };
  }

  const placements = {};
  for (const name of names) {
    placements[name] = variants[name].map((_, t) =>
      Array.from({length: rows * cols}, (_, cell) => makePlacement(name, t, cell)));
  }
  const fits = (p, target) => p && (p.footprint & target) === p.holes;
  const covered = board => board.reduce((mask, p) => mask | p.footprint, 0);

  // One bit per anchor on the 5 by 4 board. Each test narrows the previous mask.
  function masks(name, turn, target, board) {
    const used = covered(board);
    let inside = 0, matching = 0, free = 0;
    placements[name][turn].forEach((p, i) => {
      if (!p) return;
      inside |= 1 << i;
      if (!fits(p, target)) return;
      matching |= 1 << i;
      if (!intersects(p.footprint, used)) free |= 1 << i;
    });
    return { inside, matching, free };
  }

  function solve(target, board = []) {
    let used = 0;
    const remaining = new Set(names);
    for (const p of board) {
      if (!fits(p, target) || !remaining.delete(p.name) || intersects(used, p.footprint)) return null;
      used |= p.footprint;
    }
    const pool = [...remaining].map(name => placements[name].flat().filter(p => fits(p, target)));
    // Choose the piece with the fewest legal moves and backtrack if it gets stuck.
    function complete(occupied, groups) {
      if (!groups.length) return occupied === FULL ? [] : null;
      const available = groups.map(g => g.filter(p => !intersects(occupied, p.footprint)));
      available.sort((a, b) => a.length - b.length);
      const [smallest, ...rest] = available;
      for (const p of smallest) {
        const solution = complete(occupied | p.footprint, rest);
        if (solution) return [p, ...solution];
      }
      return null;
    }
    return complete(used, pool);
  }

  const api = {rows, cols, names, pieces, puzzles, placements, variants, count, masks, solve, covered, fits, FULL};
  if (typeof module !== "undefined") module.exports = api;
  else root.BeaverLab = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
