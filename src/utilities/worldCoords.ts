import { GridCoord } from '../algorithms/types';

export function cellToWorld(
  cellIndex: number,
  cols: number,
  cellSize: number,
  y = 0
): [number, number, number] {
  const row = Math.floor(cellIndex / cols);
  const col = cellIndex % cols;
  return [(col + 0.5) * cellSize, y, (row + 0.5) * cellSize];
}

export function coordToWorld(
  coord: GridCoord,
  cellSize: number,
  y = 0
): [number, number, number] {
  return [(coord.col + 0.5) * cellSize, y, (coord.row + 0.5) * cellSize];
}

export function worldToCell(
  x: number,
  z: number,
  rows: number,
  cols: number,
  cellSize: number
): number {
  const col = Math.max(0, Math.min(cols - 1, Math.floor(x / cellSize)));
  const row = Math.max(0, Math.min(rows - 1, Math.floor(z / cellSize)));
  return row * cols + col;
}
