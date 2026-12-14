import {
  CLASS_LEVELS,
  SUBJECT_MAP,
  advanceSubjectProgress,
  calcSkillCost,
  calcSkillDamageBonus,
  calcSkillRange,
  calcWeightedGpa,
  dropSubjectGpa,
  gpaRankName,
} from '@/game/data';
import {
  MAP_DEFINITIONS,
  findPortalAt,
  isTileFastForBike,
  isTileOpaqueToLine,
  isTileWalkable,
  parseMapTiles,
} from '@/game/maps';
import { createDefaultProfile, createNewSave, persistSaveGame } from '@/game/save';
import type {
  ClassClearSummary,
  ClassLevelSpec,
  CrateEntity,
  Direction,
  GameMode,
  HudSnapshot,
  LogEntry,
  MapId,
  MembraneEntity,
  PlayerProfile,
  PlayerSettings,
  PlayerState,
  Point,
  PortalDirection,
  PushPreviewArrow,
  RuntimeMapState,
  SaveGameData,
  ScreenPhase,
  SkillPreview,
  SubjectId,
  TileKind,
  VisualEvent,
} from '@/game/types';

export const DIR_DELTA: Record<Direction, Point> = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};

const ORTHO_DIRS: Direction[] = ['up', 'down', 'left', 'right'];

function manhattan(a: Point, b: Point): number {
  return Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
}

function samePoint(a: Point, b: Point): boolean {
  return a.x === b.x && a.y === b.y;
}

function dirFromDelta(dx: number, dy: number): Direction {
  if (Math.abs(dx) >= Math.abs(dy)) return dx >= 0 ? 'right' : 'left';
  return dy >= 0 ? 'down' : 'up';
}

export class TacticalGridEngine {
  phase: ScreenPhase = 'title';
  mode: GameMode = 'campaign';
  save: SaveGameData;

  currentMapId: MapId = 'dorm_courtyard';
  private mapCache = new Map<MapId, RuntimeMapState>();
  visitedMaps = new Set<MapId>(['dorm_courtyard']);

  player: PlayerState = this.createFreshPlayer(3, 8);
  selectedSkillId: SubjectId | null = null;
  hoveredTile: Point | null = null;

  turnCount = 0;
  levelTurnsUsed = 0;
  classClearSummary: ClassClearSummary | null = null;

  private logs: LogEntry[] = [];
  private nextLogId = 1;
  private nextCrateSeq = 1;
  private nextSummonSeq = 1;
  private pendingEvents: VisualEvent[] = [];

  onChange?: () => void;

  constructor(initialSave?: SaveGameData | null) {
    this.save = initialSave ? structuredClone(initialSave) : createNewSave(createDefaultProfile(), 'campaign');
    this.initMapState('dorm_courtyard');
  }

  private createFreshPlayer(x: number, y: number): PlayerState {
    const weighted = this.save ? calcWeightedGpa(this.save.subjectGpas) : 1.5;
    const maxFocus = Math.round(20 + (weighted - 1.0) * 3.5);
    return {
      x,
      y,
      facing: 'right',
      hp: 60,
      maxHp: 60,
      focus: maxFocus,
      maxFocus,
      bikeMode: false,
      firewallTurns: 0,
      firewallFreeCd: 0,
      lorentzTurns: 0,
      hasteTurns: 0,
      extraActionReady: false,
      chemMode: 'cryo',
    };
  }

  private recalcMaxFocus(): void {
    const weighted = calcWeightedGpa(this.save.subjectGpas);
    const nextMax = Math.round(20 + (weighted - 1.0) * 3.5);
    this.player.maxFocus = nextMax;
    if (this.player.focus > nextMax) this.player.focus = nextMax;
  }

  // ─── Event & Log Helpers ───

  private emit(ev: VisualEvent): void {
    this.pendingEvents.push(ev);
  }

  consumeVisualEvents(): VisualEvent[] {
    if (this.pendingEvents.length === 0) return [];
    const copy = this.pendingEvents.slice();
    this.pendingEvents.length = 0;
    return copy;
  }

  private addLog(text: string, tone: LogEntry['tone'] = 'info'): void {
    this.logs.unshift({
      id: this.nextLogId++,
      turn: this.turnCount,
      text,
      tone,
    });
    if (this.logs.length > 24) this.logs.length = 24;
  }

  private notifyChange(persist = false): void {
    if (persist) {
      this.save.updatedAt = Date.now();
      persistSaveGame(this.save);
    }
    this.onChange?.();
  }

  // ─── Lifecycle / Session Start ───

  startNewGame(profile: PlayerProfile, mode: GameMode): void {
    this.save = createNewSave(profile, mode);
    this.mode = mode;
    this.mapCache.clear();
    this.visitedMaps.clear();
    this.logs.length = 0;
    this.turnCount = 0;
    this.levelTurnsUsed = 0;
    this.classClearSummary = null;
    this.selectedSkillId = null;

    if (mode === 'campaign') {
      this.startClassLevel(0, true);
    } else {
      this.currentMapId = 'dorm_courtyard';
      this.visitedMaps.add('dorm_courtyard');
      const map = this.getOrInitMap('dorm_courtyard');
      const def = MAP_DEFINITIONS.dorm_courtyard;
      this.player = this.createFreshPlayer(def.defaultSpawn.x, def.defaultSpawn.y);
      this.phase = 'playing';
      this.recomputeAllIntents(map);
      this.addLog('自由方格漫游已开启！全部学科已解锁 3.7 觉醒形态，尽情探索 6 张虚构方格地图！', 'good');
      this.notifyChange(true);
    }
  }

  continueFromSave(saveData: SaveGameData): void {
    this.save = structuredClone(saveData);
    this.mode = saveData.mode;
    this.mapCache.clear();
    this.visitedMaps.clear();
    this.logs.length = 0;
    this.turnCount = 0;
    this.classClearSummary = null;
    this.selectedSkillId = null;

    if (this.mode === 'campaign') {
      this.startClassLevel(this.save.levelIndex, true);
    } else {
      this.currentMapId = 'dorm_courtyard';
      this.visitedMaps.add('dorm_courtyard');
      const map = this.getOrInitMap('dorm_courtyard');
      const def = MAP_DEFINITIONS.dorm_courtyard;
      this.player = this.createFreshPlayer(def.defaultSpawn.x, def.defaultSpawn.y);
      this.phase = 'playing';
      this.recomputeAllIntents(map);
      this.addLog(`欢迎回到方格校园，${this.save.profile.playerName}！`, 'good');
      this.notifyChange(false);
    }
  }

  startClassLevel(levelIndex: number, fullHeal = true): void {
    const idx = Math.max(0, Math.min(CLASS_LEVELS.length - 1, levelIndex));
    const lvl = CLASS_LEVELS[idx];
    this.save.levelIndex = idx;
    this.mode = 'campaign';
    this.levelTurnsUsed = 0;
    this.classClearSummary = null;
    this.selectedSkillId = null;

    // Fresh tactical layout for target & start maps when beginning a class
    this.mapCache.clear();
    this.currentMapId = lvl.startMapId;
    this.visitedMaps.add(lvl.startMapId);
    const map = this.getOrInitMap(lvl.startMapId);

    if (fullHeal) {
      this.player = this.createFreshPlayer(lvl.startPos.x, lvl.startPos.y);
    } else {
      this.player.x = lvl.startPos.x;
      this.player.y = lvl.startPos.y;
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + 20);
      this.player.focus = this.player.maxFocus;
    }

