import { EAST_MAPS } from '@/game/maps/eastMaps';
import { MID_MAPS } from '@/game/maps/midMaps';
import { WEST_MAPS } from '@/game/maps/westMaps';
import type { MapDefinition, MapId } from '@/game/types';

export {
  CHAR_TO_TILE,
  isTileFastForBike,
  isTileOpaqueToLine,
  isTileWalkable,
  parseMapTiles,
} from '@/game/maps/shared';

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
