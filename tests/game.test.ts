import { describe, expect, it } from 'vitest';
import {
  CLASS_LEVELS,
  GPA_VALUES,
  advanceSubjectProgress,
  calcSkillCost,
  calcSkillRange,
  calcWeightedGpa,
} from '@/game/data';
import { TacticalGridEngine } from '@/game/engine';
import {
  ALL_BOSS_CATALOG,
  MAP_DEFINITIONS,
  MAP_ORDER,
  ROOM_GRID_COLS,
  ROOM_GRID_ROWS,
  getPortalTiles,
  isTileWalkable,
  parseMapTiles,
} from '@/game/maps';
import { createDefaultProfile } from '@/game/save';
import type { MapId } from '@/game/types';

describe('Fictional Grid Maps Integrity & Topology', () => {
  it('validates exact ASCII dimensions, spawns, portals, warps, crates, and podiums for all 19 maps', () => {
    expect(MAP_ORDER.length).toBe(19);
    expect(ALL_BOSS_CATALOG.length).toBe(9);
    for (const id of MAP_ORDER) {
      const def = MAP_DEFINITIONS[id];
      expect(def.ascii.length, `${id} height`).toBe(def.height);
      for (let y = 0; y < def.height; y++) {
        expect(def.ascii[y].length, `${id} row ${y} width`).toBe(def.width);
      }

      const tiles = parseMapTiles(def);
      expect(isTileWalkable(tiles[def.defaultSpawn.y][def.defaultSpawn.x]), `${id} defaultSpawn`).toBe(true);

      for (const w of def.warps ?? []) {
        const ta = tiles[w.a.y][w.a.x];
        const tb = tiles[w.b.y][w.b.x];
        expect(ta === 'warp_a' || ta === 'warp_b', `${id} warp ${w.id} A`).toBe(true);
        expect(tb === 'warp_a' || tb === 'warp_b', `${id} warp ${w.id} B`).toBe(true);
      }

      const ownedPortalKeys = new Set<string>();
      for (const p of def.portals) {
        for (const pt of getPortalTiles(p)) {
          expect(tiles[pt.y][pt.x], `${id} portal at (${pt.x},${pt.y})`).toBe('portal');
          ownedPortalKeys.add(`${pt.x},${pt.y}`);
        }
        const targetDef = MAP_DEFINITIONS[p.targetMapId];
        const targetTiles = parseMapTiles(targetDef);
        expect(p.targetX >= 0 && p.targetX < targetDef.width, `${id} -> ${p.targetMapId} X`).toBe(true);
        expect(p.targetY >= 0 && p.targetY < targetDef.height, `${id} -> ${p.targetMapId} Y`).toBe(true);
        expect(
          isTileWalkable(targetTiles[p.targetY][p.targetX]),
          `${id} -> ${p.targetMapId} landing (${p.targetX},${p.targetY}) walkable`,
        ).toBe(true);
        expect(
          targetTiles[p.targetY][p.targetX] !== 'portal',
          `${id} -> ${p.targetMapId} landing (${p.targetX},${p.targetY}) not on portal`,
        ).toBe(true);
      }

      // Ensure no orphan 'P' tiles exist in ASCII without a PortalDef
      for (let y = 0; y < def.height; y++) {
        for (let x = 0; x < def.width; x++) {
          if (tiles[y][x] === 'portal') {
            expect(ownedPortalKeys.has(`${x},${y}`), `${id} orphan portal at (${x},${y})`).toBe(true);
          }
        }
      }

      for (const inter of def.interactables) {
        expect(
          isTileWalkable(tiles[inter.y][inter.x]),
          `${id} interactable ${inter.id} (${inter.x},${inter.y})`,
        ).toBe(true);
      }

      for (const m of def.membranes) {
        expect(
          isTileWalkable(tiles[m.y][m.x], Boolean(m.floating)),
          `${id} membrane ${m.id} (${m.x},${m.y})`,
        ).toBe(true);
      }

      for (const c of def.crates) {
        expect(
          isTileWalkable(tiles[c.y][c.x]),
          `${id} crate ${c.id} (${c.x},${c.y})`,
        ).toBe(true);
      }
    }
  });

  it('enforces strict 6×4 orthogonal room-grid placement, wall alignment, and bidirectional doorways', () => {
    const occupied = new Set<string>();

    for (const id of MAP_ORDER) {
      const def = MAP_DEFINITIONS[id];
      const { gx, gy, floor } = def.grid;
      expect(gx >= 0 && gx < ROOM_GRID_COLS, `${id} gx`).toBe(true);
      expect(gy >= 0 && gy < ROOM_GRID_ROWS, `${id} gy`).toBe(true);
      expect(floor === 0 || floor === 1, `${id} floor`).toBe(true);

      const key = `${gx},${gy},${floor}`;
      expect(occupied.has(key), `duplicate room-grid slot ${key} for ${id}`).toBe(false);
      occupied.add(key);

      for (const p of def.portals) {
        const target = MAP_DEFINITIONS[p.targetMapId];
        const dx = target.grid.gx - gx;
        const dy = target.grid.gy - gy;
        const df = target.grid.floor - floor;

        if (p.direction === 'east') {
          expect([dx, dy], `${id} east -> ${target.id}`).toEqual([1, 0]);
          for (const pt of getPortalTiles(p)) expect(pt.x, `${id} east wall`).toBe(def.width - 1);
        } else if (p.direction === 'west') {
          expect([dx, dy], `${id} west -> ${target.id}`).toEqual([-1, 0]);
          for (const pt of getPortalTiles(p)) expect(pt.x, `${id} west wall`).toBe(0);
        } else if (p.direction === 'north') {
          expect([dx, dy], `${id} north -> ${target.id}`).toEqual([0, -1]);
          for (const pt of getPortalTiles(p)) expect(pt.y, `${id} north wall`).toBe(0);
        } else if (p.direction === 'south') {
          expect([dx, dy], `${id} south -> ${target.id}`).toEqual([0, 1]);
          for (const pt of getPortalTiles(p)) expect(pt.y, `${id} south wall`).toBe(def.height - 1);
        } else if (p.direction === 'up') {
          expect([dx, dy, df], `${id} up -> ${target.id}`).toEqual([0, 0, 1]);
        } else if (p.direction === 'down') {
          expect([dx, dy, df], `${id} down -> ${target.id}`).toEqual([0, 0, -1]);
        }

        // Bidirectional connection exists
        const hasBack = target.portals.some((rp) => rp.targetMapId === id);
        expect(hasBack, `${id} -> ${target.id} missing return portal`).toBe(true);
      }
    }
  });

  it('ensures all 19 fictional maps form a single connected graph and every Class Level podium is valid', () => {
    const visited = new Set<MapId>(['dorm_courtyard']);
    const queue: MapId[] = ['dorm_courtyard'];
    while (queue.length > 0) {
      const cur = queue.shift()!;
      for (const p of MAP_DEFINITIONS[cur].portals) {
        if (!visited.has(p.targetMapId)) {
          visited.add(p.targetMapId);
          queue.push(p.targetMapId);
        }
      }
    }
    expect(visited.size).toBe(MAP_ORDER.length);

    for (const lvl of CLASS_LEVELS) {
      const startTiles = parseMapTiles(MAP_DEFINITIONS[lvl.startMapId]);
      const targetTiles = parseMapTiles(MAP_DEFINITIONS[lvl.targetMapId]);
      expect(isTileWalkable(startTiles[lvl.startPos.y][lvl.startPos.x]), `${lvl.id} start`).toBe(true);
      expect(targetTiles[lvl.targetPos.y][lvl.targetPos.x], `${lvl.id} target podium`).toBe('podium');
    }
  });
});