    this.phase = 'playing';
    this.recomputeAllIntents(map);
    this.addLog(`${lvl.title}：${lvl.subtitle}`, 'boss');
    this.notifyChange(true);
  }

  advanceToNextClass(): void {
    const nextIdx = this.save.levelIndex + 1;
    if (nextIdx >= CLASS_LEVELS.length) {
      this.phase = 'semester_victory';
      this.notifyChange(true);
      return;
    }
    this.startClassLevel(nextIdx, false);
  }

  retryCurrentClass(): void {
    if (this.mode === 'campaign') {
      this.startClassLevel(this.save.levelIndex, true);
    } else {
      const def = MAP_DEFINITIONS[this.currentMapId];
      this.mapCache.delete(this.currentMapId);
      const map = this.getOrInitMap(this.currentMapId);
      this.player = this.createFreshPlayer(def.defaultSpawn.x, def.defaultSpawn.y);
      this.phase = 'playing';
      this.recomputeAllIntents(map);
      this.addLog('已在当前区域起点重整心态！', 'info');
      this.notifyChange(false);
    }
  }

  enterFreeRoamAfterVictory(): void {
    this.mode = 'freeroam';
    this.save.mode = 'freeroam';
    this.phase = 'playing';
    this.classClearSummary = null;
    this.addLog('已切换至自由方格漫游模式，可随时通过地图快传挑战任意巨佬膜！', 'good');
    this.notifyChange(true);
  }

  returnToTitle(): void {
    this.phase = 'title';
    this.selectedSkillId = null;
    this.notifyChange(true);
  }

  updateSettings(partial: Partial<PlayerSettings>): void {
    this.save.settings = { ...this.save.settings, ...partial };
    this.notifyChange(true);
  }

  // ─── Map Initialization & Queries ───

  get currentMap(): RuntimeMapState {
    return this.getOrInitMap(this.currentMapId);
  }

  getActiveLevel(): ClassLevelSpec | null {
    if (this.mode !== 'campaign') return null;
    return CLASS_LEVELS[this.save.levelIndex] ?? null;
  }

  private initMapState(mapId: MapId): RuntimeMapState {
    const def = MAP_DEFINITIONS[mapId];
    const tiles = parseMapTiles(def);
    const overlays = Array.from({ length: def.height }, () =>
      Array.from({ length: def.width }, () => ({ kind: 'none' as const, turns: 0 })),
    );

    const defeatedBossSet = new Set(this.save.defeatedBossIds);
    const membranes: MembraneEntity[] = def.membranes.map((m) => {
      const defeated = Boolean(m.isBoss && defeatedBossSet.has(m.id));
      return {
        id: m.id,
        name: m.name,
        deptId: m.deptId,
        gpa: m.gpa,
        x: m.x,
        y: m.y,
        homeX: m.x,
        homeY: m.y,
        hp: defeated ? 0 : m.hp,
        maxHp: m.hp,
        isBoss: Boolean(m.isBoss),
        floating: Boolean(m.floating),
        speed: m.speed ?? 1,
        bossKind: m.bossKind,
        aiStyle: m.aiStyle,
        defeated,
        status: { stunned: 0, chilled: 0, heated: 0, poisoned: 0, shrunk: 0 },
        intent: null,
        facing: 'left',
        turnPhase: 0,
      };
    });

    const crates: CrateEntity[] = def.crates.map((c) => ({
      id: c.id,
      x: c.x,
      y: c.y,
      kind: c.kind,
    }));

    const state: RuntimeMapState = {
      mapId,
      width: def.width,
      height: def.height,
      tiles,
      overlays,
      membranes,
      crates,
      usedInteractables: new Set<string>(),
      gatesOpened: false,
    };
    this.mapCache.set(mapId, state);
    return state;
  }

  getOrInitMap(mapId: MapId): RuntimeMapState {
    const existing = this.mapCache.get(mapId);
    if (existing) return existing;
    return this.initMapState(mapId);
  }

  inBounds(map: RuntimeMapState, x: number, y: number): boolean {
    return x >= 0 && y >= 0 && x < map.width && y < map.height;
  }

  tileAt(map: RuntimeMapState, x: number, y: number): TileKind {
    if (!this.inBounds(map, x, y)) return 'wall';
    return map.tiles[y][x];
  }

  getQuantumWarpTarget(
    mapId: MapId,
    x: number,
    y: number,
  ): { dest: Point; label: string; color: string } | null {
    const warps = MAP_DEFINITIONS[mapId].warps;
    if (!warps) return null;
    for (const w of warps) {
      if (w.a.x === x && w.a.y === y) return { dest: w.b, label: w.label, color: w.color };
      if (w.b.x === x && w.b.y === y) return { dest: w.a, label: w.label, color: w.color };
    }
    return null;
  }

  activeMembraneAt(map: RuntimeMapState, x: number, y: number, ignoreId?: string): MembraneEntity | null {
    for (const m of map.membranes) {
      if (m.defeated || m.id === ignoreId) continue;
      if (m.x === x && m.y === y) return m;
    }
    return null;
  }

  crateAt(map: RuntimeMapState, x: number, y: number, ignoreId?: string): CrateEntity | null {
    for (const c of map.crates) {
      if (c.id === ignoreId) continue;
      if (c.x === x && c.y === y) return c;
    }
    return null;
  }

  isBlockedForActor(
    map: RuntimeMapState,
    x: number,
    y: number,
    floating = false,
    ignoreActorId?: string,
  ): boolean {
    if (!this.inBounds(map, x, y)) return true;
    if (!isTileWalkable(map.tiles[y][x], floating)) return true;
    if (ignoreActorId !== 'player' && map.tiles[y][x] === 'portal') return true;
    if (ignoreActorId !== 'player' && this.player.x === x && this.player.y === y) return true;
    if (this.activeMembraneAt(map, x, y, ignoreActorId)) return true;
    if (this.crateAt(map, x, y, ignoreActorId)) return true;
    return false;
  }

  // ─── Selection, Hover & Toggle Controls ───

  selectSkill(skillId: SubjectId | null): void {
    if (this.phase !== 'playing') return;
    if (skillId === null || this.selectedSkillId === skillId) {
      this.selectedSkillId = null;
      this.emit({ type: 'sound', sfx: 'ui' });
      this.notifyChange(false);
      return;
    }
    const spec = SUBJECT_MAP[skillId];
    // Self-cast skills execute immediately on press/click for buttery ergonomics!
    if (spec.targetPattern === 'self') {
      this.castSkill(skillId, { x: this.player.x, y: this.player.y });
      return;
    }
    this.selectedSkillId = skillId;
    this.emit({ type: 'sound', sfx: 'ui' });
    this.notifyChange(false);
  }

  toggleBike(): void {
    if (this.phase !== 'playing') return;
    this.player.bikeMode = !this.player.bikeMode;
    this.emit({ type: 'sound', sfx: this.player.bikeMode ? 'bike' : 'ui' });
    this.addLog(
      this.player.bikeMode
        ? '🚲 已跨上校园单车！在石板道、广场与木桥上每回合可直冲 2 格！'
        : '👟 已停好单车，切回步行模式。',
      'info',
    );
    this.notifyChange(false);
  }

  toggleChemMode(): void {
    if (this.phase !== 'playing') return;
    this.player.chemMode = this.player.chemMode === 'cryo' ? 'pyro' : 'cryo';
    this.emit({ type: 'sound', sfx: this.player.chemMode === 'cryo' ? 'cryo' : 'pyro' });
    this.addLog(
      this.player.chemMode === 'cryo'
        ? '❄️ 无机化学切为【制冷冰霜】：造冰滑道 + 缓速断招！'
        : '🔥 无机化学切为【加热焰爆】：灼热地板 + 融冰成水！',
      'info',
    );
    this.notifyChange(false);
  }

  setHoveredTile(tile: Point | null): void {
    const prev = this.hoveredTile;
    if (prev?.x === tile?.x && prev?.y === tile?.y) return;
    this.hoveredTile = tile;
    this.notifyChange(false);
  }

  fastTravel(targetMapId: MapId): void {
    if (this.phase !== 'playing') return;
    if (this.mode === 'campaign' && !this.visitedMaps.has(targetMapId)) {
      this.addLog('该区域尚未探索，请先通过校园方格通道抵达！', 'warn');
      this.notifyChange(false);
      return;
    }
    const def = MAP_DEFINITIONS[targetMapId];
    this.transitionToMap(targetMapId, def.defaultSpawn.x, def.defaultSpawn.y, `校车快传 → ${def.name}`, 'teleport');
  }

  // ─── Player Turn: Movement, Wait, Interact ───

  movePlayer(dir: Direction): boolean {
    if (this.phase !== 'playing') return false;
    this.selectedSkillId = null;

    const map = this.currentMap;
    const d = DIR_DELTA[dir];
    this.player.facing = dir;

    const nx = this.player.x + d.x;
    const ny = this.player.y + d.y;
    if (!this.inBounds(map, nx, ny)) return false;

    // 1. Check bumping into an active membrane -> Quick Textbook Nudge (6 dmg + 1 tile push!)
    const hitMem = this.activeMembraneAt(map, nx, ny);
    if (hitMem) {
      this.emit({
        type: 'move',
        entityId: 'player',
        from: { x: this.player.x, y: this.player.y },
        to: { x: nx, y: ny },
        style: 'walk',
      });
      this.emit({
        type: 'move',
        entityId: 'player',
        from: { x: nx, y: ny },
        to: { x: this.player.x, y: this.player.y },
        style: 'walk',
      });
      this.emit({ type: 'sound', sfx: 'push' });
      this.damageMembrane(map, hitMem, 6, '课本轻推');
      if (!hitMem.defeated) {
        this.pushMembrane(map, hitMem, d.x, d.y, 1, 'mechanics');
      }
      this.finishPlayerAction(true);
      return true;
    }

    // 2. Check bumping into a crate -> Sokoban push 1 tile!
    const crate = this.crateAt(map, nx, ny);
    if (crate) {
      const pushed = this.pushCrate(map, crate, d.x, d.y, 1);
      if (!pushed) {
        this.addLog('箱子后方被挡住了，试试用 [3] 力学猛推或绕行！', 'warn');
        this.emit({ type: 'sound', sfx: 'ui' });
        this.notifyChange(false);
        return false;
      }
      // Step into crate's vacated square if safe
      if (!this.crateAt(map, nx, ny) && isTileWalkable(this.tileAt(map, nx, ny))) {
        const from = { x: this.player.x, y: this.player.y };
        this.player.x = nx;
        this.player.y = ny;
        this.emit({ type: 'move', entityId: 'player', from, to: { x: nx, y: ny }, style: 'walk' });
      }
      this.updateMapSwitches(map);
      this.finishPlayerAction(true);
      return true;
    }

    // 3. Check walkable tile
    const nextTile = this.tileAt(map, nx, ny);
    if (!isTileWalkable(nextTile)) {
      // Auto-interact if bumping an adjacent shrine/coffee/cat/gate hint
      if (nextTile === 'gate_closed') {
        this.addLog('⚡ 能量门紧闭！请踩下或推箱子压住蓝色压感机关 [S]！', 'warn');
        this.emit({ type: 'sound', sfx: 'ui' });
        this.notifyChange(false);
      }
      return false;
    }

    const startTile = this.tileAt(map, this.player.x, this.player.y);
    const from = { x: this.player.x, y: this.player.y };

    let destX = nx;
    let destY = ny;
    let moveStyle: 'walk' | 'bike' | 'slide' = 'walk';

    // Bike 2-tile straight dash on path/plaza/bridge!
    if (
      this.player.bikeMode &&
      isTileFastForBike(startTile) &&
      isTileFastForBike(nextTile) &&
      nextTile !== 'portal' &&
      nextTile !== 'podium'
    ) {
      const nx2 = nx + d.x;
      const ny2 = ny + d.y;
      if (
        this.inBounds(map, nx2, ny2) &&
        isTileWalkable(this.tileAt(map, nx2, ny2)) &&
        !this.activeMembraneAt(map, nx2, ny2) &&
        !this.crateAt(map, nx2, ny2)
      ) {
        destX = nx2;
        destY = ny2;
        moveStyle = 'bike';
      }
    }

    this.player.x = destX;
    this.player.y = destY;

    // Ice slide!
    if (this.tileAt(map, destX, destY) === 'ice') {
      let sx = destX;
      let sy = destY;
      for (let step = 0; step < 8; step++) {
        const tx = sx + d.x;
        const ty = sy + d.y;
        if (
          !this.inBounds(map, tx, ty) ||
          !isTileWalkable(this.tileAt(map, tx, ty)) ||
          this.activeMembraneAt(map, tx, ty) ||
          this.crateAt(map, tx, ty)
        ) {
          break;
        }
        sx = tx;
        sy = ty;
        moveStyle = 'slide';
        if (this.tileAt(map, sx, sy) !== 'ice') break;
      }
      this.player.x = sx;
      this.player.y = sy;
    }

    this.emit({
      type: 'move',
      entityId: 'player',
      from,
      to: { x: this.player.x, y: this.player.y },
      style: moveStyle,
    });
    this.emit({ type: 'sound', sfx: moveStyle === 'bike' ? 'bike' : 'step' });

    // Check Switch activation
    this.updateMapSwitches(map);

    // Check Quantum Entanglement Warp pad!
    const landedTile = this.tileAt(map, this.player.x, this.player.y);
    if (landedTile === 'warp_a' || landedTile === 'warp_b') {
      const warp = this.getQuantumWarpTarget(map.mapId, this.player.x, this.player.y);
      if (warp) {
        const blocker = this.activeMembraneAt(map, warp.dest.x, warp.dest.y);
        const crateBlocker = this.crateAt(map, warp.dest.x, warp.dest.y);
        if (!blocker && !crateBlocker) {
          const wFrom = { x: this.player.x, y: this.player.y };
          this.player.x = warp.dest.x;
          this.player.y = warp.dest.y;
          this.emit({ type: 'burst', tile: wFrom, color: warp.color, style: 'ring' });
          this.emit({ type: 'burst', tile: warp.dest, color: warp.color, style: 'ring' });
          this.emit({ type: 'move', entityId: 'player', from: wFrom, to: warp.dest, style: 'swap' });
          this.emit({ type: 'popup', tile: warp.dest, text: `量子跃迁 ${warp.label}!`, color: warp.color, big: true });
          this.emit({ type: 'sound', sfx: 'warp' });
        } else if (blocker) {
          this.damageMembrane(map, blocker, 14, '量子坍缩');
          this.emit({ type: 'popup', tile: warp.dest, text: '量子坍缩 -14!', color: warp.color, big: true });
          this.emit({ type: 'sound', sfx: 'warp' });
        }
      }
    }

    // Check Portal / Wall Doorway transition!
    if (landedTile === 'portal') {
      const def = MAP_DEFINITIONS[this.currentMapId];
      const portal = findPortalAt(def, this.player.x, this.player.y);
      if (portal) {
        const targetMap = this.getOrInitMap(portal.targetMapId);
        let landX = portal.targetX;
        let landY = portal.targetY;
        if (portal.direction === 'east' || portal.direction === 'west') {
          const candY = portal.targetY + (this.player.y - portal.y);
          if (
            this.inBounds(targetMap, landX, candY) &&
            isTileWalkable(targetMap.tiles[candY][landX]) &&
            targetMap.tiles[candY][landX] !== 'portal' &&
            !this.activeMembraneAt(targetMap, landX, candY) &&
            !this.crateAt(targetMap, landX, candY)
          ) {
            landY = candY;
          }
        } else if (portal.direction === 'north' || portal.direction === 'south') {
          const candX = portal.targetX + (this.player.x - portal.x);
          if (
            this.inBounds(targetMap, candX, landY) &&
            isTileWalkable(targetMap.tiles[landY][candX]) &&
            targetMap.tiles[landY][candX] !== 'portal' &&
            !this.activeMembraneAt(targetMap, candX, landY) &&
            !this.crateAt(targetMap, candX, landY)
          ) {
            landX = candX;
          }
        }
        this.transitionToMap(portal.targetMapId, landX, landY, portal.label, portal.direction);
        return true;
      }
    }

    // Check stepping right onto Podium / Cat / Coffee / Soup / Shrine!
    if (
      landedTile === 'podium' ||
      landedTile === 'cat' ||
      landedTile === 'coffee' ||
      landedTile === 'soup' ||
      landedTile === 'shrine'
    ) {
      this.triggerInteractableAt(map, this.player.x, this.player.y);
      if (this.phase !== 'playing') return true;
    }

    this.finishPlayerAction(true);
    return true;
  }

  waitTurn(): void {
    if (this.phase !== 'playing') return;
    this.selectedSkillId = null;
    const gain = Math.min(3, this.player.maxFocus - this.player.focus);
    this.player.focus += gain;
    this.emit({ type: 'sound', sfx: 'step' });
    if (gain > 0) {
      this.emit({
        type: 'popup',
        tile: { x: this.player.x, y: this.player.y },
        text: `休整 +${gain} 精神`,
        color: '#3f7fd4',
      });
    }
    this.finishPlayerAction(true);
  }

  interactAdjacent(): boolean {
    if (this.phase !== 'playing') return false;
    const map = this.currentMap;
    const candidates: Point[] = [
      { x: this.player.x, y: this.player.y },
      ...ORTHO_DIRS.map((dir) => ({
        x: this.player.x + DIR_DELTA[dir].x,
        y: this.player.y + DIR_DELTA[dir].y,
      })),
    ];

    for (const pt of candidates) {
      if (this.triggerInteractableAt(map, pt.x, pt.y)) {
        if (this.phase === 'playing') {
          this.notifyChange(true);
        }
        return true;
      }
    }

    // Check bowing to a nearby defeated Boss
    const nearDefeatedBoss = map.membranes.find(
      (m) => m.isBoss && m.defeated && manhattan(m, this.player) <= 2,
    );
    if (nearDefeatedBoss) {
      this.player.focus = Math.min(this.player.maxFocus, this.player.focus + 2);
      this.emit({ type: 'sound', sfx: 'ui' });
      this.emit({
        type: 'popup',
        tile: { x: nearDefeatedBoss.x, y: nearDefeatedBoss.y },
        text: '互相膜拜 +2 精神',
        color: '#dd8d28',
      });
      this.addLog(`你向已膜服的【${nearDefeatedBoss.name}】礼貌回礼，心境更加从容！`, 'good');
      this.notifyChange(false);
      return true;
    }

    return false;
  }

  private triggerInteractableAt(map: RuntimeMapState, x: number, y: number): boolean {
    const def = MAP_DEFINITIONS[map.mapId];
    const item = def.interactables.find((i) => i.x === x && i.y === y);
    if (!item) return false;

    if (item.kind === 'podium') {
      const activeLvl = this.getActiveLevel();
      if (activeLvl && activeLvl.targetMapId === map.mapId) {
        this.completeActiveClass(activeLvl);
        return true;
      }
      this.emit({ type: 'sound', sfx: 'ui' });
      this.addLog(`【${item.name}】：${item.description}`, 'info');
      return true;
    }

    if (map.usedInteractables.has(item.id)) {
      this.addLog(`【${item.name}】本轮已经互动过了，先继续赶课吧！`, 'info');
      return true;
    }

    map.usedInteractables.add(item.id);
    if (item.kind === 'cat') {
      this.save.stats.catsPetted++;
      this.player.focus = Math.min(this.player.maxFocus, this.player.focus + 8);
      this.player.hasteTurns = Math.max(this.player.hasteTurns, 2);
      this.player.extraActionReady = true;
      this.emit({ type: 'sound', sfx: 'cat' });
      this.emit({ type: 'burst', tile: { x, y }, color: '#f4a261', style: 'heal' });
      this.emit({ type: 'popup', tile: { x, y }, text: '撸猫 +8精神 · 双动!', color: '#e08943', big: true });
      this.addLog(`🐱 撸了【${item.name}】！精神力 +8，获得 2 回合「轻快双动」！`, 'good');
      return true;
    }

    if (item.kind === 'coffee') {
      this.player.focus = this.player.maxFocus;
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + 18);
      this.player.hasteTurns = Math.max(this.player.hasteTurns, 3);
      this.player.extraActionReady = true;
      this.emit({ type: 'sound', sfx: 'coffee' });
      this.emit({ type: 'burst', tile: { x, y }, color: '#c77f45', style: 'heal' });
      this.emit({ type: 'popup', tile: { x, y }, text: '1958 拿铁! 3回合双动!', color: '#b86b2c', big: true });
      this.addLog(`☕ 喝下【${item.name}】！精神回满、心态 +18，获得 3 回合「咖啡疾走」！`, 'good');
      return true;
    }

    if (item.kind === 'soup') {
      this.player.hp = this.player.maxHp;
      this.player.focus = this.player.maxFocus;
      this.emit({ type: 'sound', sfx: 'coffee' });
      this.emit({ type: 'burst', tile: { x, y }, color: '#4ca17b', style: 'heal' });
      this.emit({ type: 'popup', tile: { x, y }, text: '灵魂紫菜汤! 状态全满!', color: '#359c6a', big: true });
      this.addLog(`🥣 干了【${item.name}】！心态与精神瞬间全满！`, 'good');
      return true;
    }

    if (item.kind === 'shrine') {
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + 20);
      this.player.focus = Math.min(this.player.maxFocus, this.player.focus + 10);
      const bonusSub: SubjectId = this.getActiveLevel()?.subjectId ?? 'mathanalysis';
      this.grantSubjectXp(bonusSub, 45, { x, y });
      this.emit({ type: 'sound', sfx: 'gpa_up' });
      this.emit({ type: 'burst', tile: { x, y }, color: '#4480d6', style: 'ring' });
      this.addLog(`📜 在【${item.name}】速览笔记，心态 +20、精神 +10，并获得学科经验！`, 'good');
      return true;
    }

    return false;
  }

  private transitionToMap(
    targetMapId: MapId,
    targetX: number,
    targetY: number,
    label: string,
    direction: PortalDirection | 'teleport' = 'teleport',
  ): void {
    const fromMapId = this.currentMapId;
    this.currentMapId = targetMapId;
    this.visitedMaps.add(targetMapId);
    const map = this.getOrInitMap(targetMapId);
    this.player.x = targetX;
    this.player.y = targetY;
    this.selectedSkillId = null;
    this.hoveredTile = null;
    this.emit({ type: 'sound', sfx: 'portal' });
    this.emit({
      type: 'room_transition',
      direction,
      fromMapId,
      toMapId: targetMapId,
      label: MAP_DEFINITIONS[targetMapId].name,
    });
    if (direction === 'up' || direction === 'down' || direction === 'teleport') {
      this.emit({ type: 'burst', tile: { x: targetX, y: targetY }, color: '#3f7fd4', style: 'ring' });
    }
    this.recomputeAllIntents(map);
    this.addLog(`🗺️ ${label} — 抵达【${MAP_DEFINITIONS[targetMapId].name}】`, 'info');
    this.notifyChange(true);
  }

  private completeActiveClass(lvl: ClassLevelSpec): void {
    const onTime = this.levelTurnsUsed <= lvl.turnBudget;
    const xp = onTime ? lvl.rewardXp : Math.round(lvl.rewardXp * 0.65);
    const res = advanceSubjectProgress(
      this.save.subjectGpas,
      this.save.subjectProgress,
      lvl.subjectId,
      xp,
      this.save.profile.deptId,
    );
    this.recalcMaxFocus();

    if (!this.save.completedLevels.includes(lvl.index)) {
      this.save.completedLevels.push(lvl.index);
    }
    this.save.stats.classesAttended++;

    this.classClearSummary = {
      level: lvl,
      turnsUsed: this.levelTurnsUsed,
      turnBudget: lvl.turnBudget,
      onTime,
      xpEarned: xp,
      newSubjectGpa: res.newGpa,
    };

    this.emit({ type: 'sound', sfx: 'class_clear' });
    this.emit({
      type: 'popup',
      tile: { x: this.player.x, y: this.player.y },
      text: onTime ? '准点满分签到!' : '踩点签到成功!',
      color: '#dd8d28',
      big: true,
    });
    this.addLog(
      `🎓 完成【${lvl.title}】！（耗时 ${this.levelTurnsUsed}/${lvl.turnBudget} 回合，${SUBJECT_MAP[lvl.subjectId].short} GPA → ${res.newGpa.toFixed(1)}）`,
      'good',
    );

    if (lvl.index >= CLASS_LEVELS.length - 1) {
      this.phase = 'semester_victory';
    } else {
      this.phase = 'class_clear';
    }
    this.notifyChange(true);
  }

  // ─── Skill Preview & Execution ───

  getSkillPreview(skillId: SubjectId, hover: Point | null = this.hoveredTile): SkillPreview {
    const map = this.currentMap;
    const spec = SUBJECT_MAP[skillId];
    const subGpa = this.save.subjectGpas[skillId] ?? 1.3;
    const cost = calcSkillCost(skillId, subGpa);
    const range = calcSkillRange(skillId, subGpa);
    const awake37 = subGpa >= 3.7;
    const validTiles: Point[] = [];

    if (spec.targetPattern === 'self') {
      validTiles.push({ x: this.player.x, y: this.player.y });
    } else if (spec.targetPattern === 'line') {
      for (const dir of ORTHO_DIRS) {
        const d = DIR_DELTA[dir];
        for (let step = 1; step <= range; step++) {
          const tx = this.player.x + d.x * step;
          const ty = this.player.y + d.y * step;
          if (!this.inBounds(map, tx, ty) || isTileOpaqueToLine(this.tileAt(map, tx, ty))) break;
          validTiles.push({ x: tx, y: ty });
          if (!awake37 && (this.activeMembraneAt(map, tx, ty) || this.crateAt(map, tx, ty))) break;
        }
      }
    } else if (spec.targetPattern === 'push_or_crate') {
      for (const dir of ORTHO_DIRS) {
        const d = DIR_DELTA[dir];
        for (let step = 1; step <= range; step++) {
          const tx = this.player.x + d.x * step;
          const ty = this.player.y + d.y * step;
          if (!this.inBounds(map, tx, ty) || isTileOpaqueToLine(this.tileAt(map, tx, ty))) break;
          const tile = this.tileAt(map, tx, ty);
          const hasTarget = Boolean(this.activeMembraneAt(map, tx, ty) || this.crateAt(map, tx, ty));
          if (hasTarget || isTileWalkable(tile)) {
            validTiles.push({ x: tx, y: ty });
          }
          if (hasTarget) break;
        }
      }
    } else if (spec.targetPattern === 'dash_line') {
      for (const dir of ORTHO_DIRS) {
        const d = DIR_DELTA[dir];
        for (let step = 1; step <= range; step++) {
          const tx = this.player.x + d.x * step;
          const ty = this.player.y + d.y * step;
          if (!this.inBounds(map, tx, ty)) break;
          const tile = this.tileAt(map, tx, ty);
          if (tile === 'wall' || tile === 'hedge' || tile === 'gate_closed') break;
          // Can land on any walkable unoccupied square along the ray (even across water/enemies!)
          if (isTileWalkable(tile) && !this.activeMembraneAt(map, tx, ty) && !this.crateAt(map, tx, ty)) {
            validTiles.push({ x: tx, y: ty });
          }
        }
      }
    } else if (spec.targetPattern === 'any_entity_or_crate') {
      for (const m of map.membranes) {
        if (!m.defeated && manhattan(this.player, m) <= range) {
          validTiles.push({ x: m.x, y: m.y });
        }
      }
      for (const c of map.crates) {
        if (manhattan(this.player, c) <= range) {
          validTiles.push({ x: c.x, y: c.y });
        }
      }
    } else if (spec.targetPattern === 'lob_cross' || spec.targetPattern === 'lob_bio') {
      for (let dy = -range; dy <= range; dy++) {
        for (let dx = -range; dx <= range; dx++) {
          const dist = Math.abs(dx) + Math.abs(dy);
          if (dist < 1 || dist > range) continue;
          const tx = this.player.x + dx;
          const ty = this.player.y + dy;
          if (!this.inBounds(map, tx, ty)) continue;
          if (this.tileAt(map, tx, ty) !== 'wall') {
            validTiles.push({ x: tx, y: ty });
          }
        }
      }
    }

    const validHover = hover && validTiles.some((t) => samePoint(t, hover)) ? hover : null;
    const affectedTiles: Point[] = [];
    const pushArrows: PushPreviewArrow[] = [];
    let summary = spec.shortTip;

    if (validHover) {
      if (skillId === 'mathanalysis') {
        const dx = Math.sign(validHover.x - this.player.x);
        const dy = Math.sign(validHover.y - this.player.y);
        for (let step = 1; step <= range; step++) {
          const tx = this.player.x + dx * step;
          const ty = this.player.y + dy * step;
          if (!this.inBounds(map, tx, ty) || isTileOpaqueToLine(this.tileAt(map, tx, ty))) break;
          affectedTiles.push({ x: tx, y: ty });
          const mem = this.activeMembraneAt(map, tx, ty);
          if (mem) {
            if (awake37) {
              pushArrows.push(this.simulatePushArrow(map, mem.x, mem.y, dx, dy, 1, mem.floating));
            } else {
              break;
            }
          }
        }
        summary = awake37 ? '穿透整行 + 击退 1 格' : '直线穿刺';
      } else if (skillId === 'linearalgebra') {
        affectedTiles.push(validHover, { x: this.player.x, y: this.player.y });
        pushArrows.push({
          from: { x: this.player.x, y: this.player.y },
          to: validHover,
          outcome: 'move',
        });
        pushArrows.push({
          from: validHover,
          to: { x: this.player.x, y: this.player.y },
          outcome: 'move',
        });
        if (awake37) {
          for (const dir of ORTHO_DIRS) {
            const ax = this.player.x + DIR_DELTA[dir].x;
            const ay = this.player.y + DIR_DELTA[dir].y;
            if (this.inBounds(map, ax, ay)) affectedTiles.push({ x: ax, y: ay });
          }
        }
        summary = '换位 + 冻结意图';
      } else if (skillId === 'mechanics') {
        affectedTiles.push(validHover);
        const mem = this.activeMembraneAt(map, validHover.x, validHover.y);
        const crate = this.crateAt(map, validHover.x, validHover.y);
        if (mem || crate) {
          const dx = Math.sign(validHover.x - this.player.x);
          const dy = Math.sign(validHover.y - this.player.y);
          const dist = (awake37 ? 3 : 2) + (mem && mem.status.heated > 0 ? 1 : 0);
          const arrow = this.simulatePushArrow(
            map,
            validHover.x,
            validHover.y,
            dx,
            dy,
            dist,
            mem?.floating ?? false,
          );
          pushArrows.push(arrow);
          const outcomeText: Record<PushPreviewArrow['outcome'], string> = {
            move: `击退 ${dist} 格`,
            wall_slam: '撞墙 +12 晕',
            bump: '互撞各 +12',
            drown: mem?.isBoss ? '落水 +38 晕' : '落水秒服',
            slide: '冰面滑行',
          };
          summary = outcomeText[arrow.outcome];
        } else {
          summary = '空地造箱';
        }
      } else if (skillId === 'electromagnetism') {
        const dx = Math.sign(validHover.x - this.player.x);
        const dy = Math.sign(validHover.y - this.player.y);
        const steps = manhattan(this.player, validHover);
        let touchesWater = false;
        for (let s = 1; s <= steps; s++) {
          const tx = this.player.x + dx * s;
          const ty = this.player.y + dy * s;
          affectedTiles.push({ x: tx, y: ty });
          if (this.tileAt(map, tx, ty) === 'water') touchesWater = true;
        }
        if (touchesWater) {
          const waterTiles = this.collectConnectedWater(map, affectedTiles);
          for (const wt of waterTiles) {
            if (!affectedTiles.some((t) => samePoint(t, wt))) affectedTiles.push(wt);
          }
          summary = `全湖感电 +18（${waterTiles.length}格）`;
        } else {
          summary = '直线闪现电击';
        }
      } else if (skillId === 'chemistry' || skillId === 'biology') {
        const cross = [
          validHover,
          ...ORTHO_DIRS.map((dir) => ({
            x: validHover.x + DIR_DELTA[dir].x,
            y: validHover.y + DIR_DELTA[dir].y,
          })),
        ];
        for (const pt of cross) {
          if (this.inBounds(map, pt.x, pt.y) && this.tileAt(map, pt.x, pt.y) !== 'wall') {
            affectedTiles.push(pt);
          }
        }
        if (skillId === 'chemistry') {
          summary = this.player.chemMode === 'cryo' ? '❄️ 十字造冰' : '🔥 十字融冰灼烧';
        } else {
          summary = '☣️ 十字中毒传染';
        }
      }
    }

    return {
      subjectId: skillId,
      validTiles,
      hoveredTile: validHover,
      affectedTiles,
      pushArrows,
      canCast: this.player.focus >= cost,
      cost,
      summary,
    };
  }

  private simulatePushArrow(
    map: RuntimeMapState,
    startX: number,
    startY: number,
    dx: number,
    dy: number,
    distance: number,
    floating: boolean,
  ): PushPreviewArrow {
    let cx = startX;
    let cy = startY;
    let outcome: PushPreviewArrow['outcome'] = 'move';
    let remaining = distance;
    let safety = 0;

    while (remaining > 0 && safety < 12) {
      safety++;
      const nx = cx + dx;
      const ny = cy + dy;
      if (!this.inBounds(map, nx, ny)) {
        outcome = 'wall_slam';
        break;
      }
      const tile = this.tileAt(map, nx, ny);
      if (tile === 'wall' || tile === 'hedge' || tile === 'gate_closed') {
        outcome = 'wall_slam';
        break;
      }
      if (this.activeMembraneAt(map, nx, ny) || this.crateAt(map, nx, ny)) {
        outcome = 'bump';
        break;
      }
      cx = nx;
      cy = ny;
      if (tile === 'water' && !floating) {
        outcome = 'drown';
        break;
      }
      if (tile === 'ice') {
        outcome = 'slide';
        continue; // slide freely on ice without spending push remaining!
      }
      remaining--;
    }

    return { from: { x: startX, y: startY }, to: { x: cx, y: cy }, outcome };
  }

  castSkill(skillId: SubjectId, target: Point): boolean {
    if (this.phase !== 'playing') return false;
    const map = this.currentMap;
    const preview = this.getSkillPreview(skillId, target);
    const subGpa = this.save.subjectGpas[skillId] ?? 1.3;
    const awake37 = subGpa >= 3.7;
    const weightedGpa = calcWeightedGpa(this.save.subjectGpas);

    if (!preview.validTiles.some((t) => samePoint(t, target))) {
      return false;
    }
    if (this.player.focus < preview.cost) {
      this.addLog('精神力不足！按 [8] 翻看《摸鱼小说》或 [Space] 休整回复！', 'warn');
      this.emit({ type: 'sound', sfx: 'ui' });
      this.notifyChange(false);
      return false;
    }

    this.player.focus -= preview.cost;
    this.selectedSkillId = null;

    let consumesTurn = true;
    let xpGain = 16;

    if (target.x !== this.player.x || target.y !== this.player.y) {
      this.player.facing = dirFromDelta(target.x - this.player.x, target.y - this.player.y);
    }

    switch (skillId) {
      case 'mathanalysis': {
        const dx = Math.sign(target.x - this.player.x);
        const dy = Math.sign(target.y - this.player.y);
        const range = calcSkillRange(skillId, subGpa);
        let endPt: Point = { x: this.player.x, y: this.player.y };
        let hits = 0;

        for (let step = 1; step <= range; step++) {
          const tx = this.player.x + dx * step;
          const ty = this.player.y + dy * step;
          if (!this.inBounds(map, tx, ty) || isTileOpaqueToLine(this.tileAt(map, tx, ty))) break;
          endPt = { x: tx, y: ty };

          const mem = this.activeMembraneAt(map, tx, ty);
          if (mem) {
            hits++;
            const mult = calcSkillDamageBonus(subGpa, weightedGpa, mem.gpa);
            const dmg = Math.round((awake37 ? 18 : 14) * mult);
            this.damageMembrane(map, mem, dmg, '数列穿刺');
            if (awake37 && !mem.defeated) {
              mem.status.shrunk = Math.max(mem.status.shrunk, 2);
              this.emit({ type: 'popup', tile: { x: mem.x, y: mem.y }, text: 'lim→0 萎缩!', color: '#3f7fd4' });
              this.pushMembrane(map, mem, dx, dy, 1, 'mathanalysis');
            }
            if (!awake37) break;
          } else if (!awake37 && this.crateAt(map, tx, ty)) {
            break;
          }
        }
        this.emit({ type: 'beam', from: { x: this.player.x, y: this.player.y }, to: endPt, color: '#3f7fd4', width: awake37 ? 7 : 4 });
        this.emit({ type: 'sound', sfx: 'math' });
        xpGain += hits * 10;
        break;
      }

      case 'linearalgebra': {
        const mem = this.activeMembraneAt(map, target.x, target.y);
        const crate = this.crateAt(map, target.x, target.y);
        const pFrom = { x: this.player.x, y: this.player.y };

        if (mem) {
          // Ensure player doesn't land on water if swapping with floating Boss!
          if (!isTileWalkable(this.tileAt(map, mem.x, mem.y), false)) {
            this.player.focus += preview.cost;
            this.addLog('目标正浮在湖面上，无法直接转置落脚！', 'warn');
            this.notifyChange(false);
            return false;
          }
          const mFrom = { x: mem.x, y: mem.y };
          this.player.x = mFrom.x;
          this.player.y = mFrom.y;
          mem.x = pFrom.x;
          mem.y = pFrom.y;
          mem.status.stunned = Math.max(mem.status.stunned, 1);
          mem.intent = null;

          this.emit({ type: 'move', entityId: 'player', from: pFrom, to: mFrom, style: 'swap' });
          this.emit({ type: 'move', entityId: mem.id, from: mFrom, to: pFrom, style: 'swap' });
          this.emit({ type: 'burst', tile: pFrom, color: '#7858cf', style: 'ring' });
          this.emit({ type: 'burst', tile: mFrom, color: '#7858cf', style: 'ring' });
          this.emit({ type: 'sound', sfx: 'swap' });

          const mult = calcSkillDamageBonus(subGpa, weightedGpa, mem.gpa);
          this.damageMembrane(map, mem, Math.round(10 * mult), '矩阵转置');
          this.addLog(`⊞ 矩阵转置！与【${mem.name}】互换位置并锁定其本回合行动！`, 'combo');
          xpGain += 14;

          if (awake37) {
            for (const dir of ORTHO_DIRS) {
              const d = DIR_DELTA[dir];
              const adj = this.activeMembraneAt(map, pFrom.x + d.x, pFrom.y + d.y, mem.id);
              if (adj) {
                this.damageMembrane(map, adj, 10, '正交震荡');
              }
            }
          }
        } else if (crate) {
          const cFrom = { x: crate.x, y: crate.y };
          this.player.x = cFrom.x;
          this.player.y = cFrom.y;
          crate.x = pFrom.x;
          crate.y = pFrom.y;
          this.emit({ type: 'move', entityId: 'player', from: pFrom, to: cFrom, style: 'swap' });
          this.emit({ type: 'move', entityId: crate.id, from: cFrom, to: pFrom, style: 'swap' });
          this.emit({ type: 'sound', sfx: 'swap' });
          this.addLog('⊞ 矩阵转置：与刚体箱瞬间换位！', 'combo');
        }
        this.updateMapSwitches(map);
        break;
      }

      case 'mechanics': {
        const mem = this.activeMembraneAt(map, target.x, target.y);
        const crate = this.crateAt(map, target.x, target.y);
        const dx = Math.sign(target.x - this.player.x);
        const dy = Math.sign(target.y - this.player.y);

        if (mem) {
          const dist = (awake37 ? 3 : 2) + (mem.status.heated > 0 ? 1 : 0);
          const mult = calcSkillDamageBonus(subGpa, weightedGpa, mem.gpa);
          const dmg = Math.round((awake37 ? 16 : 12) * mult);
          this.emit({ type: 'sound', sfx: 'push' });
          this.pushMembrane(map, mem, dx, dy, dist, 'mechanics');
          if (!mem.defeated) {
            this.damageMembrane(map, mem, dmg, '刚体猛推');
          }
          xpGain += 12;
        } else if (crate) {
          const dist = awake37 ? 3 : 2;
          this.emit({ type: 'sound', sfx: 'push' });
          this.pushCrate(map, crate, dx, dy, dist);
          this.updateMapSwitches(map);
          xpGain += 8;
        } else {
          // Drop a fresh physics crate on empty walkable tile!
          const spawnedBoxes = map.crates.filter((c) => c.kind === 'physics_box');
          if (spawnedBoxes.length >= 6) {
            const oldestIdx = map.crates.findIndex((c) => c.kind === 'physics_box');
            if (oldestIdx >= 0) map.crates.splice(oldestIdx, 1);
          }
          map.crates.push({
            id: `pbox_${this.nextCrateSeq++}`,
            x: target.x,
            y: target.y,
            kind: 'physics_box',
          });
          this.emit({ type: 'burst', tile: target, color: '#d46b3b', style: 'ring' });
          this.emit({ type: 'popup', tile: target, text: '投下刚体箱!', color: '#d46b3b' });
          this.emit({ type: 'sound', sfx: 'push' });
          this.updateMapSwitches(map);
          this.addLog('⚙ 在方格上召唤了「力学刚体箱」！（可挡膜、撞击、踩机关或推进水里造桥）', 'info');
        }
        break;
      }

      case 'electromagnetism': {
        const pFrom = { x: this.player.x, y: this.player.y };
        const dx = Math.sign(target.x - pFrom.x);
        const dy = Math.sign(target.y - pFrom.y);
        const steps = manhattan(pFrom, target);
        const pathTiles: Point[] = [];
        let touchesWater = false;
        let hits = 0;

        for (let s = 1; s <= steps; s++) {
          const tx = pFrom.x + dx * s;
          const ty = pFrom.y + dy * s;
          pathTiles.push({ x: tx, y: ty });
          if (this.tileAt(map, tx, ty) === 'water') touchesWater = true;
          const mem = this.activeMembraneAt(map, tx, ty);
          if (mem) {
            hits++;
            const mult = calcSkillDamageBonus(subGpa, weightedGpa, mem.gpa);
            this.damageMembrane(map, mem, Math.round((awake37 ? 16 : 12) * mult), '洛伦兹电弧');
          }
        }

        this.player.x = target.x;
        this.player.y = target.y;
        this.emit({ type: 'move', entityId: 'player', from: pFrom, to: target, style: 'dash' });
        this.emit({ type: 'beam', from: pFrom, to: target, color: '#2596cc', width: 6 });
        this.emit({ type: 'sound', sfx: 'zap' });

        if (touchesWater) {
          const waterTiles = this.collectConnectedWater(map, pathTiles);
          this.triggerWaterChainLightning(map, waterTiles, awake37 ? 24 : 18);
          xpGain += 16;
        }
        if (awake37) {
          this.player.lorentzTurns = 2;
          this.emit({ type: 'burst', tile: target, color: '#2596cc', style: 'zap' });
          this.addLog('⚡ 3.7 洛伦兹斥力环激活！贴身来袭之膜将被弹飞！', 'combo');
        }
        this.updateMapSwitches(map);
        xpGain += hits * 10;
        break;
      }

      case 'chemistry': {
        const isCryo = this.player.chemMode === 'cryo';
        const cross = [
          target,
          ...ORTHO_DIRS.map((dir) => ({ x: target.x + DIR_DELTA[dir].x, y: target.y + DIR_DELTA[dir].y })),
        ];
        this.emit({ type: 'sound', sfx: isCryo ? 'cryo' : 'pyro' });
        let hits = 0;

        for (const pt of cross) {
          if (!this.inBounds(map, pt.x, pt.y)) continue;
          const tile = this.tileAt(map, pt.x, pt.y);
          if (tile === 'wall' || tile === 'gate_closed') continue;

          this.emit({
            type: 'burst',
            tile: pt,
            color: isCryo ? '#4db8f0' : '#ef6c3b',
            style: isCryo ? 'ice' : 'fire',
          });

          if (isCryo) {
            if (tile === 'water' || tile === 'grass' || tile === 'path' || tile === 'plaza' || tile === 'floor') {
              map.tiles[pt.y][pt.x] = 'ice';
            }
            if (map.overlays[pt.y][pt.x].kind === 'heated') {
              map.overlays[pt.y][pt.x] = { kind: 'none', turns: 0 };
            }
          } else {
            if (tile === 'ice') {
              map.tiles[pt.y][pt.x] = 'water';
              this.emit({ type: 'popup', tile: pt, text: '融冰成水!', color: '#3f9cd4' });
              const victim = this.activeMembraneAt(map, pt.x, pt.y);
              if (victim && !victim.floating) {
                this.handleWaterFall(map, victim, victim.x, victim.y);
              }
            } else if (isTileWalkable(tile)) {
              map.overlays[pt.y][pt.x] = { kind: 'heated', turns: 4 };
            }
          }

          const mem = this.activeMembraneAt(map, pt.x, pt.y);
          if (mem) {
            hits++;
            const mult = calcSkillDamageBonus(subGpa, weightedGpa, mem.gpa);
            const base = isCryo ? (awake37 ? 14 : 10) : (awake37 ? 18 : 14);
            this.damageMembrane(map, mem, Math.round(base * mult), isCryo ? '制冷烧瓶' : '焰爆烧瓶');
            if (!mem.defeated) {
              if (isCryo) {
                mem.status.chilled = Math.max(mem.status.chilled, 2);
                if (awake37) {
                  mem.status.stunned = Math.max(mem.status.stunned, 1);
                  mem.intent = null;
                }
              } else {
                mem.status.heated = Math.max(mem.status.heated, 3);
              }
            }
          }
        }
        xpGain += hits * 8;
        break;
      }

      case 'programming': {
        this.player.firewallTurns = Math.max(this.player.firewallTurns, 2);
        this.emit({ type: 'burst', tile: { x: this.player.x, y: this.player.y }, color: '#4de0d0', style: 'shield' });
        this.emit({ type: 'sound', sfx: 'shield' });

        if (awake37 && this.player.firewallFreeCd <= 0) {
          this.player.firewallFreeCd = 3;
          consumesTurn = false;
          this.emit({
            type: 'popup',
            tile: { x: this.player.x, y: this.player.y },
            text: '异步防火墙! 不耗回合!',
            color: '#2eb8ac',
            big: true,
          });
          this.addLog('⌘ 3.7 异步防火墙瞬发！本回合不消耗行动权！', 'combo');
        } else {
          this.emit({
            type: 'popup',
            tile: { x: this.player.x, y: this.player.y },
            text: '防火墙 2回合!',
            color: '#4e67a8',
          });
          this.addLog('⌘ 逻辑防火墙展开：2 回合免疫伤害与掉 GPA，并反伤近身膜拜！', 'good');
        }
        break;
      }

      case 'biology': {
        const cross = [
          target,
          ...ORTHO_DIRS.map((dir) => ({ x: target.x + DIR_DELTA[dir].x, y: target.y + DIR_DELTA[dir].y })),
        ];
        this.emit({ type: 'sound', sfx: 'bio' });
        let hits = 0;
        for (const pt of cross) {
          if (!this.inBounds(map, pt.x, pt.y)) continue;
          const tile = this.tileAt(map, pt.x, pt.y);
          if (tile === 'wall' || tile === 'gate_closed' || tile === 'water') continue;
          map.overlays[pt.y][pt.x] = { kind: 'bio', turns: awake37 ? 5 : 4 };
          this.emit({ type: 'burst', tile: pt, color: '#64c450', style: 'bio' });
          const mem = this.activeMembraneAt(map, pt.x, pt.y);
          if (mem) {
            hits++;
            this.damageMembrane(map, mem, awake37 ? 12 : 8, '生安菌落');
            if (!mem.defeated) {
              mem.status.poisoned = Math.max(mem.status.poisoned, awake37 ? 4 : 3);
            }
          }
        }
        xpGain += hits * 10;
        break;
      }

      case 'novel': {
        const gpaScale = Math.max(0.55, 1.15 - (weightedGpa - 1.0) * 0.16);
        const focusGain = Math.max(6, Math.round(11 * gpaScale));
        const hpGain = Math.max(6, Math.round(10 * gpaScale));
        this.player.focus = Math.min(this.player.maxFocus, this.player.focus + focusGain);
        this.player.hp = Math.min(this.player.maxHp, this.player.hp + hpGain);
        if (awake37) {
          this.player.hasteTurns = Math.max(this.player.hasteTurns, 1);
          this.player.extraActionReady = true;
        }
        this.emit({ type: 'burst', tile: { x: this.player.x, y: this.player.y }, color: '#e6a84c', style: 'heal' });
        this.emit({
          type: 'popup',
          tile: { x: this.player.x, y: this.player.y },
          text: `摸鱼 +${focusGain}精神 +${hpGain}心态`,
          color: '#c9883e',
        });
        this.emit({ type: 'sound', sfx: 'novel' });
        this.addLog(`📖 偷看《摸鱼小说》翻页回神：精神 +${focusGain}、心态 +${hpGain}！`, 'good');
        xpGain = 12;
        break;
      }
    }

    this.grantSubjectXp(skillId, xpGain, { x: this.player.x, y: this.player.y });
    this.finishPlayerAction(consumesTurn);
    return true;
  }

  // ─── Push, Collision, Water & Switch Physics ───

  private pushMembrane(
    map: RuntimeMapState,
    mem: MembraneEntity,
    dx: number,
    dy: number,
    distance: number,
    sourceSkill: SubjectId,
  ): void {
    const start = { x: mem.x, y: mem.y };
    let remaining = distance;
    let safety = 0;

    while (remaining > 0 && safety < 12 && !mem.defeated) {
      safety++;
      const nx = mem.x + dx;
      const ny = mem.y + dy;

      if (!this.inBounds(map, nx, ny)) {
        this.applyWallSlam(map, mem);
        break;
      }
      const tile = this.tileAt(map, nx, ny);
      if (tile === 'wall' || tile === 'hedge' || tile === 'gate_closed') {
        this.applyWallSlam(map, mem);
        break;
      }

      const otherMem = this.activeMembraneAt(map, nx, ny, mem.id);
      if (otherMem) {
        this.emit({ type: 'sound', sfx: 'wall_slam' });
        this.emit({ type: 'shake', intensity: 6 });
        this.emit({ type: 'popup', tile: { x: nx, y: ny }, text: '双膜互撞 +12!', color: '#e05a47', big: true });
        this.addLog(`💥 【${mem.name}】与【${otherMem.name}】剧烈互撞，双方各受 12 点撞击伤害！`, 'combo');
        this.damageMembrane(map, mem, 12, '双膜互撞');
        this.damageMembrane(map, otherMem, 12, '双膜互撞');
        this.grantSubjectXp(sourceSkill, 10, { x: nx, y: ny });
        break;
      }

      const crate = this.crateAt(map, nx, ny);
      if (crate) {
        this.emit({ type: 'sound', sfx: 'wall_slam' });
        this.emit({ type: 'shake', intensity: 5 });
        this.emit({ type: 'popup', tile: { x: nx, y: ny }, text: '撞箱眩晕 +10!', color: '#d46b3b', big: true });
        this.damageMembrane(map, mem, 10, '撞击刚体箱');
        if (!mem.defeated) {
          mem.status.stunned = Math.max(mem.status.stunned, 1);
          mem.intent = null;
        }
        this.pushCrate(map, crate, dx, dy, 1);
        break;
      }

      mem.x = nx;
      mem.y = ny;

      if (tile === 'water' && !mem.floating) {
        this.emit({
          type: 'move',
          entityId: mem.id,
          from: start,
          to: { x: mem.x, y: mem.y },
          style: 'knockback',
        });
        this.handleWaterFall(map, mem, start.x, start.y);
        return;
      }

      if (tile === 'warp_a' || tile === 'warp_b') {
        const warp = this.getQuantumWarpTarget(map.mapId, mem.x, mem.y);
        if (warp) {
          const destMem = this.activeMembraneAt(map, warp.dest.x, warp.dest.y, mem.id);
          const destCrate = this.crateAt(map, warp.dest.x, warp.dest.y);
          const destPlayer = this.player.x === warp.dest.x && this.player.y === warp.dest.y;
          this.emit({ type: 'burst', tile: { x: mem.x, y: mem.y }, color: warp.color, style: 'ring' });
          this.emit({ type: 'burst', tile: warp.dest, color: warp.color, style: 'ring' });
          this.emit({ type: 'sound', sfx: 'warp' });
          if (!destMem && !destCrate && !destPlayer) {
            const preWarp = { x: mem.x, y: mem.y };
            mem.x = warp.dest.x;
            mem.y = warp.dest.y;
            mem.intent = null;
            this.emit({ type: 'move', entityId: mem.id, from: preWarp, to: warp.dest, style: 'swap' });
            this.emit({ type: 'popup', tile: warp.dest, text: `量子传膜 ${warp.label}!`, color: warp.color, big: true });
            break;
          } else if (destMem) {
            this.emit({ type: 'popup', tile: warp.dest, text: '量子坍缩互撞 +14!', color: warp.color, big: true });
            this.damageMembrane(map, mem, 14, '量子坍缩');
            this.damageMembrane(map, destMem, 14, '量子坍缩');
            break;
          }
        }
      }

      if (tile === 'ice') {
        continue; // slide freely!
      }
      remaining--;
    }

    if (mem.x !== start.x || mem.y !== start.y) {
      this.emit({
        type: 'move',
        entityId: mem.id,
        from: start,
        to: { x: mem.x, y: mem.y },
        style: 'knockback',
      });
      this.updateMapSwitches(map);
      // Update intent cleanly if enemy got shifted mid-telegraph
      if (!mem.defeated && mem.status.stunned <= 0) {
        this.shiftIntentAfterPush(mem, mem.x - start.x, mem.y - start.y, map);
      }
    }
  }

  private applyWallSlam(map: RuntimeMapState, mem: MembraneEntity): void {
    this.save.stats.wallSlams++;
    this.emit({ type: 'sound', sfx: 'wall_slam' });
    this.emit({ type: 'shake', intensity: 6 });
    this.emit({
      type: 'popup',
      tile: { x: mem.x, y: mem.y },
      text: '撞墙晕眩 +12!',
      color: '#e05a47',
      big: true,
    });
    this.addLog(`💥 【${mem.name}】狠狠撞墙！额外受伤 +12 并晕眩 1 回合（打断意图）！`, 'combo');
    this.damageMembrane(map, mem, 12, '撞墙');
    if (!mem.defeated) {
      mem.status.stunned = Math.max(mem.status.stunned, 1);
      mem.intent = null;
    }
  }

  private handleWaterFall(map: RuntimeMapState, mem: MembraneEntity, safeX: number, safeY: number): void {
    this.emit({ type: 'sound', sfx: 'drown' });
    this.emit({ type: 'burst', tile: { x: mem.x, y: mem.y }, color: '#58b8e8', style: 'splash' });
    this.emit({ type: 'shake', intensity: 7 });

    if (mem.isBoss) {
      this.emit({
        type: 'popup',
        tile: { x: mem.x, y: mem.y },
        text: '巨佬落水 -38 晕!',
        color: '#2596cc',
        big: true,
      });
      this.addLog(`🌊 【${mem.name}】坠入湖水受到 38 点重创并晕眩，狼狈爬回岸边！`, 'combo');
      this.damageMembrane(map, mem, 38, '落水重创');
      if (!mem.defeated) {
        mem.x = safeX;
        mem.y = safeY;
        mem.status.stunned = Math.max(mem.status.stunned, 1);
        mem.intent = null;
      }
    } else {
      this.save.stats.drowns++;
      this.emit({
        type: 'popup',
        tile: { x: mem.x, y: mem.y },
        text: '落水秒服!',
        color: '#2596cc',
        big: true,
      });
      this.addLog(`🌊 漂亮！【${mem.name}】被推进水里直接落水膜服！`, 'combo');
      mem.x = safeX;
      mem.y = safeY;
      this.markMembraneDefeated(mem);
    }
  }

  private pushCrate(map: RuntimeMapState, crate: CrateEntity, dx: number, dy: number, distance: number): boolean {
    const start = { x: crate.x, y: crate.y };
    let moved = false;
    let remaining = distance;
    let safety = 0;

    while (remaining > 0 && safety < 12) {
      safety++;
      const nx = crate.x + dx;
      const ny = crate.y + dy;
      if (!this.inBounds(map, nx, ny)) break;
      const tile = this.tileAt(map, nx, ny);
      if (tile === 'wall' || tile === 'hedge' || tile === 'gate_closed') break;

      const hitMem = this.activeMembraneAt(map, nx, ny);
      if (hitMem) {
        this.emit({ type: 'sound', sfx: 'wall_slam' });
        this.emit({ type: 'popup', tile: { x: nx, y: ny }, text: '飞箱砸击 +14!', color: '#d46b3b', big: true });
        this.damageMembrane(map, hitMem, 14, '刚体飞箱');
        if (!hitMem.defeated) {
          hitMem.status.stunned = Math.max(hitMem.status.stunned, 1);
          hitMem.intent = null;
        }
        moved = true;
        break;
      }
      if (this.crateAt(map, nx, ny, crate.id)) break;
      if (this.player.x === nx && this.player.y === ny) break;

      crate.x = nx;
      crate.y = ny;
      moved = true;

      // Pushing a crate into water builds a makeshift wooden bridge!!
      if (tile === 'water') {
        map.tiles[ny][nx] = 'bridge';
        const idx = map.crates.findIndex((c) => c.id === crate.id);
        if (idx >= 0) map.crates.splice(idx, 1);
        this.emit({ type: 'burst', tile: { x: nx, y: ny }, color: '#58b8e8', style: 'splash' });
        this.emit({ type: 'popup', tile: { x: nx, y: ny }, text: '刚体填水成桥!', color: '#c89463', big: true });
        this.emit({ type: 'sound', sfx: 'drown' });
        this.addLog('🌉 刚体箱落入水面，化作了一格可通行的临时木桥！', 'combo');
        return true;
      }

      if (tile === 'warp_a' || tile === 'warp_b') {
        const warp = this.getQuantumWarpTarget(map.mapId, crate.x, crate.y);
        if (warp) {
          const destMem = this.activeMembraneAt(map, warp.dest.x, warp.dest.y);
          const destCrate = this.crateAt(map, warp.dest.x, warp.dest.y, crate.id);
          const destPlayer = this.player.x === warp.dest.x && this.player.y === warp.dest.y;
          this.emit({ type: 'sound', sfx: 'warp' });
          this.emit({ type: 'burst', tile: warp.dest, color: warp.color, style: 'ring' });
          if (!destMem && !destCrate && !destPlayer) {
            crate.x = warp.dest.x;
            crate.y = warp.dest.y;
            this.emit({ type: 'popup', tile: warp.dest, text: `箱体跃迁 ${warp.label}!`, color: warp.color });
            break;
          } else if (destMem) {
            this.damageMembrane(map, destMem, 14, '量子飞箱');
            if (!destMem.defeated) {
              destMem.status.stunned = Math.max(destMem.status.stunned, 1);
              destMem.intent = null;
            }
            this.emit({ type: 'popup', tile: warp.dest, text: '量子箱砸 +14 晕!', color: warp.color, big: true });
            break;
          }
        }
      }

      if (tile === 'ice') continue;
      remaining--;
    }

    if (moved && (crate.x !== start.x || crate.y !== start.y)) {
      this.emit({
        type: 'move',
        entityId: crate.id,
        from: start,
        to: { x: crate.x, y: crate.y },
        style: 'knockback',
      });
    }
    return moved;
  }

  private collectConnectedWater(map: RuntimeMapState, seeds: Point[]): Point[] {
    const visited = new Set<string>();
    const queue: Point[] = [];
    const result: Point[] = [];
    for (const s of seeds) {
      if (this.tileAt(map, s.x, s.y) === 'water') {
        const key = `${s.x},${s.y}`;
        if (!visited.has(key)) {
          visited.add(key);
          queue.push(s);
        }
      }
    }
    while (queue.length > 0 && result.length < 64) {
      const cur = queue.shift()!;
      result.push(cur);
      for (const dir of ORTHO_DIRS) {
        const nx = cur.x + DIR_DELTA[dir].x;
        const ny = cur.y + DIR_DELTA[dir].y;
        const key = `${nx},${ny}`;
        if (!visited.has(key) && this.inBounds(map, nx, ny) && this.tileAt(map, nx, ny) === 'water') {
          visited.add(key);
          queue.push({ x: nx, y: ny });
        }
      }
    }
    return result;
  }

  private triggerWaterChainLightning(map: RuntimeMapState, waterTiles: Point[], damage: number): void {
    const waterSet = new Set(waterTiles.map((t) => `${t.x},${t.y}`));
    for (const wt of waterTiles) {
      map.overlays[wt.y][wt.x] = { kind: 'electrified', turns: 1 };
      this.emit({ type: 'burst', tile: wt, color: '#42c4ff', style: 'zap' });
    }
    let zapped = 0;
    for (const m of map.membranes) {
      if (m.defeated) continue;
      const onOrAdjWater =
        waterSet.has(`${m.x},${m.y}`) ||
        ORTHO_DIRS.some((dir) => waterSet.has(`${m.x + DIR_DELTA[dir].x},${m.y + DIR_DELTA[dir].y}`));
      if (onOrAdjWater) {
        zapped++;
        this.damageMembrane(map, m, damage, '全湖感电');
      }
    }
    if (zapped > 0) {
      this.emit({ type: 'shake', intensity: 6 });
      this.addLog(`⚡ 电磁连锁导电！电流席卷整片水域，重创 ${zapped} 只岸边之膜！`, 'combo');
    }
  }

  private updateMapSwitches(map: RuntimeMapState): void {
    const def = MAP_DEFINITIONS[map.mapId];
    if (!def.hasSwitchPuzzle) return;

    let anyPressed = false;
    for (let y = 0; y < map.height; y++) {
      for (let x = 0; x < map.width; x++) {
        if (map.tiles[y][x] !== 'switch') continue;
        const pressed =
          (this.player.x === x && this.player.y === y) ||
          Boolean(this.crateAt(map, x, y)) ||
          Boolean(this.activeMembraneAt(map, x, y));
        if (pressed) anyPressed = true;
      }
    }

    if (anyPressed && !map.gatesOpened) {
      map.gatesOpened = true;
      for (let y = 0; y < map.height; y++) {
        for (let x = 0; x < map.width; x++) {
          if (map.tiles[y][x] === 'gate_closed') {
            map.tiles[y][x] = 'gate_open';
            this.emit({ type: 'burst', tile: { x, y }, color: '#4de0d0', style: 'ring' });
          }
        }
      }
      this.emit({ type: 'sound', sfx: 'switch' });
      this.addLog('🔓 压感机关触发！炼金反应堆能量门已全部开启！', 'good');
    }
  }

  // ─── Damage, XP & Defeat ───

  private damageMembrane(map: RuntimeMapState, mem: MembraneEntity, amount: number, source: string): void {
    if (mem.defeated || amount <= 0) return;
    mem.hp = Math.max(0, mem.hp - amount);
    this.emit({
      type: 'popup',
      tile: { x: mem.x, y: mem.y },
      text: `-${amount}`,
      color: '#e04f4f',
    });
    if (mem.hp <= 0) {
      this.markMembraneDefeated(mem);
      this.addLog(`✨ 【${mem.name}】已被「${source}」彻底膜服，退后行永久敬礼！`, mem.isBoss ? 'boss' : 'good');
      // Refresh switches in case defeated membrane was standing on one
      this.updateMapSwitches(map);
    }
  }

  private markMembraneDefeated(mem: MembraneEntity): void {
    if (mem.defeated) return;
    mem.defeated = true;
    mem.hp = 0;
    mem.intent = null;
    this.save.stats.defeatedMembranes++;

    if (mem.isBoss) {
      if (!this.save.defeatedBossIds.includes(mem.id)) {
        this.save.defeatedBossIds.push(mem.id);
      }
      this.emit({ type: 'sound', sfx: 'boss_down' });
      this.emit({ type: 'shake', intensity: 8 });
      this.emit({
        type: 'popup',
        tile: { x: mem.x, y: mem.y },
        text: '巨佬已膜服!',
        color: '#dd8d28',
        big: true,
      });
      // Reward generous GPA boost across matching subject
      const rewardSubject: SubjectId =
        mem.deptId === 'math'
          ? 'mathanalysis'
          : mem.deptId === 'chem'
            ? 'chemistry'
            : mem.deptId === 'bio'
              ? 'biology'
              : mem.deptId === 'physics'
                ? 'electromagnetism'
                : 'linearalgebra';
      this.grantSubjectXp(rewardSubject, 85, { x: mem.x, y: mem.y });
    } else {
      this.emit({
        type: 'popup',
        tile: { x: mem.x, y: mem.y },
        text: '已膜服!',
        color: '#38a169',
      });
    }
  }

  private grantSubjectXp(subjectId: SubjectId, baseDelta: number, popupTile: Point): void {
    const res = advanceSubjectProgress(
      this.save.subjectGpas,
      this.save.subjectProgress,
      subjectId,
      baseDelta,
      this.save.profile.deptId,
    );
    if (res.leveledUp) {
      this.recalcMaxFocus();
      const sub = SUBJECT_MAP[subjectId];
      this.emit({ type: 'sound', sfx: 'gpa_up' });
      this.emit({
        type: 'popup',
        tile: popupTile,
        text: `${sub.short} GPA ↑ ${res.newGpa.toFixed(1)}!`,
        color: '#dd8d28',
        big: true,
      });
      const extra =
        res.newGpa >= 3.7 && res.oldGpa < 3.7
          ? ` 🌟 解锁 3.7 觉醒形态【${sub.upgrade37Name}】！`
          : res.newGpa >= 2.7 && res.oldGpa < 2.7
            ? ' ✨ 技能射程+1、耗蓝-1！'
            : '';
      this.addLog(`🎓 【${sub.name}】GPA 提升至 ${res.newGpa.toFixed(1)}！${extra}`, 'good');
    }
  }

  private applyPlayerHit(
    map: RuntimeMapState,
    attacker: MembraneEntity,
    rawDamage: number,
    dropsGpa: boolean,
  ): void {
    const dmg = attacker.status.shrunk > 0 ? Math.max(4, Math.round(rawDamage * 0.5)) : rawDamage;

    if (this.player.firewallTurns > 0) {
      this.emit({ type: 'sound', sfx: 'shield' });
      this.emit({ type: 'burst', tile: { x: this.player.x, y: this.player.y }, color: '#4de0d0', style: 'shield' });
      this.emit({
        type: 'popup',
        tile: { x: this.player.x, y: this.player.y },
        text: '防火墙完美格挡!',
        color: '#2eb8ac',
        big: true,
      });
      if (manhattan(this.player, attacker) <= 2) {
        this.damageMembrane(map, attacker, 10, '防火墙反伤');
      }
      this.addLog(`⌘ 逻辑防火墙挡下了【${attacker.name}】的膜拜并反伤 10 点！`, 'combo');
      return;
    }

    if (this.player.lorentzTurns > 0 && manhattan(this.player, attacker) <= 2) {
      const dx = Math.sign(attacker.x - this.player.x);
      const dy = Math.sign(attacker.y - this.player.y);
      this.emit({ type: 'sound', sfx: 'zap' });
      this.emit({
        type: 'popup',
        tile: { x: this.player.x, y: this.player.y },
        text: '洛伦兹偏转弹飞!',
        color: '#2596cc',
        big: true,
      });
      this.pushMembrane(map, attacker, dx, dy, 2, 'electromagnetism');
      return;
    }

    this.player.hp = Math.max(0, this.player.hp - dmg);
    this.emit({ type: 'sound', sfx: 'hit' });
    this.emit({ type: 'shake', intensity: 7 });
    this.emit({
      type: 'popup',
      tile: { x: this.player.x, y: this.player.y },
      text: `被膜 -${dmg}`,
      color: '#d93848',
      big: true,
    });

    if (dropsGpa) {
      const drop = dropSubjectGpa(this.save.subjectGpas, this.getActiveLevel()?.subjectId);
      if (drop.dropped) {
        this.recalcMaxFocus();
        this.emit({ type: 'sound', sfx: 'gpa_down' });
        this.addLog(
          `💢 遭到【${attacker.name}】的强力膜拜！心态 -${dmg}，【${SUBJECT_MAP[drop.subjectId].short}】GPA 滑落至 ${drop.newGpa.toFixed(1)}！`,
          'warn',
        );
      } else {
        this.addLog(`💢 遭到【${attacker.name}】的膜拜！心态 -${dmg}！`, 'warn');
      }
    } else {
      this.addLog(`💢 受到【${attacker.name}】的威压冲击，心态 -${dmg}！`, 'warn');
    }

    if (this.player.hp <= 0) {
      this.phase = 'failed';
      this.addLog('😵 心态值归零！本节赶课重修（可随时一键重试本节）', 'warn');
    }
  }

  // ─── Turn End & Enemy Resolution ───

  private finishPlayerAction(consumesTurn: boolean): void {
    if (this.phase !== 'playing') {
      this.notifyChange(true);
      return;
    }

    if (!consumesTurn) {
      this.notifyChange(false);
      return;
    }

    // Haste (Coffee / Cat) grants 1 free bonus action before enemies move!
    if (this.player.hasteTurns > 0 && this.player.extraActionReady) {
      this.player.extraActionReady = false;
      this.emit({
        type: 'popup',
        tile: { x: this.player.x, y: this.player.y },
        text: '双动连击!',
        color: '#e08943',
      });
      this.notifyChange(false);
      return;
    }

    const map = this.currentMap;
    this.turnCount++;
    this.levelTurnsUsed++;
    this.save.stats.turnsTaken++;

    // Passive +1 Focus regen each full turn
    this.player.focus = Math.min(this.player.maxFocus, this.player.focus + 1);

    // Tick player timers
    if (this.player.firewallTurns > 0) this.player.firewallTurns--;
    if (this.player.firewallFreeCd > 0) this.player.firewallFreeCd--;
    if (this.player.lorentzTurns > 0) this.player.lorentzTurns--;
    if (this.player.hasteTurns > 0) {
      this.player.hasteTurns--;
      if (this.player.hasteTurns > 0) this.player.extraActionReady = true;
    }

    // Resolve enemy turn
    this.resolveEnemyTurn(map);

    // Sunset overtime gentle pressure in Campaign mode
    const activeLvl = this.getActiveLevel();
    if (this.phase === 'playing' && activeLvl && this.levelTurnsUsed > activeLvl.turnBudget) {
      const over = this.levelTurnsUsed - activeLvl.turnBudget;
      if (over === 1) {
        this.addLog('🌇 太阳膜开始西沉！已超过准点回合预算，请尽快冲向讲台签到！', 'warn');
      } else if (over % 5 === 0) {
        this.player.hp = Math.max(1, this.player.hp - 4);
        this.emit({
          type: 'popup',
          tile: { x: this.player.x, y: this.player.y },
          text: '夕阳膜拜 -4',
          color: '#dd6b28',
        });
      }
    }

    if (this.phase === 'playing') {
      this.recomputeAllIntents(map);
    }
    this.notifyChange(this.turnCount % 5 === 0);
  }

  private resolveEnemyTurn(map: RuntimeMapState): void {
    // 1. Tick overlays & status DoTs
    for (const m of map.membranes) {
      if (m.defeated) continue;
      const ov = map.overlays[m.y][m.x];
      if (ov.kind === 'heated') {
        this.damageMembrane(map, m, 7, '灼热地板');
        if (m.defeated) continue;
      }
      if (ov.kind === 'bio') {
        m.status.poisoned = Math.max(m.status.poisoned, 2);
      }
      if (m.status.poisoned > 0) {
        const bioGpa = this.save.subjectGpas.biology ?? 1.3;
        this.damageMembrane(map, m, bioGpa >= 3.7 ? 9 : 6, '菌落中毒');
        if (m.defeated) continue;
        // Spread contagion to orthogonal active neighbors!
        for (const dir of ORTHO_DIRS) {
          const adj = this.activeMembraneAt(map, m.x + DIR_DELTA[dir].x, m.y + DIR_DELTA[dir].y, m.id);
          if (adj && adj.status.poisoned <= 0) {
            adj.status.poisoned = 2;
            this.emit({ type: 'popup', tile: { x: adj.x, y: adj.y }, text: '菌落传染!', color: '#5fa343' });
          }
        }
        m.status.poisoned--;
      }
      if (m.status.chilled > 0) m.status.chilled--;
      if (m.status.heated > 0) m.status.heated--;
      if (m.status.shrunk > 0) m.status.shrunk--;
    }

    // 2. Execute telegraphed intents!
    for (const m of [...map.membranes]) {
      if (m.defeated || this.phase !== 'playing') continue;
      if (m.status.stunned > 0) {
        m.status.stunned--;
        m.intent = null;
        this.emit({ type: 'popup', tile: { x: m.x, y: m.y }, text: '晕眩跳过', color: '#8a8fa3' });
        continue;
      }

      const intent = m.intent;
      m.intent = null;
      if (!intent || intent.kind === 'idle' || intent.kind === 'stunned') continue;

      if (intent.kind === 'move' && intent.destination) {
        const dest = intent.destination;
        if (!this.isBlockedForActor(map, dest.x, dest.y, m.floating, m.id)) {
          const from = { x: m.x, y: m.y };
          m.x = dest.x;
          m.y = dest.y;
          m.facing = dirFromDelta(dest.x - from.x, dest.y - from.y);
          this.emit({ type: 'move', entityId: m.id, from, to: dest, style: 'walk' });
        }
      } else if (intent.kind === 'slam' || intent.kind === 'beam') {
        const color = intent.kind === 'beam' ? '#d45d8e' : '#e05a47';
        if (intent.kind === 'beam' && intent.targetTiles.length > 0) {
          const last = intent.targetTiles[intent.targetTiles.length - 1];
          this.emit({ type: 'beam', from: { x: m.x, y: m.y }, to: last, color, width: 5 });
        }
        for (const t of intent.targetTiles) {
          this.emit({ type: 'burst', tile: t, color, style: 'ring' });
          if (m.bossKind === 'bio' && isTileWalkable(this.tileAt(map, t.x, t.y))) {
            map.overlays[t.y][t.x] = { kind: 'bio', turns: 3 };
          }
          if (m.bossKind === 'chem' && isTileWalkable(this.tileAt(map, t.x, t.y))) {
            map.overlays[t.y][t.x] = { kind: 'heated', turns: 3 };
          }

          // Hit player?
          if (this.player.x === t.x && this.player.y === t.y) {
            this.applyPlayerHit(map, m, intent.damage, Boolean(intent.dropsGpa));
          }
          // Friendly fire on ANOTHER membrane?! (Into the Breach magic!)
          const other = this.activeMembraneAt(map, t.x, t.y, m.id);
          if (other) {
            this.save.stats.friendlyFireHits++;
            const ffDmg = intent.damage + 6;
            this.emit({ type: 'popup', tile: t, text: `互膜反噬 -${ffDmg}!`, color: '#dd8d28', big: true });
            this.addLog(`🔥 借刀成功！【${m.name}】一记膜拜误伤了【${other.name}】（互膜反噬 -${ffDmg}）！`, 'combo');
            this.damageMembrane(map, other, ffDmg, '互膜反噬');
          }
          // Smash crate on target tile
          const crate = this.crateAt(map, t.x, t.y);
          if (crate) {
            const idx = map.crates.findIndex((c) => c.id === crate.id);
            if (idx >= 0) map.crates.splice(idx, 1);
            this.emit({ type: 'popup', tile: t, text: '刚体挡刀!', color: '#c89463' });
          }
        }
      } else if (intent.kind === 'lunge' && intent.targetTiles.length > 0) {
        const from = { x: m.x, y: m.y };
        let finalPos = from;
        for (const stepPt of intent.targetTiles) {
          if (this.player.x === stepPt.x && this.player.y === stepPt.y) {
            this.applyPlayerHit(map, m, intent.damage, Boolean(intent.dropsGpa));
            break;
          }
          const other = this.activeMembraneAt(map, stepPt.x, stepPt.y, m.id);
          if (other) {
            this.save.stats.friendlyFireHits++;
            this.emit({ type: 'sound', sfx: 'wall_slam' });
            this.emit({ type: 'popup', tile: stepPt, text: '疾风互撞!', color: '#dd8d28', big: true });
            this.damageMembrane(map, other, intent.damage + 6, '疾风误撞');
            this.damageMembrane(map, m, 10, '冲锋撞膜');
            m.status.stunned = 1;
            break;
          }
          const crate = this.crateAt(map, stepPt.x, stepPt.y);
          if (crate) {
            this.emit({ type: 'sound', sfx: 'wall_slam' });
            this.emit({ type: 'popup', tile: stepPt, text: '撞箱自晕!', color: '#d46b3b', big: true });
            this.damageMembrane(map, m, 14, '撞击刚体箱');
            m.status.stunned = 1;
            const idx = map.crates.findIndex((c) => c.id === crate.id);
            if (idx >= 0) map.crates.splice(idx, 1);
            break;
          }
          if (!isTileWalkable(this.tileAt(map, stepPt.x, stepPt.y), m.floating)) {
            this.applyWallSlam(map, m);
            break;
          }
          finalPos = stepPt;
        }
        if (!samePoint(from, finalPos)) {
          m.x = finalPos.x;
          m.y = finalPos.y;
          this.emit({ type: 'move', entityId: m.id, from, to: finalPos, style: 'lunge' });
        }
      } else if (intent.kind === 'summon' && intent.destination) {
        const activeMinions = map.membranes.filter((x) => !x.defeated && !x.isBoss).length;
        if (activeMinions < 3 && !this.isBlockedForActor(map, intent.destination.x, intent.destination.y)) {
          const summonId = `summon_${this.nextSummonSeq++}`;
          map.membranes.push({
            id: summonId,
            name: '少院学弟小膜 · 2.7',
            deptId: 'shaopin',
            gpa: 2.7,
            x: intent.destination.x,
            y: intent.destination.y,
            homeX: intent.destination.x,
            homeY: intent.destination.y,
            hp: 34,
            maxHp: 34,
            isBoss: false,
            floating: false,
            speed: 1,
            aiStyle: 'chaser',
            defeated: false,
            status: { stunned: 0, chilled: 0, heated: 0, poisoned: 0, shrunk: 0 },
            intent: null,
            facing: 'left',
            turnPhase: 0,
          });
          this.emit({ type: 'burst', tile: intent.destination, color: '#dd8d28', style: 'ring' });
          this.emit({ type: 'popup', tile: intent.destination, text: '召唤小膜!', color: '#dd8d28' });
          this.addLog('★ 【少院全科巨佬膜】召唤了一只助阵小膜！', 'boss');
        }
      }

      m.turnPhase = (m.turnPhase + 1) % 3;
    }

    // 3. Decay tile overlays
    for (let y = 0; y < map.height; y++) {
      for (let x = 0; x < map.width; x++) {
        const ov = map.overlays[y][x];
        if (ov.kind !== 'none') {
          ov.turns--;
          if (ov.turns <= 0) {
            map.overlays[y][x] = { kind: 'none', turns: 0 };
          }
        }
      }
    }
    this.updateMapSwitches(map);
  }

  private shiftIntentAfterPush(mem: MembraneEntity, dx: number, dy: number, map: RuntimeMapState): void {
    if (!mem.intent) return;
    if (mem.intent.kind === 'slam' || mem.intent.kind === 'beam' || mem.intent.kind === 'lunge') {
      mem.intent.targetTiles = mem.intent.targetTiles
        .map((pt) => ({ x: pt.x + dx, y: pt.y + dy }))
        .filter((pt) => this.inBounds(map, pt.x, pt.y) && this.tileAt(map, pt.x, pt.y) !== 'wall');
      if (mem.intent.destination) {
        mem.intent.destination = { x: mem.intent.destination.x + dx, y: mem.intent.destination.y + dy };
      }
    } else {
      mem.intent = null;
    }
  }

  private recomputeAllIntents(map: RuntimeMapState): void {
    const reservedMoves = new Set<string>();
    for (const m of map.membranes) {
      if (m.defeated) {
        m.intent = null;
        continue;
      }
      if (m.status.stunned > 0) {
        m.intent = { kind: 'stunned', targetTiles: [], damage: 0, label: '晕眩（下回合无法行动）' };
        continue;
      }

      const dist = manhattan(m, this.player);
      const aggro = m.isBoss ? 14 : 9;
      if (dist > aggro) {
        m.intent = { kind: 'idle', targetTiles: [], damage: 0, label: '静待巡逻' };
        continue;
      }

      m.facing = dirFromDelta(this.player.x - m.x, this.player.y - m.y);
      const baseDmg = m.isBoss ? 16 : Math.round(9 + m.gpa * 1.6);

      if (m.aiStyle === 'boss_shaoyuan') {
        if (m.turnPhase === 0 && dist <= 5) {
          // 3x3 Worship Slam centered around player!
          const tiles: Point[] = [];
          for (let dy = -1; dy <= 1; dy++) {
            for (let dx = -1; dx <= 1; dx++) {
              const tx = this.player.x + dx;
              const ty = this.player.y + dy;
              if (this.inBounds(map, tx, ty) && this.tileAt(map, tx, ty) !== 'wall') {
                tiles.push({ x: tx, y: ty });
              }
            }
          }
          m.intent = {
            kind: 'slam',
            targetTiles: tiles,
            damage: 18,
            dropsGpa: true,
            label: '全科 4.3 膜拜重砸（3×3 · 掉 GPA！）',
          };
          continue;
        }
        if (m.turnPhase === 1) {
          const tiles = this.collectCrossRays(map, m.x, m.y, 6);
          m.intent = {
            kind: 'beam',
            targetTiles: tiles,
            damage: 16,
            dropsGpa: true,
            label: '全向十字威压光束（掉 GPA！）',
          };
          continue;
        }
        // Turn 2: Summon or glide closer
        const activeMinions = map.membranes.filter((x) => !x.defeated && !x.isBoss).length;
        const summonTile = ORTHO_DIRS.map((d) => ({ x: m.x + DIR_DELTA[d].x, y: m.y + DIR_DELTA[d].y })).find(
          (pt) => !this.isBlockedForActor(map, pt.x, pt.y, false),
        );
        if (activeMinions < 2 && summonTile) {
          m.intent = {
            kind: 'summon',
            targetTiles: [summonTile],
            destination: summonTile,
            damage: 0,
            label: '召唤少院助阵小膜',
          };
          continue;
        }
      }

      if (m.aiStyle === 'boss_math' && m.turnPhase !== 2 && dist <= 6) {
        const tiles = this.collectCrossRays(map, m.x, m.y, 5);
        m.intent = {
          kind: 'beam',
          targetTiles: tiles,
          damage: 15,
          dropsGpa: true,
          label: '坐标轴积分光束（+字 5 格 · 掉 GPA）',
        };
        continue;
      }

      if ((m.aiStyle === 'boss_bio' || m.aiStyle === 'boss_chem') && dist <= 4 && m.turnPhase !== 2) {
        const tiles = [
          { x: this.player.x, y: this.player.y },
          ...ORTHO_DIRS.map((d) => ({ x: this.player.x + DIR_DELTA[d].x, y: this.player.y + DIR_DELTA[d].y })),
        ].filter((pt) => this.inBounds(map, pt.x, pt.y) && this.tileAt(map, pt.x, pt.y) !== 'wall');
        m.intent = {
          kind: 'slam',
          targetTiles: tiles,
          damage: 15,
          dropsGpa: true,
          label: m.aiStyle === 'boss_bio' ? '生安菌落十字砸击（掉 GPA）' : '炼金焰爆十字砸击（掉 GPA）',
        };
        continue;
      }

      if ((m.aiStyle === 'boss_track' || m.aiStyle === 'sprinter') && (m.x === this.player.x || m.y === this.player.y) && dist <= 5 && dist >= 2 && m.status.chilled <= 0) {
        const dx = Math.sign(this.player.x - m.x);
        const dy = Math.sign(this.player.y - m.y);
        const line: Point[] = [];
        for (let s = 1; s <= 4; s++) {
          const tx = m.x + dx * s;
          const ty = m.y + dy * s;
          if (!this.inBounds(map, tx, ty) || isTileOpaqueToLine(this.tileAt(map, tx, ty))) break;
          line.push({ x: tx, y: ty });
        }
        if (line.length > 0) {
          m.intent = {
            kind: 'lunge',
            targetTiles: line,
            destination: line[line.length - 1],
            damage: baseDmg,
            dropsGpa: m.isBoss,
            label: '疾风直线冲刺（可用刚体箱挡撞自晕！）',
          };
          continue;
        }
      }

      if (m.aiStyle === 'sniper' && (m.x === this.player.x || m.y === this.player.y) && dist <= 5) {
        const dx = Math.sign(this.player.x - m.x);
        const dy = Math.sign(this.player.y - m.y);
        const ray: Point[] = [];
        let clear = false;
        for (let s = 1; s <= 5; s++) {
          const tx = m.x + dx * s;
          const ty = m.y + dy * s;
          if (!this.inBounds(map, tx, ty) || isTileOpaqueToLine(this.tileAt(map, tx, ty))) break;
          ray.push({ x: tx, y: ty });
          if (tx === this.player.x && ty === this.player.y) clear = true;
        }
        if (clear) {
          m.intent = {
            kind: 'beam',
            targetTiles: ray,
            damage: baseDmg,
            dropsGpa: false,
            label: `直线威压射线（伤害 ${baseDmg}）`,
          };
          continue;
        }
      }

      if (m.aiStyle === 'slammer' && dist <= 2 && m.status.chilled <= 0) {
        const targets = [{ x: this.player.x, y: this.player.y }];
        const nextX = this.player.x + Math.sign(this.player.x - m.x);
        const nextY = this.player.y + Math.sign(this.player.y - m.y);
        if (this.inBounds(map, nextX, nextY) && this.tileAt(map, nextX, nextY) !== 'wall' && !samePoint({ x: nextX, y: nextY }, this.player)) {
          targets.push({ x: nextX, y: nextY });
        }
        m.intent = {
          kind: 'slam',
          targetTiles: targets,
          damage: baseDmg + 2,
          dropsGpa: true,
          label: `膜拜跳砸（伤害 ${baseDmg + 2} · 掉 GPA！）`,
        };
        continue;
      }

      if (dist === 1) {
        m.intent = {
          kind: 'slam',
          targetTiles: [{ x: this.player.x, y: this.player.y }],
          damage: baseDmg,
          dropsGpa: true,
          label: `贴身膜拜（伤害 ${baseDmg} · 掉 GPA！）`,
        };
        continue;
      }

      // Otherwise choose smart step closer to player
      const steps = m.status.chilled > 0 ? 1 : m.speed;
      const stepDest = this.pickApproachTile(map, m, steps, reservedMoves);
      if (stepDest) {
        reservedMoves.add(`${stepDest.x},${stepDest.y}`);
        m.intent = {
          kind: 'move',
          targetTiles: [stepDest],
          destination: stepDest,
          damage: 0,
          label: steps > 1 ? '疾步逼近（2格）' : '向你移动 1 格',
        };
      } else {
        m.intent = { kind: 'idle', targetTiles: [], damage: 0, label: '原地观察' };
      }
    }
  }

  private collectCrossRays(map: RuntimeMapState, ox: number, oy: number, len: number): Point[] {
    const out: Point[] = [];
    for (const dir of ORTHO_DIRS) {
      const d = DIR_DELTA[dir];
      for (let s = 1; s <= len; s++) {
        const tx = ox + d.x * s;
        const ty = oy + d.y * s;
        if (!this.inBounds(map, tx, ty) || isTileOpaqueToLine(this.tileAt(map, tx, ty))) break;
        out.push({ x: tx, y: ty });
      }
    }
    return out;
  }

  private pickApproachTile(
    map: RuntimeMapState,
    m: MembraneEntity,
    maxSteps: number,
    reserved: Set<string>,
  ): Point | null {
    let cur = { x: m.x, y: m.y };
    for (let s = 0; s < maxSteps; s++) {
      let best: Point | null = null;
      let bestScore = manhattan(cur, this.player) * 10;
      for (const dir of ORTHO_DIRS) {
        const nx = cur.x + DIR_DELTA[dir].x;
        const ny = cur.y + DIR_DELTA[dir].y;
        const key = `${nx},${ny}`;
        if (reserved.has(key)) continue;
        if (this.isBlockedForActor(map, nx, ny, m.floating, m.id)) continue;
        if (nx === this.player.x && ny === this.player.y) continue;
        let score = manhattan({ x: nx, y: ny }, this.player) * 10;
        const ov = map.overlays[ny][nx].kind;
        if (ov === 'heated' || ov === 'bio') score += 15;
        if (score < bestScore) {
          bestScore = score;
          best = { x: nx, y: ny };
        }
      }
      if (!best) break;
      cur = best;
      if (manhattan(cur, this.player) <= 1) break;
    }
    return samePoint(cur, m) ? null : cur;
  }

  // ─── HUD Snapshot ───

  getHudSnapshot(): HudSnapshot {
    const map = this.currentMap;
    const def = MAP_DEFINITIONS[this.currentMapId];
    const activeLevel = this.getActiveLevel();
    const weightedGpa = calcWeightedGpa(this.save.subjectGpas);

    const boss = map.membranes.find((m) => m.isBoss) ?? null;

    // Adjacent interactable prompt
    let adjacentPrompt: HudSnapshot['adjacentPrompt'] = null;
    const checkPts: Point[] = [
      { x: this.player.x, y: this.player.y },
      ...ORTHO_DIRS.map((d) => ({ x: this.player.x + DIR_DELTA[d].x, y: this.player.y + DIR_DELTA[d].y })),
    ];
    for (const pt of checkPts) {
      const item = def.interactables.find((i) => i.x === pt.x && i.y === pt.y);
      if (item && (!map.usedInteractables.has(item.id) || item.kind === 'podium')) {
        const verb: Record<typeof item.kind, string> = {
          podium: '签到',
          cat: '撸猫',
          coffee: '喝咖啡',
          soup: '喝汤',
          shrine: '复习',
          sign: '查看',
        };
        adjacentPrompt = {
          key: 'E',
          label: verb[item.kind],
          accent: item.kind === 'podium' ? '#dd8d28' : '#3f7fd4',
        };
        break;
      }
    }

    // Hover info panel (terse tactical facts only — no flavor essays!)
    let hoveredEntityInfo: HudSnapshot['hoveredEntityInfo'] = null;
    if (this.hoveredTile && this.inBounds(map, this.hoveredTile.x, this.hoveredTile.y)) {
      const { x, y } = this.hoveredTile;
      const mem = map.membranes.find((m) => m.x === x && m.y === y);
      const crate = this.crateAt(map, x, y);
      const inter = def.interactables.find((i) => i.x === x && i.y === y);

      if (mem) {
        const tags: string[] = [];
        if (mem.defeated) tags.push('已膜服');
        if (mem.floating) tags.push('浮空');
        if (mem.status.stunned > 0) tags.push(`💫${mem.status.stunned}`);
        if (mem.status.chilled > 0) tags.push(`❄️${mem.status.chilled}`);
        if (mem.status.heated > 0) tags.push(`🔥${mem.status.heated}`);
        if (mem.status.poisoned > 0) tags.push(`☣️${mem.status.poisoned}`);
        if (mem.status.shrunk > 0) tags.push(`∫${mem.status.shrunk}`);
        hoveredEntityInfo = {
          title: mem.name,
          subtitle: mem.defeated ? `GPA ${mem.gpa.toFixed(1)}` : `GPA ${mem.gpa.toFixed(1)} · HP ${mem.hp}/${mem.maxHp}`,
          intentText: mem.defeated ? undefined : mem.intent?.label,
          statusTags: tags,
        };
      } else if (crate) {
        hoveredEntityInfo = {
          title: crate.kind === 'physics_box' ? '刚体箱' : '课桌箱',
          subtitle: '可推 · 填水造桥',
          statusTags: [],
        };
      } else if (inter) {
        const effectMap: Record<typeof inter.kind, string> = {
          cat: '+8⚡ · 双动2',
          coffee: '满⚡ +18❤️ · 双动3',
          soup: '回满 ❤️⚡',
          shrine: '+20❤️ +10⚡ +XP',
          podium: '课程签到点',
          sign: inter.name,
        };
        hoveredEntityInfo = {
          title: inter.name,
          subtitle:
            map.usedInteractables.has(inter.id) && inter.kind !== 'podium'
              ? '已使用'
              : effectMap[inter.kind],
          statusTags: [],
        };
      } else if (map.tiles[y][x] === 'warp_a' || map.tiles[y][x] === 'warp_b') {
        const warp = this.getQuantumWarpTarget(map.mapId, x, y);
        if (warp) {
          hoveredEntityInfo = {
            title: `量子阵 ${warp.label}`,
            subtitle: `传送 → (${warp.dest.x}, ${warp.dest.y})`,
            statusTags: [],
          };
        }
      }
    }

    const budget = activeLevel?.turnBudget ?? 0;

    return {
      phase: this.phase,
      mode: this.mode,
      mapId: this.currentMapId,
      mapName: def.name,
      mapSubtitle: def.subtitle,
      turnCount: this.turnCount,
      levelTurnsUsed: this.levelTurnsUsed,
      levelTurnBudget: budget,
      sunsetWarning: Boolean(activeLevel && this.levelTurnsUsed >= budget - 8 && this.levelTurnsUsed <= budget),
      overtime: Boolean(activeLevel && this.levelTurnsUsed > budget),
      player: { ...this.player },
      profile: { ...this.save.profile },
      weightedGpa,
      gpaRank: gpaRankName(weightedGpa),
      subjectGpas: { ...this.save.subjectGpas },
      subjectProgress: { ...this.save.subjectProgress },
      selectedSkillId: this.selectedSkillId,
      activeLevel,
      completedLevels: [...this.save.completedLevels],
      defeatedBossIds: [...this.save.defeatedBossIds],
      activeBoss: boss
        ? {
            id: boss.id,
            name: boss.name,
            gpa: boss.gpa,
            hp: boss.hp,
            maxHp: boss.maxHp,
            defeated: boss.defeated,
            intentLabel: boss.defeated ? '已膜服 · 恭敬鞠躬中' : boss.intent?.label ?? '观察局势',
          }
        : null,
      hoveredEntityInfo,
      adjacentPrompt,
      logs: this.logs.slice(0, 8),
      classClearSummary: this.classClearSummary,
      stats: { ...this.save.stats },
      settings: { ...this.save.settings },
      visitedMaps: Array.from(this.visitedMaps),
    };
  }
}
