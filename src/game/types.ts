export type Direction = 'up' | 'down' | 'left' | 'right';

export interface Point {
  x: number;
  y: number;
}

export type MapId =
  | 'dorm_courtyard'
  | 'dorm_rooftop'
  | 'canteen_hall'
  | 'cafe_1958'
  | 'emerald_lake'
  | 'yexi_zigzag'
  | 'teach3_1f'
  | 'teach3_2f'
  | 'math_plaza'
  | 'synchrotron_ring'
  | 'library_tower'
  | 'quantum_lab'
  | 'alchemy_maze'
  | 'jinzhai_tunnel'
  | 'sports_arena'
  | 'sakura_tower'
  | 'sakura_cat_garden'
  | 'water_hall'
  | 'grand_hall';

export type MapRegion = 'west' | 'mid' | 'east';

export type BiomeTheme =
  | 'morning_dorm'
  | 'night_rooftop'
  | 'warm_cafe'
  | 'emerald_lake'
  | 'math_plaza'
  | 'quantum_lab'
  | 'alchemy_lab'
  | 'sakura_track'
  | 'celestial_hall';

export type TileKind =
  | 'grass'
  | 'path'
  | 'plaza'
  | 'floor'
  | 'wall'
  | 'hedge'
  | 'water'
  | 'bridge'
  | 'ice'
  | 'gate_closed'
  | 'gate_open'
  | 'switch'
  | 'warp_a'
  | 'warp_b'
  | 'portal'
  | 'podium'
  | 'cat'
  | 'coffee'
  | 'soup'
  | 'shrine';

export type OverlayKind = 'none' | 'heated' | 'bio' | 'electrified';

export interface TileOverlay {
  kind: OverlayKind;
  turns: number;
}

export type PortalDirection = 'north' | 'south' | 'east' | 'west' | 'up' | 'down';

export type RoomFloor = 0 | 1;

export interface RoomGridCoord {
  /** Column index in campus room grid (0..5) */
  gx: number;
  /** Row index in campus room grid (0..3) */
  gy: number;
  /** Vertical layer: 0 = ground campus, 1 = upper floor / rooftop */
  floor: RoomFloor;
  /** Short floor label shown on minimap & atlas badges (e.g. '天台', '2F') */
  floorBadge?: string;
}

export interface PortalDef {
  /** Primary (center) trigger tile */
  x: number;
  y: number;
  /** Additional trigger tiles for 2-3 tile wide wall doorways */
  extraTiles?: Point[];
  /** Cardinal doorway wall or vertical stair/elevator direction */
  direction: PortalDirection;
  label: string;
  targetMapId: MapId;
  targetX: number;
  targetY: number;
}

export interface MapInteractableDef {
  id: string;
  kind: 'cat' | 'coffee' | 'soup' | 'shrine' | 'podium' | 'sign';
  x: number;
  y: number;
  name: string;
  description: string;
  classLevelIndex?: number;
}

export interface QuantumWarpPair {
  id: string;
  label: string;
  a: Point;
  b: Point;
  color: string;
}

export interface MembraneSpawnDef {
  id: string;
  name: string;
  deptId: DeptId;
  gpa: number;
  x: number;
  y: number;
  hp: number;
  isBoss?: boolean;
  floating?: boolean;
  speed?: number;
  bossKind?: 'bio' | 'math' | 'chem' | 'track' | 'shaoyuan' | 'ddl' | 'ring' | 'sports' | 'defense';
  aiStyle: 'chaser' | 'slammer' | 'sniper' | 'sprinter' | 'boss_bio' | 'boss_math' | 'boss_chem' | 'boss_track' | 'boss_shaoyuan';
}

export interface CrateSpawnDef {
  id: string;
  x: number;
  y: number;
  kind: 'desk' | 'physics_box';
}

export interface MapDefinition {
  id: MapId;
  name: string;
  shortName: string;
  region: MapRegion;
  subtitle: string;
  biome: BiomeTheme;
  width: number;
  height: number;
  ascii: string[];
  defaultSpawn: Point;
  portals: PortalDef[];
  interactables: MapInteractableDef[];
  membranes: MembraneSpawnDef[];
  crates: CrateSpawnDef[];
  warps?: QuantumWarpPair[];
  /** Orthogonal campus room-grid position (Soul Knight style) */
  grid: RoomGridCoord;
  /** Stepping or placing a crate on any switch opens all closed gates on this map */
  hasSwitchPuzzle?: boolean;
}

