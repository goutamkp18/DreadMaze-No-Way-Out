import { Direction, GridCoord, LockedDoorSpec, MazeCell } from './types';

export const OPPOSITE_DIR: Record<Direction, Direction> = {
  N: 'S',
  S: 'N',
  E: 'W',
  W: 'E',
};

export const DIR_DELTAS: ReadonlyArray<{ dir: Direction; dRow: number; dCol: number }> = [
  { dir: 'N', dRow: -1, dCol: 0 },
  { dir: 'S', dRow: 1, dCol: 0 },
  { dir: 'E', dRow: 0, dCol: 1 },
  { dir: 'W', dRow: 0, dCol: -1 },
];

export function coordToIndex(row: number, col: number, cols: number): number {
  return row * cols + col;
}

export function indexToCoord(index: number, cols: number): GridCoord {
  return {
    row: Math.floor(index / cols),
    col: index % cols,
  };
}

export function edgeKey(a: number, b: number): string {
  return a < b ? `${a}-${b}` : `${b}-${a}`;
}

export function buildDoorLookup(doors: LockedDoorSpec[]): Map<string, LockedDoorSpec> {
  const map = new Map<string, LockedDoorSpec>();
  for (const d of doors) {
    map.set(edgeKey(d.cellA, d.cellB), d);
  }
  return map;
}

export interface TraversalOptions {
  /** If true, any door with !isOpen blocks traversal (e.g. Ghost AI). */
  respectClosedDoors?: boolean;
  /** If provided, locked doors require the corresponding key bit in this mask. */
  ownedKeysMask?: number;
  /** If true, use cell traversalCost for edge weights; otherwise unit cost 1. */
  weighted?: boolean;
  /** Optional door lookup for O(1) checks. */
  doorLookup?: Map<string, LockedDoorSpec>;
}

/**
 * Returns passable neighbor cell indices and step costs from `cellIndex`.
 */
export function getNeighbors(
  cells: MazeCell[],
  rows: number,
  cols: number,
  cellIndex: number,
  options?: TraversalOptions
): Array<{ index: number; cost: number }> {
  const cell = cells[cellIndex];
  if (!cell) return [];

  const result: Array<{ index: number; cost: number }> = [];
  const doorLookup = options?.doorLookup;

  for (const { dir, dRow, dCol } of DIR_DELTAS) {
    if (cell.walls[dir]) continue;

    const nr = cell.row + dRow;
    const nc = cell.col + dCol;
    if (nr < 0 || nr >= rows || nc < 0 || nc >= cols) continue;

    const nIdx = nr * cols + nc;
    if (doorLookup) {
      const door = doorLookup.get(edgeKey(cellIndex, nIdx));
      if (door) {
        if (options?.respectClosedDoors && !door.isOpen) {
          continue;
        }
        if (
          options?.ownedKeysMask !== undefined &&
          door.isLocked &&
          door.requiredKeyIndex >= 0 &&
          (options.ownedKeysMask & (1 << door.requiredKeyIndex)) === 0
        ) {
          continue;
        }
      }
    }

    const cost = options?.weighted ? Math.max(1, cells[nIdx].traversalCost) : 1;
    result.push({ index: nIdx, cost });
  }

  return result;
}

export function manhattanDistance(a: GridCoord, b: GridCoord): number {
  return Math.abs(a.row - b.row) + Math.abs(a.col - b.col);
}

/**
 * Grid-based line-of-sight check using Bresenham-like supercover stepping across maze cells.
 * Ensures the ghost cannot see through walls or closed doors.
 */
export function hasGridLineOfSight(
  cells: MazeCell[],
  rows: number,
  cols: number,
  fromCell: number,
  toCell: number,
  doorLookup?: Map<string, LockedDoorSpec>
): boolean {
  if (fromCell === toCell) return true;
  const a = indexToCoord(fromCell, cols);
  const b = indexToCoord(toCell, cols);

  const dx = Math.abs(b.col - a.col);
  const dy = Math.abs(b.row - a.row);
  const sx = a.col < b.col ? 1 : -1;
  const sy = a.row < b.row ? 1 : -1;

  let x = a.col;
  let y = a.row;
  let err = dx - dy;

  const canStep = (r1: number, c1: number, r2: number, c2: number): boolean => {
    if (r2 < 0 || r2 >= rows || c2 < 0 || c2 >= cols) return false;
    const idx1 = r1 * cols + c1;
    const idx2 = r2 * cols + c2;
    const cell1 = cells[idx1];
    let dir: Direction = 'N';
    if (r2 === r1 - 1) dir = 'N';
    else if (r2 === r1 + 1) dir = 'S';
    else if (c2 === c1 + 1) dir = 'E';
    else if (c2 === c1 - 1) dir = 'W';

    if (cell1.walls[dir]) return false;
    if (doorLookup) {
      const door = doorLookup.get(edgeKey(idx1, idx2));
      if (door && !door.isOpen) return false;
    }
    return true;
  };

  let guard = rows * cols + 4;
  while ((x !== b.col || y !== b.row) && guard-- > 0) {
    const e2 = 2 * err;
    let moved = false;
    if (e2 > -dy && x !== b.col) {
      if (!canStep(y, x, y, x + sx)) return false;
      err -= dy;
      x += sx;
      moved = true;
    }
    if (e2 < dx && y !== b.row) {
      if (!canStep(y, x, y + sy, x)) return false;
      err += dx;
      y += sy;
      moved = true;
    }
    if (!moved) break;
  }

  return x === b.col && y === b.row;
}
