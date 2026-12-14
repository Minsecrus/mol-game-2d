import { EAST_MAPS } from '@/game/maps/eastMaps';
import { MID_MAPS } from '@/game/maps/midMaps';
import { WEST_MAPS } from '@/game/maps/westMaps';
import type { MapDefinition, MapId } from '@/game/types';

export {
  CHAR_TO_TILE,
  findPortalAt,
  getPortalTiles,
  isTileFastForBike,
  isTileOpaqueToLine,
  isTileWalkable,
  parseMapTiles,
} from '@/game/maps/shared';

export const ROOM_GRID_COLS = 6;
export const ROOM_GRID_ROWS = 4;

export const MAP_DEFINITIONS: Record<MapId, MapDefinition> = {
  ...WEST_MAPS,
  ...MID_MAPS,
  ...EAST_MAPS,
};

export const MAP_ORDER: MapId[] = [
  // West Region (6)
  'dorm_courtyard',
  'dorm_rooftop',
  'canteen_hall',
  'cafe_1958',
  'emerald_lake',
  'yexi_zigzag',
  // Mid Region (7)
  'teach3_1f',
  'teach3_2f',
  'math_plaza',
  'synchrotron_ring',
  'library_tower',
  'quantum_lab',
  'alchemy_maze',
  // East Region (6)
  'jinzhai_tunnel',
  'sports_arena',
  'sakura_tower',
  'sakura_cat_garden',
  'water_hall',
  'grand_hall',
];

/**
 * Deduplicated undirected connection edges derived directly from portal definitions.
 */
export const MAP_EDGES: Array<[MapId, MapId]> = (() => {
  const seen = new Set<string>();
  const edges: Array<[MapId, MapId]> = [];
  for (const id of MAP_ORDER) {
    for (const p of MAP_DEFINITIONS[id].portals) {
      const pair = [id, p.targetMapId].sort();
      const key = `${pair[0]}::${pair[1]}`;
      if (!seen.has(key)) {
        seen.add(key);
        edges.push([pair[0] as MapId, pair[1] as MapId]);
      }
    }
  }
  return edges;
})();

/** Map each (gx, gy) cell on the 6x4 campus grid to its ground (floor 0) and optional upper (floor 1) room. */
export interface GridCellStack {
  gx: number;
  gy: number;
  ground: MapId | null;
  upper: MapId | null;
}

export const ROOM_GRID_CELLS: GridCellStack[][] = (() => {
  const grid: GridCellStack[][] = [];
  for (let gy = 0; gy < ROOM_GRID_ROWS; gy++) {
    const row: GridCellStack[] = [];
    for (let gx = 0; gx < ROOM_GRID_COLS; gx++) {
      row.push({ gx, gy, ground: null, upper: null });
    }
    grid.push(row);
  }
  for (const id of MAP_ORDER) {
    const { gx, gy, floor } = MAP_DEFINITIONS[id].grid;
    if (floor === 0) grid[gy][gx].ground = id;
    else grid[gy][gx].upper = id;
  }
  return grid;
})();

/** Quick neighbor lookup for minimap fog-of-war discovery. */
export const MAP_NEIGHBORS: Record<MapId, MapId[]> = (() => {
  const out = {} as Record<MapId, MapId[]>;
  for (const id of MAP_ORDER) {
    const set = new Set<MapId>();
    for (const p of MAP_DEFINITIONS[id].portals) {
      set.add(p.targetMapId);
    }
    out[id] = Array.from(set);
  }
  return out;
})();

/**
 * Catalog of all Boss membranes across every fictional map (auto-derived for Transcript & Atlas).
 */
export const ALL_BOSS_CATALOG = MAP_ORDER.flatMap((mapId) => {
  const def = MAP_DEFINITIONS[mapId];
  return def.membranes
    .filter((m) => m.isBoss)
    .map((m) => ({
      id: m.id,
      name: m.name,
      gpa: m.gpa,
      mapId,
      zoneName: def.name,
    }));
});
