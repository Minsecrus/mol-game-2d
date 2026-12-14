import type { MapDefinition, TileKind } from '@/game/types';

export const CHAR_TO_TILE: Record<string, TileKind> = {
  '#': 'wall',
  'T': 'hedge',
  '.': 'grass',
  ',': 'path',
  ':': 'plaza',
  '_': 'floor',
  '~': 'water',
  '=': 'bridge',
  'I': 'ice',
  'G': 'gate_closed',
  'S': 'switch',
  'A': 'warp_a',
  'B': 'warp_b',
  'P': 'portal',
  '*': 'podium',
  'C': 'cat',
  'K': 'coffee',
  'U': 'soup',
  'H': 'shrine',
};

export function parseMapTiles(def: MapDefinition): TileKind[][] {
  const rows: TileKind[][] = [];
  for (let y = 0; y < def.height; y++) {
    const line = def.ascii[y] ?? '';
    const row: TileKind[] = [];
    for (let x = 0; x < def.width; x++) {
      const ch = line[x] ?? '#';
      row.push(CHAR_TO_TILE[ch] ?? 'wall');
    }
    rows.push(row);
  }
  return rows;
}

export function isTileWalkable(tile: TileKind, floating = false): boolean {
  if (tile === 'wall' || tile === 'hedge' || tile === 'gate_closed') return false;
  if (tile === 'water') return floating;
  return true;
}

export function isTileFastForBike(tile: TileKind): boolean {
  return tile === 'path' || tile === 'plaza' || tile === 'bridge';
}

export function isTileOpaqueToLine(tile: TileKind): boolean {
  return tile === 'wall' || tile === 'gate_closed';
}