export type DeptId = 'math' | 'physics' | 'chem' | 'info' | 'bio' | 'shaopin';

export type SubjectId =
  | 'mathanalysis'
  | 'linearalgebra'
  | 'mechanics'
  | 'electromagnetism'
  | 'chemistry'
  | 'programming'
  | 'biology'
  | 'novel';

export interface DeptSpec {
  id: DeptId;
  name: string;
  full: string;
  color: string;
  softBg: string;
  icon: string;
  bonusSubjects: SubjectId[];
  motto: string;
}

export interface SubjectSpec {
  id: SubjectId;
  hotkey: number;
  name: string;
  short: string;
  dept: DeptId;
  credits: number;
  icon: string;
  color: string;
  skillName: string;
  upgrade37Name: string;
  baseCost: number;
  baseRange: number;
  targetPattern: 'line' | 'any_entity_or_crate' | 'push_or_crate' | 'dash_line' | 'lob_cross' | 'self' | 'lob_bio';
  dependencies: Array<{ id: SubjectId; weight: number }>;
  shortTip: string;
  upgrade37Tip: string;
}

export interface ClassLevelSpec {
  index: number;
  id: string;
  title: string;
  courseName: string;
  subjectId: SubjectId;
  subtitle: string;
  startMapId: MapId;
  startPos: Point;
  targetMapId: MapId;
  targetPos: Point;
  targetLabel: string;
  turnBudget: number;
  rewardXp: number;
}

export type IntentKind = 'move' | 'slam' | 'beam' | 'lunge' | 'summon' | 'stunned' | 'idle';

export interface EnemyIntent {
  kind: IntentKind;
  targetTiles: Point[];
  destination?: Point;
  damage: number;
  dropsGpa?: boolean;
  label: string;
}

export interface StatusEffects {
  stunned: number;
  chilled: number;
  heated: number;
  poisoned: number;
  shrunk: number;
}

export interface MembraneEntity {
  id: string;
  name: string;
  deptId: DeptId;
  gpa: number;
  x: number;
  y: number;
  homeX: number;
  homeY: number;
  hp: number;
  maxHp: number;
  isBoss: boolean;
  floating: boolean;
  speed: number;
  bossKind?: 'bio' | 'math' | 'chem' | 'track' | 'shaoyuan' | 'ddl' | 'ring' | 'sports' | 'defense';
  aiStyle: MembraneSpawnDef['aiStyle'];
  defeated: boolean;
  status: StatusEffects;
  intent: EnemyIntent | null;
  facing: Direction;
  turnPhase: number;
}

export interface CrateEntity {
  id: string;
  x: number;
  y: number;
  kind: 'desk' | 'physics_box';
}

export interface RuntimeMapState {
  mapId: MapId;
  width: number;
  height: number;
  tiles: TileKind[][];
  overlays: TileOverlay[][];
  membranes: MembraneEntity[];
  crates: CrateEntity[];
  usedInteractables: Set<string>;
  gatesOpened: boolean;
}

export interface PlayerState {
  x: number;
  y: number;
  facing: Direction;
  hp: number;
  maxHp: number;
  focus: number;
  maxFocus: number;
  bikeMode: boolean;
  firewallTurns: number;
  firewallFreeCd: number;
  lorentzTurns: number;
  hasteTurns: number;
  extraActionReady: boolean;
  chemMode: 'cryo' | 'pyro';
}

export interface PushPreviewArrow {
  from: Point;
  to: Point;
  outcome: 'move' | 'wall_slam' | 'bump' | 'drown' | 'slide';
}

export interface SkillPreview {
  subjectId: SubjectId;
  validTiles: Point[];
  hoveredTile: Point | null;
  affectedTiles: Point[];
  pushArrows: PushPreviewArrow[];
  canCast: boolean;
  cost: number;
  summary: string;
}

