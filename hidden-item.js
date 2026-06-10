#!/usr/bin/env node
"use strict";

/**
 * TASK 2: HIDDEN ITEM
 * -------------------
 * A command-line hidden item game.
 *
 * Grid legend:
 *   #  -> obstacle (cannot be entered)
 *   .  -> clear path (the item may be hidden here)
 *   X  -> player's starting position
 *
 * From the starting position the player navigates in a fixed ORDER:
 *   1. Up / North   A step(s)
 *   2. Right / East B step(s)
 *   3. Down / South C step(s)
 *
 * Because A, B and C are not known in advance, the program computes every
 * reachable end-point that follows this order without crossing an obstacle
 * or leaving the grid. Those end-points are the "probable" item locations.
 *
 * Coordinate convention used in the output: (row, col), zero-based,
 * with row 0 at the top.  North decreases row, South increases row,
 * East increases col.
 *
 * Usage:
 *   node hidden-item.js              -> list ALL probable locations
 *   node hidden-item.js A B C        -> follow one exact path (A up, B right, C down)
 */

// 1. The grid layout from the task.
const GRID = [
  "########",
  "#......#",
  "#.###..#",
  "#...#.##",
  "#X#....#",
  "########",
];

const OBSTACLE = "#";
const CLEAR = ".";
const START = "X";

// --- helpers -------------------------------------------------------------

/** Find the player's starting position (the cell marked X). */
function findStart(grid) {
  for (let r = 0; r < grid.length; r++) {
    const c = grid[r].indexOf(START);
    if (c !== -1) return { row: r, col: c };
  }
  throw new Error("No starting position (X) found in the grid.");
}

/** Is (row, col) inside the grid AND a walkable cell (not an obstacle)? */
function isWalkable(grid, row, col) {
  if (row < 0 || row >= grid.length) return false;
  if (col < 0 || col >= grid[row].length) return false;
  return grid[row][col] !== OBSTACLE;
}

/**
 * Walk a number of steps in one direction starting from (row, col).
 * Returns the list of cells visited *after* the start cell, in order.
 * If an obstacle / wall is hit before completing all steps, the walk
 * stops and only the cells reached so far are returned.
 */
function walk(grid, row, col, dRow, dCol, steps) {
  const cells = [];
  for (let i = 0; i < steps; i++) {
    row += dRow;
    col += dCol;
    if (!isWalkable(grid, row, col)) break; // blocked: stop here
    cells.push({ row, col });
  }
  return cells;
}

/**
 * Enumerate every probable item location.
 *
 * For every valid combination of A (up), B (right) and C (down) the player
 * could take — where each individual step lands on a walkable cell — collect
 * the final cell, as long as that final cell is a clear path ('.').
 *
 * The start cell (X) is naturally excluded because it is not a '.'.
 */
function findProbableLocations(grid, start) {
  const results = new Map(); // key "r,c" -> { row, col } (dedupes shared end-points)

  // Reachable cells going UP (North): row decreases. A = 0..upCells.length
  const upCells = walk(grid, start.row, start.col, -1, 0, grid.length);
  const upStops = [start, ...upCells]; // every position after A up-steps

  for (const afterUp of upStops) {
    // From each up-stop, reachable cells going RIGHT (East): col increases.
    const rightCells = walk(
      grid,
      afterUp.row,
      afterUp.col,
      0,
      1,
      grid[afterUp.row].length
    );
    const rightStops = [afterUp, ...rightCells];

    for (const afterRight of rightStops) {
      // From each right-stop, reachable cells going DOWN (South): row increases.
      const downCells = walk(
        grid,
        afterRight.row,
        afterRight.col,
        1,
        0,
        grid.length
      );
      const downStops = [afterRight, ...downCells];

      for (const end of downStops) {
        // Only clear-path cells can hide the item.
        if (grid[end.row][end.col] === CLEAR) {
          results.set(`${end.row},${end.col}`, end);
        }
      }
    }
  }

  // Stable ordering: top-to-bottom, then left-to-right.
  return [...results.values()].sort((a, b) =>
    a.row === b.row ? a.col - b.col : a.row - b.row
  );
}

/** Follow one exact path (A up, B right, C down) and return the end cell. */
function followExactPath(grid, start, a, b, c) {
  let { row, col } = start;

  const up = walk(grid, row, col, -1, 0, a);
  if (up.length < a) return { blocked: "Up/North", reached: { row, col } };
  if (up.length) ({ row, col } = up[up.length - 1]);

  const right = walk(grid, row, col, 0, 1, b);
  if (right.length < b) return { blocked: "Right/East", reached: { row, col } };
  if (right.length) ({ row, col } = right[right.length - 1]);

  const down = walk(grid, row, col, 1, 0, c);
  if (down.length < c) return { blocked: "Down/South", reached: { row, col } };
  if (down.length) ({ row, col } = down[down.length - 1]);

  return { end: { row, col } };
}

/** Render the grid, marking each probable location with '$'. */
function renderGrid(grid, marks) {
  const marked = new Set(marks.map((m) => `${m.row},${m.col}`));
  return grid
    .map((line, r) =>
      [...line]
        .map((ch, c) => (marked.has(`${r},${c}`) ? "$" : ch))
        .join("")
    )
    .join("\n");
}

// --- main ----------------------------------------------------------------

function main() {
  const start = findStart(GRID);

  console.log("Grid:");
  console.log(GRID.join("\n"));
  console.log(`\nPlayer start (X): (row ${start.row}, col ${start.col})`);

  const args = process.argv.slice(2);

  if (args.length === 3) {
    // Exact-path mode: node hidden-item.js A B C
    const [a, b, c] = args.map(Number);
    if ([a, b, c].some((n) => !Number.isInteger(n) || n < 0)) {
      console.error("\nA, B and C must be non-negative integers.");
      process.exit(1);
    }
    console.log(`\nPath: Up ${a} -> Right ${b} -> Down ${c}`);
    const res = followExactPath(GRID, start, a, b, c);
    if (res.blocked) {
      console.log(
        `Blocked while moving ${res.blocked}. Stopped at ` +
          `(row ${res.reached.row}, col ${res.reached.col}).`
      );
    } else {
      console.log(
        `Item location: (row ${res.end.row}, col ${res.end.col})`
      );
      console.log("\nGrid with item marked ($):");
      console.log(renderGrid(GRID, [res.end]));
    }
    return;
  }

  // Default mode: list every probable location.
  const probable = findProbableLocations(GRID, start);

  console.log(`\nProbable item locations (${probable.length} point(s)):`);
  probable.forEach((p, i) =>
    console.log(`  ${i + 1}. (row ${p.row}, col ${p.col})`)
  );

  // Bonus: show the grid with probable locations marked '$'.
  console.log("\nGrid with probable item locations ($):");
  console.log(renderGrid(GRID, probable));
}

main();
