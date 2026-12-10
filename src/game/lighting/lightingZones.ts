import { GeneratedMaze, MazeCell } from '../../algorithms/types';

export type LightingZoneId = 'A' | 'B' | 'C';

export interface ZoneLightingProfile {
  zone: LightingZoneId;
  label: string;
  ambientIntensity: number;
  hemiIntensity: number;
  dirIntensity: number;
  fillIntensity: number;
  fogDensity: number;
  fogColor: string;
}

export const LIGHTING_PROFILES: Record<LightingZoneId, ZoneLightingProfile> = {
  A: {
    zone: 'A',
    label: 'Normally Lit Wing',
    ambientIntensity: 0.52,
    hemiIntensity: 0.96,
    dirIntensity: 0.72,
    fillIntensity: 0.4,
    fogDensity: 0.014,
    fogColor: '#1e2126',
  },
  B: {
    zone: 'B',
    label: 'Dimly Lit Wing',
    ambientIntensity: 0.27,
    hemiIntensity: 0.52,
    dirIntensity: 0.34,
    fillIntensity: 0.22,
    fogDensity: 0.025,
    fogColor: '#15181e',
  },
  C: {
    zone: 'C',
    label: 'High-Darkness Wing',
    ambientIntensity: 0.14,
    hemiIntensity: 0.28,
    dirIntensity: 0.14,
    fillIntensity: 0.1,
    fogDensity: 0.036,
    fogColor: '#0f1217',
  },
};

/**
 * Deterministically assigns each cell to Lighting Zone A (Normally Lit),
 * Zone B (Dimly Lit), or Zone C (High-Darkness) without modifying maze generation.
 */
export function computeCellLightingZones(maze: GeneratedMaze): LightingZoneId[] {
  return maze.cells.map((cell) => classifyCellLightingZone(cell, maze.seed, maze.startCell, maze.exitCell));
}

export function classifyCellLightingZone(
  cell: MazeCell,
  seed: number,
  startCell: number,
  exitCell: number
): LightingZoneId {
  if (cell.index === startCell || cell.index === exitCell) return 'A';
  if (
    cell.roomType === 'darbar' ||
    cell.roomType === 'courtyard' ||
    cell.roomType === 'temple' ||
    cell.roomType === 'entrance' ||
    cell.roomType === 'exit_hall'
  ) {
    return 'A';
  }
  if (cell.isDangerZone || cell.roomType === 'underground') {
    return 'C';
  }
  if (cell.roomType === 'vault') {
    return (cell.index + seed) % 3 === 0 ? 'B' : 'C';
  }
  if (cell.roomType === 'bedchamber') {
    return (cell.index + seed) % 3 === 0 ? 'B' : 'A';
  }

  // Corridors distributed deterministically across normally lit, dim, and dark stretches
  const hash = Math.abs(Math.imul(cell.index + 17, 2654435761) ^ seed) % 10;
  if (hash < 4) return 'A';
  if (hash < 8) return 'B';
  return 'C';
}