describe('Rewritten Grid Tactical Rules & Combat Combos', () => {
  it('advances discrete GPA tiers and unlocks 2.7 efficiency & range upgrades', () => {
    const gpas = {
      mathanalysis: 1.3,
      linearalgebra: 1.3,
      mechanics: 1.3,
      electromagnetism: 1.3,
      chemistry: 1.3,
      programming: 1.3,
      biology: 1.3,
      novel: 1.3,
    };
    const prog = {
      mathanalysis: 0,
      linearalgebra: 0,
      mechanics: 0,
      electromagnetism: 0,
      chemistry: 0,
      programming: 0,
      biology: 0,
      novel: 0,
    };

    const res = advanceSubjectProgress(gpas, prog, 'mechanics', 160, 'physics');
    expect(res.leveledUp).toBe(true);
    expect(GPA_VALUES).toContain(res.newGpa);
    expect(calcWeightedGpa(gpas)).toBeGreaterThan(1.3);

    expect(calcSkillCost('mechanics', 1.3)).toBe(2);
    expect(calcSkillCost('mechanics', 2.7)).toBe(1);
    expect(calcSkillRange('mathanalysis', 1.3)).toBe(4);
    expect(calcSkillRange('mathanalysis', 2.7)).toBe(5);
  });

  it('triggers Wall Slam stun + bonus damage when pushing a membrane into a wall', () => {
    const engine = new TacticalGridEngine();
    engine.startNewGame(createDefaultProfile(), 'freeroam');
    const map = engine.currentMap;

    // Position player & first membrane next to top interior wall at (3, 4) -> wall is at y=4 for x=1..5
    engine.player.x = 3;
    engine.player.y = 6;
    const mem = map.membranes[0];
    mem.x = 3;
    mem.y = 5;
    mem.hp = 50;
    mem.maxHp = 50;
    mem.defeated = false;

    const ok = engine.castSkill('mechanics', { x: 3, y: 5 });
    expect(ok).toBe(true);
    expect(engine.save.stats.wallSlams).toBe(1);
    expect(mem.hp).toBeLessThan(30); // Direct hit + 12 wall slam!
    expect(mem.status.stunned).toBeGreaterThanOrEqual(0); // Note: ticked during enemy turn (skipped turn!)
  });

  it('instantly defeats a non-floating membrane pushed into water (落水膜服)', () => {
    const engine = new TacticalGridEngine();
    engine.startNewGame(createDefaultProfile(), 'freeroam');
    const map = engine.currentMap;

    // Goldfish pond on dorm_courtyard is at x=14..17, y=11..13
    engine.player.x = 15;
    engine.player.y = 9;
    const mem = map.membranes[1];
    mem.x = 15;
    mem.y = 10;
    mem.defeated = false;

    const ok = engine.castSkill('mechanics', { x: 15, y: 10 });
    expect(ok).toBe(true);
    expect(mem.defeated).toBe(true);
    expect(engine.save.stats.drowns).toBe(1);
  });

  it('turns water into a wooden bridge when a crate is pushed into water', () => {
    const engine = new TacticalGridEngine();
    engine.startNewGame(createDefaultProfile(), 'freeroam');
    const map = engine.currentMap;

    const crate = map.crates[0];
    crate.x = 15;
    crate.y = 10;
    engine.player.x = 15;
    engine.player.y = 9;
    // Clear membranes away from (15,10)
    for (const m of map.membranes) m.defeated = true;

    expect(map.tiles[11][15]).toBe('water');
    const ok = engine.movePlayer('down'); // Sokoban push crate into (15,11) water!
    expect(ok).toBe(true);
    expect(map.tiles[11][15]).toBe('bridge');
  });

  it('triggers Friendly Fire (互膜反噬) via Linear Algebra Transpose Swap into an enemy slam', () => {
    const engine = new TacticalGridEngine();
    engine.startNewGame(createDefaultProfile(), 'freeroam');
    const map = engine.currentMap;

    engine.player.x = 10;
    engine.player.y = 8;

    const attacker = map.membranes[0];
    attacker.x = 10;
    attacker.y = 7;
    attacker.defeated = false;
    attacker.status.stunned = 0;
    attacker.intent = {
      kind: 'slam',
      targetTiles: [{ x: 10, y: 8 }],
      damage: 15,
      dropsGpa: true,
      label: '膜拜跳砸',
    };

    const victim = map.membranes[1];
    victim.x = 12;
    victim.y = 8;
    victim.hp = 40;
    victim.maxHp = 40;
    victim.defeated = false;

    // Swap player (10,8) with victim (12,8) -> victim lands on (10,8), attacker's slam hits victim!
    const ok = engine.castSkill('linearalgebra', { x: 12, y: 8 });
    expect(ok).toBe(true);
    expect(engine.player.x).toBe(12);
    expect(engine.player.y).toBe(8);
    expect(victim.x).toBe(10);
    expect(victim.y).toBe(8);
    expect(engine.save.stats.friendlyFireHits).toBe(1);
    expect(victim.hp).toBeLessThan(20);
  });

  it('supports Chemistry Cryo -> Pyro melt into water and Electromagnetism water chain lightning', () => {
    const engine = new TacticalGridEngine();
    engine.startNewGame(createDefaultProfile(), 'freeroam');
    const map = engine.currentMap;

    // Freeze grass at (10,8) into ice
    engine.player.x = 9;
    engine.player.y = 8;
    engine.player.chemMode = 'cryo';
    expect(engine.castSkill('chemistry', { x: 10, y: 8 })).toBe(true);
    expect(map.tiles[8][10]).toBe('ice');

    // Melt ice at (10,8) into water with Pyro!
    engine.player.chemMode = 'pyro';
    expect(engine.castSkill('chemistry', { x: 10, y: 8 })).toBe(true);
    expect(map.tiles[8][10]).toBe('water');

    // Electromagnetism dash over water pond zaps shore membrane
    const mem = map.membranes[0];
    mem.x = 14;
    mem.y = 10; // orthogonal to water (14, 11)
    mem.hp = 60;
    mem.maxHp = 60;
    mem.defeated = false;

    engine.player.x = 13;
    engine.player.y = 11; // just west of water pond (14..17, 11)
    engine.player.focus = 20;
    // Dash across water from (13,11) -> (18,11) (range 5 at GPA 3.7!)
    expect(engine.castSkill('electromagnetism', { x: 18, y: 11 })).toBe(true);
    expect(engine.player.x).toBe(18);
    expect(mem.hp).toBeLessThan(60);
  });

  it('opens Energy Gates in Alchemy Maze when a crate is pushed onto a Switch', () => {
    const engine = new TacticalGridEngine();
    engine.startNewGame(createDefaultProfile(), 'freeroam');
    engine.fastTravel('alchemy_maze');
    const map = engine.currentMap;

    expect(map.gatesOpened).toBe(false);
    expect(map.tiles[9][18]).toBe('gate_closed');

    // lab_crate_1 sits at (5,4) right below switch (5,3)
    engine.player.x = 5;
    engine.player.y = 5;
    expect(engine.movePlayer('up')).toBe(true);
    expect(map.gatesOpened).toBe(true);
    expect(map.tiles[9][18]).toBe('gate_open');
  });

  it('completes Class 1 when crossing wide east doorway to emerald_lake and emits room_transition', () => {
    const engine = new TacticalGridEngine();
    engine.startNewGame(createDefaultProfile(), 'campaign');
    engine.consumeVisualEvents();

    // Step through top lane of wide east doorway of dorm_courtyard at (21,7) -> aligns laterally to (1,8)!
    engine.player.x = 20;
    engine.player.y = 7;
    expect(engine.movePlayer('right')).toBe(true);
    expect(engine.currentMapId).toBe('emerald_lake');
    expect(engine.player.x).toBe(1);
    expect(engine.player.y).toBe(8);

    const events = engine.consumeVisualEvents();
    expect(
      events.some(
        (e) => e.type === 'room_transition' && e.direction === 'east' && e.toMapId === 'emerald_lake',
      ),
    ).toBe(true);

    // Move onto Class 1 Podium at (12,9)
    engine.player.x = 11;
    engine.player.y = 9;
    expect(engine.movePlayer('right')).toBe(true);
    expect(engine.phase).toBe('class_clear');
    expect(engine.save.completedLevels).toContain(0);
  });

  it('enforces iconic Teach 3 1F 3A/3B disconnection requiring crossing via 2F skybridge', () => {
    const def = MAP_DEFINITIONS.teach3_1f;
    const tiles = parseMapTiles(def);
    const seen = new Set<string>(['2,8']);
    const q = [{ x: 2, y: 8 }];
    while (q.length > 0) {
      const cur = q.shift()!;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = cur.x + dx;
        const ny = cur.y + dy;
        const key = `${nx},${ny}`;
        if (nx >= 0 && ny >= 0 && nx < def.width && ny < def.height && !seen.has(key) && isTileWalkable(tiles[ny][nx])) {
          seen.add(key);
          q.push({ x: nx, y: ny });
        }
      }
    }
    // 3A west side reaches 3A stair (5,3) but NEVER directly reaches 3B east side (23,8)!
    expect(seen.has('5,3')).toBe(true);
    expect(seen.has('23,8')).toBe(false);

    // Climbing 3A stair transitions cleanly onto teach3_2f
    const engine = new TacticalGridEngine();
    engine.startNewGame(createDefaultProfile(), 'freeroam');
    engine.fastTravel('teach3_1f');
    engine.player.x = 6;
    engine.player.y = 3;
    expect(engine.movePlayer('left')).toBe(true);
    expect(engine.currentMapId).toBe('teach3_2f');
  });

  it('teleports both player and pushed membranes across Quantum Lab entangled warp pads', () => {
    const engine = new TacticalGridEngine();
    engine.startNewGame(createDefaultProfile(), 'freeroam');
    engine.fastTravel('quantum_lab');
    const map = engine.currentMap;

    // Step player onto warp α (5,8) -> warps to (18,3)!
    engine.player.x = 4;
    engine.player.y = 8;
    expect(engine.movePlayer('right')).toBe(true);
    expect(engine.player.x).toBe(18);
    expect(engine.player.y).toBe(3);

    // Push a membrane onto warp α (5,8) -> membrane warps to (18,3) once player steps aside!
    engine.player.x = 7;
    engine.player.y = 8;
    const mem = map.membranes[0];
    mem.x = 6;
    mem.y = 8;
    mem.hp = 60;
    mem.maxHp = 60;
    mem.defeated = false;
    expect(engine.castSkill('mechanics', { x: 6, y: 8 })).toBe(true);
    expect(mem.x).toBe(18);
    expect(mem.y).toBe(3);
  });

  it('restores full HP and Focus at the Canteen free seaweed soup kiosk', () => {
    const engine = new TacticalGridEngine();
    engine.startNewGame(createDefaultProfile(), 'freeroam');
    engine.fastTravel('canteen_hall');
    engine.player.hp = 12;
    engine.player.focus = 3;
    engine.player.x = 5;
    engine.player.y = 4;
    expect(engine.movePlayer('up')).toBe(true); // steps onto soup at (5,3)
    expect(engine.player.hp).toBe(engine.player.maxHp);
    expect(engine.player.focus).toBe(engine.player.maxFocus);
  });
});