export type SfxId =
  | 'step'
  | 'bike'
  | 'portal'
  | 'warp'
  | 'math'
  | 'swap'
  | 'push'
  | 'wall_slam'
  | 'drown'
  | 'zap'
  | 'cryo'
  | 'pyro'
  | 'shield'
  | 'bio'
  | 'novel'
  | 'hit'
  | 'gpa_up'
  | 'gpa_down'
  | 'cat'
  | 'coffee'
  | 'switch'
  | 'boss_down'
  | 'class_clear'
  | 'ui';

export type VisualEvent =
  | {
      type: 'move';
      entityId: string;
      from: Point;
      to: Point;
      style: 'walk' | 'bike' | 'knockback' | 'swap' | 'dash' | 'slide' | 'lunge';
    }
  | { type: 'beam'; from: Point; to: Point; color: string; width?: number }
  | {
      type: 'burst';
      tile: Point;
      color: string;
      radius?: number;
      style: 'ring' | 'splash' | 'ice' | 'fire' | 'bio' | 'zap' | 'shield' | 'heal';
    }
  | { type: 'popup'; tile: Point; text: string; color: string; big?: boolean }
  | { type: 'shake'; intensity: number }
  | { type: 'sound'; sfx: SfxId }
  | {
      type: 'room_transition';
      direction: PortalDirection | 'teleport';
      fromMapId: MapId;
      toMapId: MapId;
      label: string;
    };

export type ScreenPhase = 'title' | 'playing' | 'class_clear' | 'semester_victory' | 'failed';
export type GameMode = 'campaign' | 'freeroam';

export interface PlayerProfile {
  playerName: string;
  deptId: DeptId;
  shirtColor: string;
  backpackColor: string;
}

export interface PlayerSettings {
  muted: boolean;
  volume: number;
  showGridCoords: boolean;
  reducedMotion: boolean;
}

export interface GameStats {
  turnsTaken: number;
  defeatedMembranes: number;
  wallSlams: number;
  drowns: number;
  friendlyFireHits: number;
  catsPetted: number;
  classesAttended: number;
}

export interface SaveGameData {
  version: number;
  updatedAt: number;
  profile: PlayerProfile;
  mode: GameMode;
  levelIndex: number;
  completedLevels: number[];
  subjectGpas: Record<SubjectId, number>;
  subjectProgress: Record<SubjectId, number>;
  defeatedBossIds: string[];
  stats: GameStats;
  settings: PlayerSettings;
}

export interface LogEntry {
  id: number;
  turn: number;
  text: string;
  tone: 'info' | 'combo' | 'warn' | 'good' | 'boss';
}

export interface ClassClearSummary {
  level: ClassLevelSpec;
  turnsUsed: number;
  turnBudget: number;
  onTime: boolean;
  xpEarned: number;
  newSubjectGpa: number;
}

export interface HudSnapshot {
  phase: ScreenPhase;
  mode: GameMode;
  mapId: MapId;
  mapName: string;
  mapSubtitle: string;
  turnCount: number;
  levelTurnsUsed: number;
  levelTurnBudget: number;
  sunsetWarning: boolean;
  overtime: boolean;
  player: PlayerState;
  profile: PlayerProfile;
  weightedGpa: number;
  gpaRank: string;
  subjectGpas: Record<SubjectId, number>;
  subjectProgress: Record<SubjectId, number>;
  selectedSkillId: SubjectId | null;
  activeLevel: ClassLevelSpec | null;
  completedLevels: number[];
  defeatedBossIds: string[];
  activeBoss: {
    id: string;
    name: string;
    gpa: number;
    hp: number;
    maxHp: number;
    defeated: boolean;
    intentLabel: string;
  } | null;
  hoveredEntityInfo: {
    title: string;
    subtitle: string;
    intentText?: string;
    statusTags: string[];
  } | null;
  adjacentPrompt: {
    key: 'E';
    label: string;
    accent: string;
  } | null;
  logs: LogEntry[];
  classClearSummary: ClassClearSummary | null;
  stats: GameStats;
  settings: PlayerSettings;
  visitedMaps: MapId[];
}
