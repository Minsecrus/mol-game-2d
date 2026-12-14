import type { SoundSynth } from '@/audio/SoundSynth';
import type { TacticalGridEngine } from '@/game/engine';
import { MAP_DEFINITIONS, getPortalTiles } from '@/game/maps';
import type {
  BiomeTheme,
  CrateEntity,
  MapId,
  MembraneEntity,
  Point,
  PortalDirection,
  RuntimeMapState,
  VisualEvent,
} from '@/game/types';

interface Palette {
  bg: string;
  grassA: string;
  grassB: string;
  pathA: string;
  pathB: string;
  plazaA: string;
  plazaB: string;
  floorA: string;
  floorB: string;
  wallTop: string;
  wallFront: string;
  hedgeMain: string;
  hedgeLight: string;
  waterA: string;
  waterB: string;
  bridge: string;
  ink: string;
  petals?: boolean;
  stars?: boolean;
}

const BIOME_PALETTES: Record<BiomeTheme, Palette> = {
  morning_dorm: {
    bg: '#e8efe5',
    grassA: '#a5d8a1',
    grassB: '#99cf95',
    pathA: '#ece3d0',
    pathB: '#e3d8c1',
    plazaA: '#f5efe2',
    plazaB: '#ebe3d3',
    floorA: '#f4e6cf',
    floorB: '#ecdcbf',
    wallTop: '#d68267',
    wallFront: '#b35f48',
    hedgeMain: '#5ba86b',
    hedgeLight: '#7ac486',
    waterA: '#68bee3',
    waterB: '#58afd6',
    bridge: '#c9935d',
    ink: '#2d3748',
  },
  night_rooftop: {
    bg: '#232c45',
    grassA: '#4b667c',
    grassB: '#425b70',
    pathA: '#5f7092',
    pathB: '#536485',
    plazaA: '#3d4c73',
    plazaB: '#344266',
    floorA: '#4a5778',
    floorB: '#404c6b',
    wallTop: '#6b7aa3',
    wallFront: '#465278',
    hedgeMain: '#477685',
    hedgeLight: '#6093a3',
    waterA: '#3a78b5',
    waterB: '#3169a3',
    bridge: '#b88f54',
    ink: '#181f33',
    stars: true,
  },
  warm_cafe: {
    bg: '#efe5d6',
    grassA: '#a3c995',
    grassB: '#96bd88',
    pathA: '#e8d6bc',
    pathB: '#dec9ab',
    plazaA: '#f5ead6',
    plazaB: '#ebddc5',
    floorA: '#e7cba5',
    floorB: '#ddbda0',
    wallTop: '#b0644d',
    wallFront: '#8c4835',
    hedgeMain: '#8c5d3c',
    hedgeLight: '#ad7a53',
    waterA: '#64b2d4',
    waterB: '#54a2c4',
    bridge: '#c28b53',
    ink: '#36271f',
  },
  emerald_lake: {
    bg: '#dff0ee',
    grassA: '#99d6a0',
    grassB: '#8ecc95',
    pathA: '#eee4d0',
    pathB: '#e4d9c2',
    plazaA: '#f6f0e2',
    plazaB: '#ede5d2',
    floorA: '#f2e8d5',
    floorB: '#e8dcc6',
    wallTop: '#6c8ea8',
    wallFront: '#4f6e87',
    hedgeMain: '#4ca26a',
    hedgeLight: '#6ec289',
    waterA: '#55bce0',
    waterB: '#46acd1',
    bridge: '#cb9358',
    ink: '#283645',
  },
  math_plaza: {
    bg: '#e5ecf4',
    grassA: '#9ed0ab',
    grassB: '#92c59f',
    pathA: '#e4e9f2',
    pathB: '#dae1ed',
    plazaA: '#f5f7fb',
    plazaB: '#e9eef6',
    floorA: '#eef2f9',
    floorB: '#e2e8f3',
    wallTop: '#5b7299',
    wallFront: '#41557a',
    hedgeMain: '#559c78',
    hedgeLight: '#73ba96',
    waterA: '#6bb8eb',
    waterB: '#59a8de',
    bridge: '#b78e65',
    ink: '#263248',
  },
  quantum_lab: {
    bg: '#dce9f2',
    grassA: '#8ac9c2',
    grassB: '#7ebdb6',
    pathA: '#d5e6f2',
    pathB: '#c8ddeb',
    plazaA: '#ebf4fa',
    plazaB: '#deebf5',
    floorA: '#e8f1f8',
    floorB: '#dce8f2',
    wallTop: '#4c6d94',
    wallFront: '#355073',
    hedgeMain: '#448da1',
    hedgeLight: '#62abc0',
    waterA: '#43bce3',
    waterB: '#35acd4',
    bridge: '#7098c4',
    ink: '#1f3047',
  },
  alchemy_lab: {
    bg: '#e0ecec',
    grassA: '#96cbb6',
    grassB: '#8bc1ac',
    pathA: '#dce9ea',
    pathB: '#cfe0e2',
    plazaA: '#ebf4f5',
    plazaB: '#deecee',
    floorA: '#edf5f5',
    floorB: '#e1eded',
    wallTop: '#567885',
    wallFront: '#3c5b67',
    hedgeMain: '#479480',
    hedgeLight: '#64b59e',
    waterA: '#4ec4c4',
    waterB: '#3eb3b5',
    bridge: '#b99368',
    ink: '#243840',
  },
  sakura_track: {
    bg: '#f4e8ec',
    grassA: '#a3d69c',
    grassB: '#97cc90',
    pathA: '#e89d8b',
    pathB: '#df917e',
    plazaA: '#f7eee8',
    plazaB: '#efe2d9',
    floorA: '#f6ebd9',
    floorB: '#eddcc5',
    wallTop: '#ba6965',
    wallFront: '#944a47',
    hedgeMain: '#f29eb6',
    hedgeLight: '#fbc2d3',
    waterA: '#67bce4',
    waterB: '#57add6',
    bridge: '#c8905c',
    ink: '#352b3b',
    petals: true,
  },
  celestial_hall: {
    bg: '#e6e4f0',
    grassA: '#9dc6a8',
    grassB: '#91bc9d',
    pathA: '#efe3c6',
    pathB: '#e5d6b3',
    plazaA: '#f8f4e8',
    plazaB: '#efe8d5',
    floorA: '#eceaf5',
    floorB: '#e1def0',
    wallTop: '#525885',
    wallFront: '#383d63',
    hedgeMain: '#5d84a6',
    hedgeLight: '#7aa2c4',
    waterA: '#5c9fe3',
    waterB: '#4b8ed4',
    bridge: '#d1a356',
    ink: '#25263d',
  },
};

interface ActiveTween {
  entityId: string;
  from: Point;
  to: Point;
  elapsed: number;
  duration: number;
  style: string;
}

interface ActiveBeam {
  from: Point;
  to: Point;
  color: string;
  width: number;
  elapsed: number;
  duration: number;
}

interface ActiveBurst {
  tile: Point;
  color: string;
  style: string;
  elapsed: number;
  duration: number;
}

interface FloatingPopup {
  x: number;
  y: number;
  text: string;
  color: string;
  big: boolean;
  elapsed: number;
  duration: number;
}

interface PetalParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  rot: number;
  vrot: number;
}

interface ActiveRoomTransition {
  direction: PortalDirection | 'teleport';
  elapsed: number;
  duration: number;
  toLabel: string;
}

/**
 * Shortest-hop next portal hint on current map toward targetMapId via BFS across MAP_DEFINITIONS.
 */
function findNextPortalToward(fromMapId: MapId, targetMapId: MapId): Point | null {
  if (fromMapId === targetMapId) return null;
  const queue: Array<{ mapId: MapId; firstPortal: Point | null }> = [{ mapId: fromMapId, firstPortal: null }];
  const visited = new Set<MapId>([fromMapId]);

  while (queue.length > 0) {
    const cur = queue.shift()!;
    const def = MAP_DEFINITIONS[cur.mapId];
    for (const p of def.portals) {
      const first = cur.firstPortal ?? { x: p.x, y: p.y };
      if (p.targetMapId === targetMapId) return first;
      if (!visited.has(p.targetMapId)) {
        visited.add(p.targetMapId);
        queue.push({ mapId: p.targetMapId, firstPortal: first });
      }
    }
  }
  return null;
}

export class CanvasRenderer {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private engine: TacticalGridEngine;
  private sound: SoundSynth;

  private rafId: number | null = null;
  private lastTs = 0;
  private elapsed = 0;

  private tileSize = 44;
  private offsetX = 0;
  private offsetY = 0;
  private camX = 0;
  private camY = 0;
  private camInitialized = false;
  private lastMapId: MapId | null = null;

  private shakeTimer = 0;
  private shakeIntensity = 0;

  private tweens: ActiveTween[] = [];
  private beams: ActiveBeam[] = [];
  private bursts: ActiveBurst[] = [];
  private popups: FloatingPopup[] = [];
  private petals: PetalParticle[] = [];

  private snapshotCanvas: HTMLCanvasElement | null = null;
  private roomTransition: ActiveRoomTransition | null = null;

  constructor(canvas: HTMLCanvasElement, engine: TacticalGridEngine, sound: SoundSynth) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Unable to acquire 2D canvas context');
    this.ctx = ctx;
    this.engine = engine;
    this.sound = sound;

    for (let i = 0; i < 24; i++) {
      this.petals.push({
        x: Math.random() * 1400,
        y: Math.random() * 900,
        vx: -18 - Math.random() * 20,
        vy: 16 + Math.random() * 18,
        size: 3.5 + Math.random() * 3,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 3,
      });
    }
  }

  start(): void {
    if (this.rafId !== null) return;
    this.lastTs = performance.now();
    const tick = (ts: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (ts - this.lastTs) / 1000));
      this.lastTs = ts;
      this.update(dt);
      this.render();
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  stop(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  screenToTile(clientX: number, clientY: number): Point | null {
    const rect = this.canvas.getBoundingClientRect();
    const sx = clientX - rect.left;
    const sy = clientY - rect.top;
    const tx = Math.floor((sx - this.offsetX) / this.tileSize);
    const ty = Math.floor((sy - this.offsetY) / this.tileSize);
    const map = this.engine.currentMap;
    if (tx < 0 || ty < 0 || tx >= map.width || ty >= map.height) return null;
    return { x: tx, y: ty };
  }

  private ingestEvents(events: VisualEvent[]): void {
    const reduced = this.engine.save.settings.reducedMotion;
    for (const ev of events) {
      if (ev.type === 'sound') {
        this.sound.play(ev.sfx);
      } else if (ev.type === 'move') {
        if (!reduced) {
          this.tweens.push({
            entityId: ev.entityId,
            from: ev.from,
            to: ev.to,
            elapsed: 0,
            duration: ev.style === 'dash' || ev.style === 'swap' ? 0.16 : 0.14,
            style: ev.style,
          });
        }
      } else if (ev.type === 'beam') {
        this.beams.push({
          from: ev.from,
          to: ev.to,
          color: ev.color,
          width: ev.width ?? 5,
          elapsed: 0,
          duration: 0.28,
        });
      } else if (ev.type === 'burst') {
        this.bursts.push({
          tile: ev.tile,
          color: ev.color,
          style: ev.style,
          elapsed: 0,
          duration: 0.42,
        });
      } else if (ev.type === 'popup') {
        this.popups.push({
          x: ev.tile.x + 0.5,
          y: ev.tile.y + 0.15,
          text: ev.text,
          color: ev.color,
          big: Boolean(ev.big),
          elapsed: 0,
          duration: ev.big ? 1.15 : 0.85,
        });
      } else if (ev.type === 'shake' && !reduced) {
        this.shakeTimer = 0.22;
        this.shakeIntensity = Math.max(this.shakeIntensity, ev.intensity);
      } else if (ev.type === 'room_transition') {
        this.tweens = [];
        this.beams = [];
        this.bursts = [];
        if (!reduced && this.canvas.width > 0 && this.canvas.height > 0) {
          if (!this.snapshotCanvas) {
            this.snapshotCanvas = document.createElement('canvas');
          }
          if (
            this.snapshotCanvas.width !== this.canvas.width ||
            this.snapshotCanvas.height !== this.canvas.height
          ) {
            this.snapshotCanvas.width = this.canvas.width;
            this.snapshotCanvas.height = this.canvas.height;
          }
          const sctx = this.snapshotCanvas.getContext('2d');
          if (sctx) {
            sctx.setTransform(1, 0, 0, 1, 0, 0);
            sctx.clearRect(0, 0, this.snapshotCanvas.width, this.snapshotCanvas.height);
            sctx.drawImage(this.canvas, 0, 0);
          }
          this.roomTransition = {
            direction: ev.direction,
            elapsed: 0,
            duration: ev.direction === 'teleport' ? 0.22 : 0.28,
            toLabel: ev.label,
          };
        }
      }
    }
  }

  private update(dt: number): void {
    this.elapsed += dt;
    this.sound.muted = this.engine.save.settings.muted;
    this.sound.volume = this.engine.save.settings.volume;

    const events = this.engine.consumeVisualEvents();
    if (events.length > 0) this.ingestEvents(events);

    for (let i = this.tweens.length - 1; i >= 0; i--) {
      this.tweens[i].elapsed += dt;
      if (this.tweens[i].elapsed >= this.tweens[i].duration) this.tweens.splice(i, 1);
    }
    for (let i = this.beams.length - 1; i >= 0; i--) {
      this.beams[i].elapsed += dt;
      if (this.beams[i].elapsed >= this.beams[i].duration) this.beams.splice(i, 1);
    }
    for (let i = this.bursts.length - 1; i >= 0; i--) {
      this.bursts[i].elapsed += dt;
      if (this.bursts[i].elapsed >= this.bursts[i].duration) this.bursts.splice(i, 1);
    }
    for (let i = this.popups.length - 1; i >= 0; i--) {
      this.popups[i].elapsed += dt;
      if (this.popups[i].elapsed >= this.popups[i].duration) this.popups.splice(i, 1);
    }
    if (this.shakeTimer > 0) {
      this.shakeTimer = Math.max(0, this.shakeTimer - dt);
      if (this.shakeTimer <= 0) this.shakeIntensity = 0;
    }
    if (this.roomTransition) {
      this.roomTransition.elapsed += dt;
      if (this.roomTransition.elapsed >= this.roomTransition.duration) {
        this.roomTransition = null;
      }
    }

    for (const p of this.petals) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.vrot * dt;
      if (p.x < -20) p.x = 1420;
      if (p.y > 920) p.y = -20;
    }
  }

  private getEntityVisualPos(entityId: string, gridX: number, gridY: number): { x: number; y: number; lift: number } {
    for (let i = this.tweens.length - 1; i >= 0; i--) {
      const tw = this.tweens[i];
      if (tw.entityId !== entityId) continue;
      const t = Math.min(1, tw.elapsed / tw.duration);
      const ease = 1 - (1 - t) * (1 - t);
      const x = tw.from.x + (tw.to.x - tw.from.x) * ease;
      const y = tw.from.y + (tw.to.y - tw.from.y) * ease;
      const lift = tw.style === 'walk' || tw.style === 'knockback' || tw.style === 'lunge' ? Math.sin(t * Math.PI) * 0.22 : 0;
      return { x, y, lift };
    }
    return { x: gridX, y: gridY, lift: 0 };
  }

  private render(): void {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const rect = this.canvas.getBoundingClientRect();
    const cssW = Math.max(320, Math.floor(rect.width));
    const cssH = Math.max(240, Math.floor(rect.height));

    if (this.canvas.width !== Math.floor(cssW * dpr) || this.canvas.height !== Math.floor(cssH * dpr)) {
      this.canvas.width = Math.floor(cssW * dpr);
      this.canvas.height = Math.floor(cssH * dpr);
    }

    const ctx = this.ctx;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const map = this.engine.currentMap;
    const def = MAP_DEFINITIONS[map.mapId];
    const pal = BIOME_PALETTES[def.biome];

    // Compute room-slide / floor-shift transition offsets (Soul Knight style!)
    const rt = this.roomTransition;
    let newRoomTx = 0;
    let newRoomTy = 0;
    let oldRoomTx = 0;
    let oldRoomTy = 0;
    let oldRoomAlpha = 0;
    if (rt && this.snapshotCanvas) {
      const t = Math.min(1, rt.elapsed / rt.duration);
      const ease = 1 - (1 - t) * (1 - t) * (1 - t);
      if (rt.direction === 'east') {
        newRoomTx = cssW * (1 - ease);
        oldRoomTx = -cssW * ease;
        oldRoomAlpha = 1;
      } else if (rt.direction === 'west') {
        newRoomTx = -cssW * (1 - ease);
        oldRoomTx = cssW * ease;
        oldRoomAlpha = 1;
      } else if (rt.direction === 'south') {
        newRoomTy = cssH * (1 - ease);
        oldRoomTy = -cssH * ease;
        oldRoomAlpha = 1;
      } else if (rt.direction === 'north') {
        newRoomTy = -cssH * (1 - ease);
        oldRoomTy = cssH * ease;
        oldRoomAlpha = 1;
      } else if (rt.direction === 'up') {
        newRoomTy = -28 * (1 - ease);
        oldRoomTy = 26 * ease;
        oldRoomAlpha = 1 - ease;
      } else if (rt.direction === 'down') {
        newRoomTy = 28 * (1 - ease);
        oldRoomTy = -26 * ease;
        oldRoomAlpha = 1 - ease;
      } else {
        oldRoomAlpha = 1 - ease;
      }
    }

    // Background fill
    ctx.fillStyle = pal.bg;
    ctx.fillRect(0, 0, cssW, cssH);

    // Subtle twinkling stars in night_rooftop biome
    ctx.save();
    if (newRoomTx !== 0 || newRoomTy !== 0) {
      ctx.translate(newRoomTx, newRoomTy);
      ctx.fillStyle = pal.bg;
      ctx.fillRect(0, 0, cssW, cssH);
    }

    if (pal.stars) {
      ctx.save();
      for (let i = 0; i < 36; i++) {
        const sx = ((i * 197 + 41) % cssW);
        const sy = ((i * 131 + 29) % cssH);
        const tw = 0.35 + Math.sin(this.elapsed * 2.2 + i) * 0.35;
        ctx.fillStyle = `rgba(255, 244, 198, ${tw})`;
        ctx.beginPath();
        ctx.arc(sx, sy, (i % 3 === 0 ? 1.8 : 1.1), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Compute clean square tile size: maximize board space with slim minimal HUD
    const padX = 14;
    const padTop = 52;
    const padBottom = 74;
    const availW = Math.max(260, cssW - padX * 2);
    const availH = Math.max(200, cssH - padTop - padBottom);
    const fitSize = Math.floor(Math.min(availW / map.width, availH / map.height));
    this.tileSize = Math.max(34, Math.min(60, fitSize));

    const worldW = map.width * this.tileSize;
    const worldH = map.height * this.tileSize;

    const pVis = this.getEntityVisualPos('player', this.engine.player.x, this.engine.player.y);
    const desiredCamX = (pVis.x + 0.5) * this.tileSize;
    const desiredCamY = (pVis.y + 0.5) * this.tileSize;

    if (!this.camInitialized || this.lastMapId !== map.mapId) {
      this.camX = desiredCamX;
      this.camY = desiredCamY;
      this.camInitialized = true;
      this.lastMapId = map.mapId;
    } else {
      this.camX += (desiredCamX - this.camX) * 0.18;
      this.camY += (desiredCamY - this.camY) * 0.18;
    }

    let ox = worldW <= availW ? Math.floor((cssW - worldW) / 2) : Math.floor(cssW / 2 - this.camX);
    let oy =
      worldH <= availH
        ? Math.floor(padTop + (availH - worldH) / 2)
        : Math.floor(padTop + availH / 2 - this.camY);

    // Clamp camera neatly if map exceeds viewport
    if (worldW > availW) {
      ox = Math.min(padX, Math.max(cssW - padX - worldW, ox));
    }
    if (worldH > availH) {
      oy = Math.min(padTop, Math.max(cssH - padBottom - worldH, oy));
    }

    if (this.shakeTimer > 0) {
      const mag = this.shakeIntensity * (this.shakeTimer / 0.22);
      ox += Math.round((Math.random() - 0.5) * mag * 2);
      oy += Math.round((Math.random() - 0.5) * mag * 2);
    }

    this.offsetX = ox;
    this.offsetY = oy;

    ctx.save();
    ctx.translate(ox, oy);

    // Soft illustrated board drop shadow
    ctx.fillStyle = 'rgba(34, 46, 66, 0.14)';
    this.roundRect(ctx, -4, 6, worldW + 8, worldH + 4, 14);
    ctx.fill();

    // 1. Draw base square tiles
    this.drawTiles(ctx, map, pal);

    // 2. Draw surface elemental overlays (heated, bio, electrified)
    this.drawOverlays(ctx, map);

    // 3. Draw Quest Waypoint / Next Portal guidance
    this.drawQuestHints(ctx, map);

    // 4. Draw enemy telegraphed danger squares & intent arrows
    this.drawEnemyIntents(ctx, map);

    // 5. Draw active skill targeting preview & push arrows
    this.drawSkillPreview(ctx);

    // 6. Draw hover square outline
    if (this.engine.hoveredTile && this.engine.phase === 'playing') {
      const ht = this.engine.hoveredTile;
      const ts = this.tileSize;
      ctx.strokeStyle = 'rgba(43, 55, 75, 0.55)';
      ctx.lineWidth = 2;
      this.roundRect(ctx, ht.x * ts + 2, ht.y * ts + 2, ts - 4, ts - 4, 6);
      ctx.stroke();
    }

    // 7. Draw interactables (cat, coffee, shrine, podium, portals)
    this.drawInteractables(ctx, map, pal);

    // 8. Draw crates, defeated membranes, active membranes, and player sorted by Y for crisp 2.5D overlap!
    const drawList: Array<{ y: number; draw: () => void }> = [];

    for (const c of map.crates) {
      const v = this.getEntityVisualPos(c.id, c.x, c.y);
      drawList.push({ y: v.y, draw: () => this.drawCrate(ctx, c, v.x, v.y, pal) });
    }
    for (const m of map.membranes) {
      const v = this.getEntityVisualPos(m.id, m.x, m.y);
      drawList.push({
        y: m.defeated ? v.y - 0.15 : v.y,
        draw: () => this.drawMembrane(ctx, m, v.x, v.y, v.lift, pal),
      });
    }
    drawList.push({
      y: pVis.y + 0.05,
      draw: () => this.drawPlayer(ctx, pVis.x, pVis.y, pVis.lift, pal),
    });

    drawList.sort((a, b) => a.y - b.y);
    for (const item of drawList) item.draw();

    // 9. Draw VFX beams, bursts, and floating comic popups
    this.drawVfx(ctx);

    // Optional grid coordinate labels (toggleable in Settings)
    if (this.engine.save.settings.showGridCoords) {
      ctx.fillStyle = 'rgba(35, 45, 65, 0.42)';
      ctx.font = '600 9px monospace';
      ctx.textAlign = 'left';
      for (let y = 0; y < map.height; y++) {
        for (let x = 0; x < map.width; x++) {
          ctx.fillText(`${x},${y}`, x * this.tileSize + 3, y * this.tileSize + 10);
        }
      }
    }

    ctx.restore();

    // Gentle drifting sakura petals in Sakura Tower biome
    if (pal.petals && !this.engine.save.settings.reducedMotion) {
      ctx.save();
      for (const p of this.petals) {
        ctx.save();
        ctx.translate(p.x % (cssW + 40), p.y % (cssH + 40));
        ctx.rotate(p.rot);
        ctx.fillStyle = 'rgba(248, 174, 198, 0.72)';
        ctx.beginPath();
        ctx.ellipse(0, 0, p.size, p.size * 0.55, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();
    }

    ctx.restore();

    // Draw outgoing room snapshot sliding/fading cleanly out during room transition
    if (rt && this.snapshotCanvas && oldRoomAlpha > 0.01) {
      ctx.save();
      ctx.globalAlpha = oldRoomAlpha;
      ctx.drawImage(this.snapshotCanvas, oldRoomTx, oldRoomTy, cssW, cssH);
      ctx.restore();
    }
  }

  private drawTiles(ctx: CanvasRenderingContext2D, map: RuntimeMapState, pal: Palette): void {
    const ts = this.tileSize;

    for (let y = 0; y < map.height; y++) {
      for (let x = 0; x < map.width; x++) {
        const tile = map.tiles[y][x];
        const px = x * ts;
        const py = y * ts;
        const checker = (x + y) % 2 === 0;

        // Ground base fill
        if (tile === 'water') {
          ctx.fillStyle = checker ? pal.waterA : pal.waterB;
          ctx.fillRect(px, py, ts, ts);
          // Animated shimmer lines
          const wave = Math.sin(this.elapsed * 2.4 + x * 0.8 + y * 0.5) * 2.5;
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.42)';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(px + ts * 0.2 + wave, py + ts * 0.36);
          ctx.lineTo(px + ts * 0.56 + wave, py + ts * 0.36);
          ctx.moveTo(px + ts * 0.42 - wave, py + ts * 0.68);
          ctx.lineTo(px + ts * 0.78 - wave, py + ts * 0.68);
          ctx.stroke();

          // Shoreline highlight if tile above is non-water
          if (y > 0 && map.tiles[y - 1][x] !== 'water') {
            ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
            ctx.fillRect(px, py, ts, 3);
          }
          continue;
        }

        if (tile === 'path' || tile === 'portal') {
          ctx.fillStyle = checker ? pal.pathA : pal.pathB;
        } else if (tile === 'plaza' || tile === 'podium') {
          ctx.fillStyle = checker ? pal.plazaA : pal.plazaB;
        } else if (
          tile === 'floor' ||
          tile === 'switch' ||
          tile === 'gate_closed' ||
          tile === 'gate_open' ||
          tile === 'warp_a' ||
          tile === 'warp_b' ||
          tile === 'soup'
        ) {
          ctx.fillStyle = checker ? pal.floorA : pal.floorB;
        } else if (tile === 'bridge') {
          ctx.fillStyle = pal.waterB;
          ctx.fillRect(px, py, ts, ts);
          ctx.fillStyle = pal.bridge;
          ctx.fillRect(px + 1, py + 2, ts - 2, ts - 4);
          ctx.strokeStyle = 'rgba(65, 40, 20, 0.32)';
          ctx.lineWidth = 1.2;
          for (let i = 1; i <= 3; i++) {
            const ly = py + (ts / 4) * i;
            ctx.beginPath();
            ctx.moveTo(px + 2, ly);
            ctx.lineTo(px + ts - 2, ly);
            ctx.stroke();
          }
          continue;
        } else if (tile === 'ice') {
          ctx.fillStyle = checker ? '#bce9fb' : '#afe2f7';
          ctx.fillRect(px, py, ts, ts);
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.moveTo(px + ts * 0.2, py + ts * 0.35);
          ctx.lineTo(px + ts * 0.38, py + ts * 0.17);
          ctx.moveTo(px + ts * 0.56, py + ts * 0.8);
          ctx.lineTo(px + ts * 0.8, py + ts * 0.56);
          ctx.stroke();
          ctx.strokeStyle = 'rgba(72, 160, 212, 0.35)';
          ctx.lineWidth = 1;
          ctx.strokeRect(px + 0.5, py + 0.5, ts - 1, ts - 1);
          continue;
        } else {
          ctx.fillStyle = checker ? pal.grassA : pal.grassB;
        }

        ctx.fillRect(px, py, ts, ts);

        // Crisp subtle grid lines
        ctx.strokeStyle = 'rgba(40, 56, 78, 0.08)';
        ctx.lineWidth = 1;
        ctx.strokeRect(px + 0.5, py + 0.5, ts - 1, ts - 1);

        // Tiny grass flower / tuft ornament on deterministic squares
        if (tile === 'grass' && (x * 13 + y * 7) % 9 === 0) {
          ctx.fillStyle = 'rgba(255, 255, 255, 0.58)';
          ctx.beginPath();
          ctx.arc(px + ts * 0.3, py + ts * 0.65, 2, 0, Math.PI * 2);
          ctx.fill();
        }

        // Wall 2.5D illustrated block
        if (tile === 'wall') {
          const frontH = Math.round(ts * 0.28);
          ctx.fillStyle = pal.wallFront;
          ctx.fillRect(px, py + ts - frontH, ts, frontH);
          ctx.fillStyle = pal.wallTop;
          ctx.fillRect(px, py, ts, ts - frontH);
          // Highlight inner bevel
          ctx.fillStyle = 'rgba(255, 255, 255, 0.18)';
          ctx.fillRect(px + 2, py + 2, ts - 4, 3);
          ctx.strokeStyle = 'rgba(32, 42, 58, 0.25)';
          ctx.lineWidth = 1;
          ctx.strokeRect(px + 0.5, py + 0.5, ts - 1, ts - 1);
        }

        // Hedge / Illustrated Tree / Sakura Tree
        if (tile === 'hedge') {
          const cx = px + ts * 0.5;
          const cy = py + ts * 0.52;
          const r = ts * 0.37;
          // Shadow
          ctx.fillStyle = 'rgba(30, 44, 58, 0.16)';
          ctx.beginPath();
          ctx.ellipse(cx, py + ts * 0.78, r * 0.95, r * 0.42, 0, 0, Math.PI * 2);
          ctx.fill();
          // Canopy puffs
          ctx.fillStyle = pal.hedgeMain;
          ctx.strokeStyle = pal.ink;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.arc(cx, cy - r * 0.15, r * 0.85, 0, Math.PI * 2);
          ctx.arc(cx - r * 0.42, cy + r * 0.15, r * 0.58, 0, Math.PI * 2);
          ctx.arc(cx + r * 0.42, cy + r * 0.15, r * 0.58, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          // Sunlit highlight puff
          ctx.fillStyle = pal.hedgeLight;
          ctx.beginPath();
          ctx.arc(cx - r * 0.2, cy - r * 0.32, r * 0.4, 0, Math.PI * 2);
          ctx.fill();
        }

        // Switch plate
        if (tile === 'switch') {
          ctx.fillStyle = map.gatesOpened ? '#38b2ac' : '#4a90d9';
          ctx.strokeStyle = pal.ink;
          ctx.lineWidth = 1.6;
          this.roundRect(ctx, px + ts * 0.18, py + ts * 0.18, ts * 0.64, ts * 0.64, 8);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#fff';
          ctx.font = `700 ${Math.round(ts * 0.34)}px sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('S', px + ts * 0.5, py + ts * 0.52);
        }

        // Quantum Entanglement Warp Pads (α / β)
        if (tile === 'warp_a' || tile === 'warp_b') {
          const cx = px + ts * 0.5;
          const cy = py + ts * 0.5;
          const isA = tile === 'warp_a';
          const col = isA ? '#22b8d6' : '#8c5cf2';
          const spin = this.elapsed * (isA ? 2.4 : -2.4);

          ctx.save();
          ctx.fillStyle = isA ? 'rgba(34, 184, 214, 0.22)' : 'rgba(140, 92, 242, 0.22)';
          ctx.beginPath();
          ctx.arc(cx, cy, ts * 0.38, 0, Math.PI * 2);
          ctx.fill();

          ctx.strokeStyle = col;
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.arc(cx, cy, ts * 0.34, spin, spin + Math.PI * 1.35);
          ctx.stroke();

          ctx.fillStyle = col;
          ctx.font = `800 ${Math.round(ts * 0.34)}px sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(isA ? 'α' : 'β', cx, cy + 1);
          ctx.restore();
        }

        // Energy Gate
        if (tile === 'gate_closed') {
          ctx.fillStyle = 'rgba(45, 198, 214, 0.26)';
          ctx.fillRect(px + 2, py + 2, ts - 4, ts - 4);
          ctx.strokeStyle = '#20a4b8';
          ctx.lineWidth = 3;
          for (let i = 1; i <= 3; i++) {
            const gx = px + (ts / 4) * i;
            ctx.beginPath();
            ctx.moveTo(gx, py + 4);
            ctx.lineTo(gx, py + ts - 4);
            ctx.stroke();
          }
          ctx.strokeStyle = pal.ink;
          ctx.lineWidth = 1.6;
          ctx.strokeRect(px + 2, py + 2, ts - 4, ts - 4);
        } else if (tile === 'gate_open') {
          ctx.strokeStyle = 'rgba(56, 178, 172, 0.45)';
          ctx.lineWidth = 2;
          ctx.setLineDash([4, 3]);
          ctx.strokeRect(px + 3, py + 3, ts - 6, ts - 6);
          ctx.setLineDash([]);
        }
      }
    }
  }

  private drawOverlays(ctx: CanvasRenderingContext2D, map: RuntimeMapState): void {
    const ts = this.tileSize;
    for (let y = 0; y < map.height; y++) {
      for (let x = 0; x < map.width; x++) {
        const ov = map.overlays[y][x];
        if (ov.kind === 'none') continue;
        const px = x * ts;
        const py = y * ts;
        if (ov.kind === 'heated') {
          ctx.fillStyle = 'rgba(239, 108, 59, 0.32)';
          ctx.fillRect(px + 2, py + 2, ts - 4, ts - 4);
          ctx.strokeStyle = 'rgba(224, 72, 34, 0.72)';
          ctx.lineWidth = 1.6;
          ctx.strokeRect(px + 3, py + 3, ts - 6, ts - 6);
        } else if (ov.kind === 'bio') {
          ctx.fillStyle = 'rgba(98, 194, 78, 0.34)';
          ctx.fillRect(px + 2, py + 2, ts - 4, ts - 4);
          ctx.fillStyle = 'rgba(84, 178, 62, 0.65)';
          const bob = Math.sin(this.elapsed * 4 + x + y) * 2;
          ctx.beginPath();
          ctx.arc(px + ts * 0.35, py + ts * 0.45 + bob, 3, 0, Math.PI * 2);
          ctx.arc(px + ts * 0.68, py + ts * 0.62 - bob, 2.5, 0, Math.PI * 2);
          ctx.fill();
        } else if (ov.kind === 'electrified') {
          ctx.fillStyle = 'rgba(66, 196, 255, 0.42)';
          ctx.fillRect(px + 1, py + 1, ts - 2, ts - 2);
        }
      }
    }
  }

  private drawQuestHints(ctx: CanvasRenderingContext2D, map: RuntimeMapState): void {
    const lvl = this.engine.getActiveLevel();
    if (!lvl) return;
    const ts = this.tileSize;
    const pulse = 0.55 + Math.sin(this.elapsed * 4.2) * 0.35;

    let hintPt: Point | null = null;
    if (lvl.targetMapId === map.mapId) {
      hintPt = lvl.targetPos;
    } else {
      hintPt = findNextPortalToward(map.mapId, lvl.targetMapId);
    }
    if (!hintPt) return;

    const cx = (hintPt.x + 0.5) * ts;
    const cy = (hintPt.y + 0.5) * ts;
    ctx.save();
    ctx.strokeStyle = `rgba(235, 162, 32, ${pulse})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cx, cy, ts * (0.42 + (1 - pulse) * 0.18), 0, Math.PI * 2);
    ctx.stroke();

    // Clean golden ★ icon beacon (no wordy text pill!)
    const bob = Math.sin(this.elapsed * 3.8) * 2.5;
    const badgeX = Math.max(14, Math.min(map.width * ts - 14, cx));
    const badgeY =
      hintPt.y === 0
        ? (hintPt.y + 1) * ts + 8 + bob
        : Math.max(12, Math.min(map.height * ts - 12, hintPt.y * ts - 8 + bob));
    ctx.fillStyle = '#e89624';
    ctx.beginPath();
    ctx.arc(badgeX, badgeY, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = '800 11px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('★', badgeX, badgeY + 0.5);
    ctx.restore();
  }

  private drawEnemyIntents(ctx: CanvasRenderingContext2D, map: RuntimeMapState): void {
    const ts = this.tileSize;
    const pulse = 0.24 + Math.sin(this.elapsed * 5.2) * 0.1;

    for (const m of map.membranes) {
      if (m.defeated || !m.intent) continue;
      const intent = m.intent;

      if (intent.kind === 'slam' || intent.kind === 'beam' || intent.kind === 'lunge') {
        for (const t of intent.targetTiles) {
          const px = t.x * ts;
          const py = t.y * ts;
          ctx.fillStyle = `rgba(228, 66, 76, ${pulse})`;
          ctx.fillRect(px + 2, py + 2, ts - 4, ts - 4);

          // Crisp diagonal warning stripes
          ctx.save();
          ctx.beginPath();
          ctx.rect(px + 2, py + 2, ts - 4, ts - 4);
          ctx.clip();
          ctx.strokeStyle = 'rgba(218, 46, 62, 0.42)';
          ctx.lineWidth = 2;
          for (let k = -ts; k < ts * 2; k += 10) {
            ctx.beginPath();
            ctx.moveTo(px + k, py);
            ctx.lineTo(px + k + ts, py + ts);
            ctx.stroke();
          }
          ctx.restore();

          ctx.strokeStyle = 'rgba(214, 42, 58, 0.82)';
          ctx.lineWidth = 1.8;
          ctx.strokeRect(px + 2.5, py + 2.5, ts - 5, ts - 5);

          // Crisp '!' warning icon in top-left corner of danger square
          ctx.fillStyle = '#d62a3a';
          ctx.font = '800 11px sans-serif';
          ctx.textAlign = 'left';
          ctx.textBaseline = 'top';
          ctx.fillText('!', px + 5, py + 3);
        }

        // Draw directional arrow from attacker to center of intent
        if (intent.targetTiles.length > 0) {
          const aim = intent.destination ?? intent.targetTiles[0];
          this.drawArrow(
            ctx,
            (m.x + 0.5) * ts,
            (m.y + 0.5) * ts,
            (aim.x + 0.5) * ts,
            (aim.y + 0.5) * ts,
            'rgba(218, 46, 62, 0.78)',
            true,
          );
        }
      } else if (intent.kind === 'move' && intent.destination) {
        this.drawArrow(
          ctx,
          (m.x + 0.5) * ts,
          (m.y + 0.5) * ts,
          (intent.destination.x + 0.5) * ts,
          (intent.destination.y + 0.5) * ts,
          'rgba(100, 114, 140, 0.55)',
          true,
        );
      } else if (intent.kind === 'summon' && intent.destination) {
        const d = intent.destination;
        ctx.strokeStyle = '#dd8d28';
        ctx.lineWidth = 2;
        ctx.setLineDash([4, 3]);
        ctx.strokeRect(d.x * ts + 4, d.y * ts + 4, ts - 8, ts - 8);
        ctx.setLineDash([]);
      }
    }
  }

  private drawSkillPreview(ctx: CanvasRenderingContext2D): void {
    const skillId = this.engine.selectedSkillId;
    if (!skillId || this.engine.phase !== 'playing') return;
    const preview = this.engine.getSkillPreview(skillId, this.engine.hoveredTile);
    const ts = this.tileSize;

    // Valid target tiles
    for (const pt of preview.validTiles) {
      ctx.fillStyle = preview.canCast ? 'rgba(42, 168, 198, 0.2)' : 'rgba(170, 82, 82, 0.16)';
      ctx.fillRect(pt.x * ts + 2, pt.y * ts + 2, ts - 4, ts - 4);
      ctx.strokeStyle = preview.canCast ? 'rgba(32, 146, 178, 0.75)' : 'rgba(180, 70, 70, 0.65)';
      ctx.lineWidth = 1.6;
      ctx.strokeRect(pt.x * ts + 2.5, pt.y * ts + 2.5, ts - 5, ts - 5);
    }

    // Affected AoE tiles
    for (const pt of preview.affectedTiles) {
      ctx.fillStyle = 'rgba(244, 174, 42, 0.34)';
      ctx.fillRect(pt.x * ts + 2, pt.y * ts + 2, ts - 4, ts - 4);
      ctx.strokeStyle = '#e08922';
      ctx.lineWidth = 2.2;
      ctx.strokeRect(pt.x * ts + 2.5, pt.y * ts + 2.5, ts - 5, ts - 5);
    }

    // Push outcome arrows!
    for (const arrow of preview.pushArrows) {
      const col =
        arrow.outcome === 'drown'
          ? '#1e88e5'
          : arrow.outcome === 'wall_slam' || arrow.outcome === 'bump'
            ? '#e53935'
            : '#f59e0b';
      this.drawArrow(
        ctx,
        (arrow.from.x + 0.5) * ts,
        (arrow.from.y + 0.5) * ts,
        (arrow.to.x + 0.5) * ts,
        (arrow.to.y + 0.5) * ts,
        col,
        false,
      );
      if (arrow.outcome !== 'move') {
        const tag =
          arrow.outcome === 'drown'
            ? '落水'
            : arrow.outcome === 'wall_slam'
              ? '撞墙'
              : arrow.outcome === 'bump'
                ? '互撞'
                : '滑冰';
        const tx = (arrow.to.x + 0.5) * ts;
        const ty = arrow.to.y * ts + 4;
        ctx.fillStyle = col;
        this.roundRect(ctx, tx - 20, ty - 9, 40, 17, 8);
        ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.font = '700 10px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(tag, tx, ty);
      }
    }
  }

  private drawInteractables(ctx: CanvasRenderingContext2D, map: RuntimeMapState, pal: Palette): void {
    const def = MAP_DEFINITIONS[map.mapId];
    const ts = this.tileSize;

    // Open Wall Doorways & Vertical Stairs/Elevators (Soul Knight room-grid style!)
    for (const p of def.portals) {
      const tiles = getPortalTiles(p);
      const isVertical = p.direction === 'up' || p.direction === 'down';
      const targetDef = MAP_DEFINITIONS[p.targetMapId];
      const pulse = 0.5 + 0.5 * Math.sin(this.elapsed * 3.4);

      if (isVertical) {
        // Elevator (6# dorm) or Staircase (Teach 3 3A/3B)
        const px = p.x * ts;
        const py = p.y * ts;
        const cx = px + ts * 0.5;
        const cy = py + ts * 0.5;
        const isUp = p.direction === 'up';
        const accent = isUp ? '#6c5ce7' : '#3f7fd4';

        ctx.save();
        // Platform recess
        ctx.fillStyle = isUp ? 'rgba(108, 92, 231, 0.16)' : 'rgba(63, 127, 212, 0.16)';
        ctx.strokeStyle = accent;
        ctx.lineWidth = 2;
        this.roundRect(ctx, px + 3, py + 3, ts - 6, ts - 6, 7);
        ctx.fill();
        ctx.stroke();

        // Crisp stair treads
        ctx.strokeStyle = 'rgba(43, 53, 72, 0.34)';
        ctx.lineWidth = 1.4;
        for (let s = 1; s <= 3; s++) {
          const sy = py + ts * (0.2 + s * 0.16);
          ctx.beginPath();
          ctx.moveTo(px + ts * 0.2, sy);
          ctx.lineTo(px + ts * 0.8, sy);
          ctx.stroke();
        }

        // Animated vertical direction arrow badge
        const bob = (isUp ? -1 : 1) * pulse * 2.4;
        ctx.fillStyle = accent;
        ctx.beginPath();
        if (isUp) {
          ctx.moveTo(cx, cy - ts * 0.26 + bob);
          ctx.lineTo(cx + ts * 0.2, cy + ts * 0.08 + bob);
          ctx.lineTo(cx - ts * 0.2, cy + ts * 0.08 + bob);
        } else {
          ctx.moveTo(cx, cy + ts * 0.26 + bob);
          ctx.lineTo(cx + ts * 0.2, cy - ts * 0.08 + bob);
          ctx.lineTo(cx - ts * 0.2, cy - ts * 0.08 + bob);
        }
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      } else {
        // Cardinal open wall corridor doorway (2-3 tiles wide!)
        const minX = Math.min(...tiles.map((t) => t.x));
        const maxX = Math.max(...tiles.map((t) => t.x));
        const minY = Math.min(...tiles.map((t) => t.y));
        const maxY = Math.max(...tiles.map((t) => t.y));

        const rx = minX * ts;
        const ry = minY * ts;
        const rw = (maxX - minX + 1) * ts;
        const rh = (maxY - minY + 1) * ts;

        ctx.save();
        // Warm recessed corridor threshold highlight
        const grad =
          p.direction === 'east'
            ? ctx.createLinearGradient(rx, ry, rx + rw, ry)
            : p.direction === 'west'
              ? ctx.createLinearGradient(rx + rw, ry, rx, ry)
              : p.direction === 'south'
                ? ctx.createLinearGradient(rx, ry, rx, ry + rh)
                : ctx.createLinearGradient(rx, ry + rh, rx, ry);
        grad.addColorStop(0, 'rgba(63, 127, 212, 0.08)');
        grad.addColorStop(1, 'rgba(63, 127, 212, 0.28)');
        ctx.fillStyle = grad;
        ctx.fillRect(rx, ry, rw, rh);

        // Archway stone jamb caps flanking the corridor opening
        ctx.fillStyle = pal.wallFront;
        const cap = Math.max(4, Math.round(ts * 0.13));
        if (p.direction === 'north' || p.direction === 'south') {
          ctx.fillRect(rx, ry, cap, rh);
          ctx.fillRect(rx + rw - cap, ry, cap, rh);
        } else {
          ctx.fillRect(rx, ry, rw, cap);
          ctx.fillRect(rx, ry + rh - cap, rw, cap);
        }

        // Crisp glowing outward chevron on center tile of doorway
        const cx = (p.x + 0.5) * ts;
        const cy = (p.y + 0.5) * ts;
        const slide = (pulse - 0.5) * 4.5;
        const sz = ts * 0.2;
        ctx.strokeStyle = `rgba(43, 98, 178, ${0.62 + pulse * 0.34})`;
        ctx.lineWidth = 2.6;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        if (p.direction === 'east') {
          ctx.moveTo(cx - sz * 0.5 + slide, cy - sz);
          ctx.lineTo(cx + sz * 0.6 + slide, cy);
          ctx.lineTo(cx - sz * 0.5 + slide, cy + sz);
        } else if (p.direction === 'west') {
          ctx.moveTo(cx + sz * 0.5 - slide, cy - sz);
          ctx.lineTo(cx - sz * 0.6 - slide, cy);
          ctx.lineTo(cx + sz * 0.5 - slide, cy + sz);
        } else if (p.direction === 'south') {
          ctx.moveTo(cx - sz, cy - sz * 0.5 + slide);
          ctx.lineTo(cx, cy + sz * 0.6 + slide);
          ctx.lineTo(cx + sz, cy - sz * 0.5 + slide);
        } else {
          ctx.moveTo(cx - sz, cy + sz * 0.5 - slide);
          ctx.lineTo(cx, cy - sz * 0.6 - slide);
          ctx.lineTo(cx + sz, cy + sz * 0.5 - slide);
        }
        ctx.stroke();
        ctx.restore();
      }

      // Show clean short destination label only on hover or immediately adjacent (dist <= 2)
      const dist = Math.min(
        ...tiles.map((t) => Math.abs(t.x - this.engine.player.x) + Math.abs(t.y - this.engine.player.y)),
      );
      const isHovered =
        this.engine.hoveredTile !== null &&
        tiles.some((t) => t.x === this.engine.hoveredTile!.x && t.y === this.engine.hoveredTile!.y);

      if (dist <= 2 || isHovered) {
        const tagText = targetDef.shortName;

        let lx = (p.x + 0.5) * ts;
        let ly = (p.y + 0.5) * ts;
        if (p.direction === 'north') ly = ts * 0.52;
        else if (p.direction === 'south') ly = (map.height - 0.48) * ts;
        else if (p.direction === 'west') {
          lx = ts * 1.75;
          ly = (Math.min(...tiles.map((t) => t.y)) - 0.38) * ts;
        } else if (p.direction === 'east') {
          lx = (map.width - 1.75) * ts;
          ly = (Math.min(...tiles.map((t) => t.y)) - 0.38) * ts;
        } else {
          ly = (p.y - 0.42) * ts;
        }

        ctx.save();
        ctx.font = '800 11px "PingFang SC", "Microsoft YaHei", sans-serif';
        const tw = Math.max(36, ctx.measureText(tagText).width + 8);
        const clampedX = Math.max(tw / 2 + 6, Math.min(map.width * ts - tw / 2 - 6, lx));
        const clampedY = Math.max(12, Math.min(map.height * ts - 12, ly));

        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.lineWidth = 3.2;
        ctx.lineJoin = 'round';
        ctx.strokeStyle = 'rgba(253, 250, 242, 0.92)';
        ctx.strokeText(tagText, clampedX, clampedY);
        ctx.fillStyle = isVertical ? '#5b3fd4' : pal.ink;
        ctx.fillText(tagText, clampedX, clampedY);
        ctx.restore();
      }
    }

    // Interactables (cat, coffee, shrine, podium)
    for (const item of def.interactables) {
      const cx = (item.x + 0.5) * ts;
      const cy = (item.y + 0.5) * ts;
      const used = map.usedInteractables.has(item.id) && item.kind !== 'podium';

      ctx.save();
      if (used) ctx.globalAlpha = 0.55;

      if (item.kind === 'podium') {
        // Golden academic lectern
        ctx.fillStyle = '#d99b38';
        ctx.strokeStyle = pal.ink;
        ctx.lineWidth = 1.8;
        this.roundRect(ctx, cx - ts * 0.32, cy - ts * 0.26, ts * 0.64, ts * 0.52, 7);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#fff6dc';
        ctx.fillRect(cx - ts * 0.2, cy - ts * 0.14, ts * 0.4, ts * 0.22);
        ctx.fillStyle = '#d47f16';
        ctx.font = `700 ${Math.round(ts * 0.28)}px sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('★', cx, cy - ts * 0.02);
      } else if (item.kind === 'cat') {
        // Cute sleeping campus orange cat
        const wag = Math.sin(this.elapsed * 4.5) * 3;
        ctx.strokeStyle = '#d47c37';
        ctx.lineWidth = 3;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(cx + ts * 0.18, cy + ts * 0.08);
        ctx.quadraticCurveTo(cx + ts * 0.38, cy - ts * 0.05 + wag, cx + ts * 0.3, cy - ts * 0.18 + wag);
        ctx.stroke();

        ctx.fillStyle = '#f29e4c';
        ctx.strokeStyle = pal.ink;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.ellipse(cx, cy + ts * 0.06, ts * 0.28, ts * 0.2, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Cat ears
        ctx.beginPath();
        ctx.moveTo(cx - ts * 0.2, cy - ts * 0.05);
        ctx.lineTo(cx - ts * 0.24, cy - ts * 0.24);
        ctx.lineTo(cx - ts * 0.08, cy - ts * 0.12);
        ctx.moveTo(cx + ts * 0.04, cy - ts * 0.12);
        ctx.lineTo(cx + ts * 0.16, cy - ts * 0.24);
        ctx.lineTo(cx + ts * 0.18, cy - ts * 0.05);
        ctx.fill();
        ctx.stroke();

        // Happy closed eyes
        ctx.strokeStyle = pal.ink;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(cx - ts * 0.1, cy + ts * 0.04, 2.5, Math.PI, 0);
        ctx.arc(cx + ts * 0.06, cy + ts * 0.04, 2.5, Math.PI, 0);
        ctx.stroke();
      } else if (item.kind === 'coffee') {
        // 1958 Coffee kiosk cup/stall
        ctx.fillStyle = '#fff5e6';
        ctx.strokeStyle = pal.ink;
        ctx.lineWidth = 1.7;
        this.roundRect(ctx, cx - ts * 0.28, cy - ts * 0.2, ts * 0.56, ts * 0.48, 6);
        ctx.fill();
        ctx.stroke();
        // Red/cream striped awning
        ctx.fillStyle = '#c85a48';
        this.roundRect(ctx, cx - ts * 0.33, cy - ts * 0.32, ts * 0.66, ts * 0.2, 5);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#6f4528';
        ctx.font = `700 ${Math.round(ts * 0.22)}px sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('1958', cx, cy + ts * 0.08);
      } else if (item.kind === 'soup') {
        // Canteen Steaming Seaweed Soup Bowl (灵魂紫菜汤!)
        ctx.fillStyle = '#fff9ee';
        ctx.strokeStyle = pal.ink;
        ctx.lineWidth = 1.7;
        ctx.beginPath();
        ctx.arc(cx, cy + ts * 0.04, ts * 0.28, 0, Math.PI);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Soup surface + seaweed flecks
        ctx.fillStyle = '#6ec287';
        ctx.beginPath();
        ctx.ellipse(cx, cy + ts * 0.04, ts * 0.26, ts * 0.1, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // Rising warm steam curl
        const st = Math.sin(this.elapsed * 4 + item.x) * 2;
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(cx - 5, cy - ts * 0.12);
        ctx.quadraticCurveTo(cx - 8 + st, cy - ts * 0.24, cx - 3, cy - ts * 0.32);
        ctx.moveTo(cx + 5, cy - ts * 0.12);
        ctx.quadraticCurveTo(cx + 2 - st, cy - ts * 0.24, cx + 6, cy - ts * 0.32);
        ctx.stroke();
      } else if (item.kind === 'shrine') {
        // Academic bulletin / study shrine
        ctx.fillStyle = '#6789c4';
        ctx.strokeStyle = pal.ink;
        ctx.lineWidth = 1.7;
        this.roundRect(ctx, cx - ts * 0.26, cy - ts * 0.3, ts * 0.52, ts * 0.58, 7);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#edf3ff';
        ctx.fillRect(cx - ts * 0.16, cy - ts * 0.18, ts * 0.32, ts * 0.28);
        ctx.fillStyle = '#3f68b2';
        ctx.font = `700 ${Math.round(ts * 0.22)}px sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('研', cx, cy - ts * 0.03);
      }
      ctx.restore();
    }
  }

  private drawCrate(
    ctx: CanvasRenderingContext2D,
    crate: CrateEntity,
    vx: number,
    vy: number,
    pal: Palette,
  ): void {
    const ts = this.tileSize;
    const px = vx * ts;
    const py = vy * ts;
    const isPhys = crate.kind === 'physics_box';

    ctx.save();
    ctx.fillStyle = 'rgba(30, 42, 60, 0.18)';
    ctx.beginPath();
    ctx.ellipse(px + ts * 0.5, py + ts * 0.8, ts * 0.34, ts * 0.14, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = isPhys ? '#e69854' : '#cfa06e';
    ctx.strokeStyle = pal.ink;
    ctx.lineWidth = 1.8;
    this.roundRect(ctx, px + ts * 0.15, py + ts * 0.16, ts * 0.7, ts * 0.64, 7);
    ctx.fill();
    ctx.stroke();

    // Inner cross brace / gear badge
    ctx.fillStyle = isPhys ? '#fff3e2' : '#ebd0ab';
    this.roundRect(ctx, px + ts * 0.24, py + ts * 0.25, ts * 0.52, ts * 0.44, 4);
    ctx.fill();

    ctx.fillStyle = isPhys ? '#c55b26' : '#8a623b';
    ctx.font = `700 ${Math.round(ts * 0.3)}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(isPhys ? '⚙' : '桌', px + ts * 0.5, py + ts * 0.48);
    ctx.restore();
  }

  private drawMembrane(
    ctx: CanvasRenderingContext2D,
    m: MembraneEntity,
    vx: number,
    vy: number,
    lift: number,
    pal: Palette,
  ): void {
    const ts = this.tileSize;
    const cx = (vx + 0.5) * ts;
    const floatBob = m.floating ? Math.sin(this.elapsed * 3.2 + m.homeX) * 4.5 : 0;
    const baseY = (vy + 0.56 - lift) * ts + floatBob;

    // Authentic glossy 3-stop membrane orb palettes inspired directly by the iconic golden 膜 GIF!
    const orbPalettes: Record<string, { hi: string; mid: string; lo: string; stroke: string }> = {
      shaopin: { hi: '#fff394', mid: '#ffd54a', lo: '#eba022', stroke: '#b55e14' }, // Classic iconic golden-yellow 膜!
      math: { hi: '#ffdbe9', mid: '#ff96bf', lo: '#db5c8f', stroke: '#8f2953' },
      physics: { hi: '#ccf0ff', mid: '#6bc4f7', lo: '#3688cf', stroke: '#1e5087' },
      chem: { hi: '#cdfae0', mid: '#64d993', lo: '#329e5e', stroke: '#1d663b' },
      info: { hi: '#e6dcff', mid: '#a887f7', lo: '#6d4bc4', stroke: '#422882' },
      bio: { hi: '#eefca4', mid: '#b0e042', lo: '#6fa61e', stroke: '#446b0e' },
      track: { hi: '#ffd0cc', mid: '#ff6e7a', lo: '#cf3646', stroke: '#871c28' },
      ddl: { hi: '#e8d6ff', mid: '#926ef5', lo: '#5131ad', stroke: '#2c1866' },
      ring: { hi: '#c9f7ff', mid: '#3ecff0', lo: '#1d7db8', stroke: '#0f446b' },
      sports: { hi: '#ffd8ba', mid: '#ff7f45', lo: '#cc3f23', stroke: '#7a1f0e' },
      defense: { hi: '#ffeaa8', mid: '#f2a42e', lo: '#c44b2c', stroke: '#781f14' },
      defeated: { hi: '#eef7ec', mid: '#cbe6cb', lo: '#98c79e', stroke: '#4a7a56' },
      heated: { hi: '#ffd6a8', mid: '#ff7a45', lo: '#d63e1e', stroke: '#8c220c' },
      chilled: { hi: '#e3f9ff', mid: '#7bd6fa', lo: '#399fd6', stroke: '#1e5e8a' },
      poisoned: { hi: '#dff7b2', mid: '#82d452', lo: '#479428', stroke: '#285c14' },
    };

    const palKey = m.defeated
      ? 'defeated'
      : m.status.heated > 0
        ? 'heated'
        : m.status.chilled > 0
          ? 'chilled'
          : m.status.poisoned > 0
            ? 'poisoned'
            : m.bossKind && orbPalettes[m.bossKind]
              ? m.bossKind
              : m.deptId;
    const mp = orbPalettes[palKey] ?? orbPalettes.shaopin;

    const shrunkScale = m.status.shrunk > 0 ? 0.74 : 1.0;
    const r = ts * (m.isBoss ? 0.4 : 0.33) * shrunkScale;
    const reduced = this.engine.save.settings.reducedMotion;
    const flipX = m.facing === 'right' ? -1 : 1; // default art looks up-left like the iconic 膜 GIF!

    // Compute iconic 4-phase 膜 GIF animation cycle (0..1):
    // 0.00..0.50: upright ecstatic cheering, both chunky mitten hands waving up & down in sync!
    // 0.50..0.62: dipping forward into kowtow
    // 0.62..0.86: plump squashed kowtow bow (磕头膜拜!)
    // 0.86..1.00: snappy spring back upright!
    const isAttacking = Boolean(
      m.intent && (m.intent.kind === 'slam' || m.intent.kind === 'beam' || m.intent.kind === 'lunge'),
    );
    const speed = isAttacking ? 1.35 : 0.82;
    const cycle = reduced ? 0.15 : ((this.elapsed * speed + (m.homeX * 0.23 + m.homeY * 0.17)) % 1 + 1) % 1;

    let sx = 1.0;
    let sy = 1.0;
    let bodyTilt = -0.05;
    let handWave = 0; // -1..+1 waving offset
    let kowtow = 0; // 0 = upright cheering (exact GIF frame!), 1 = full squashed kowtow bow

    if (m.defeated) {
      const breath = reduced ? 0 : Math.sin(this.elapsed * 2.1 + m.homeX) * 0.03;
      kowtow = 1.0;
      sx = 1.14 + breath;
      sy = 0.74 - breath * 0.6;
      bodyTilt = 0.22;
    } else if (m.status.stunned > 0) {
      kowtow = 0.25;
      sx = 1.04;
      sy = 0.94;
      bodyTilt = Math.sin(this.elapsed * 12) * 0.08;
    } else if (cycle < 0.52) {
      // Phase 1: Ecstatic cheering wave (EXACT match to the uploaded 膜 GIF!)
      const u = cycle / 0.52;
      handWave = Math.sin(u * Math.PI * 4);
      sx = 1.0 - handWave * 0.03;
      sy = 1.0 + handWave * 0.04;
      bodyTilt = -0.07 - handWave * 0.04;
      kowtow = 0;
    } else if (cycle < 0.64) {
      // Phase 2: Smooth dip into kowtow
      const u = (cycle - 0.52) / 0.12;
      const su = u * u * (3 - 2 * u);
      kowtow = su;
      sx = 1.0 + su * 0.16;
      sy = 1.0 - su * 0.28;
      bodyTilt = -0.07 + su * 0.34;
    } else if (cycle < 0.86) {
      // Phase 3: Full plump squashed kowtow bow!
      const u = (cycle - 0.64) / 0.22;
      const squish = Math.sin(u * Math.PI) * 0.04;
      kowtow = 1.0;
      sx = 1.16 + squish;
      sy = 0.72 - squish;
      bodyTilt = 0.27;
    } else {
      // Phase 4: Spring right back up!
      const u = (cycle - 0.86) / 0.14;
      const su = u * u * (3 - 2 * u);
      kowtow = 1.0 - su;
      sx = 1.16 - su * 0.16;
      sy = 0.72 + su * 0.28;
      bodyTilt = 0.27 - su * 0.34;
    }

    const groundY = (vy + 0.84) * ts;
    const cy = baseY + (1 - sy) * r * 0.72;

    ctx.save();

    // Ground shadow
    ctx.fillStyle = 'rgba(32, 40, 56, 0.22)';
    ctx.beginPath();
    ctx.ellipse(cx, groundY, r * sx * 0.95, r * 0.32, 0, 0, Math.PI * 2);
    ctx.fill();

    // Helper to draw the iconic chunky 2-lobed mitten hand from the 膜 GIF!
    const drawMittenHand = (
      hx: number,
      hy: number,
      rot: number,
      scaleH: number,
      openBase: boolean,
    ) => {
      ctx.save();
      ctx.translate(hx, hy);
      ctx.rotate(rot);
      ctx.scale(scaleH, scaleH);

      const hGrad = ctx.createLinearGradient(0, -r * 0.85, 0, r * 0.25);
      hGrad.addColorStop(0, mp.hi);
      hGrad.addColorStop(0.55, mp.mid);
      hGrad.addColorStop(1, mp.lo);

      ctx.fillStyle = hGrad;
      ctx.strokeStyle = mp.stroke;
      ctx.lineWidth = Math.max(1.8, r * 0.12);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      ctx.beginPath();
      // Left arm edge curving up into cute thumb bump, notch, then big round palm lobe!
      ctx.moveTo(-r * 0.24, r * 0.22);
      ctx.quadraticCurveTo(-r * 0.32, -r * 0.24, -r * 0.2, -r * 0.56);
      // Thumb nub on left-top
      ctx.quadraticCurveTo(-r * 0.1, -r * 0.78, 0.04 * r, -r * 0.62);
      // Big plump rounded mitten palm lobe on right-top
      ctx.bezierCurveTo(r * 0.22, -r * 0.86, r * 0.56, -r * 0.58, r * 0.44, -r * 0.22);
      // Right arm edge curving smoothly down into the orb body
      ctx.quadraticCurveTo(r * 0.3, r * 0.05, r * 0.24, r * 0.28);
      if (!openBase) ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    };

    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(flipX, 1);
    ctx.rotate(bodyTilt);

    // 1. Far-side chunky mitten hand (drawn BEHIND the orb on upper-left, waving in sync!)
    if (kowtow < 0.75) {
      const backRot = -0.58 - handWave * 0.24 - kowtow * 0.55;
      drawMittenHand(-r * 0.56 * sx, -r * 0.36 * sy + kowtow * r * 0.4, backRot, 0.82, false);
    } else {
      // Kowtow pose: far mitten tucked forward on ground
      drawMittenHand(-r * 0.72 * sx, r * 0.32 * sy, -1.25, 0.78, false);
    }

    // 2. Plump Spherical Orb Body with exact sunlit warm 3-stop gradient!
    const bodyGrad = ctx.createRadialGradient(
      -r * 0.25 * sx,
      -r * 0.36 * sy,
      r * 0.1,
      0,
      r * 0.08 * sy,
      r * 1.15,
    );
    bodyGrad.addColorStop(0, mp.hi);
    bodyGrad.addColorStop(0.58, mp.mid);
    bodyGrad.addColorStop(1, mp.lo);

    ctx.fillStyle = bodyGrad;
    ctx.strokeStyle = mp.stroke;
    ctx.lineWidth = Math.max(2.0, r * 0.13);
    ctx.beginPath();
    ctx.ellipse(0, 0, r * sx, r * sy, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 3. Iconic Upward-Tilted Ecstatic Face (positioned upper-left just like the uploaded 膜 GIF!)
    ctx.save();
    const faceOffX = -r * (0.2 + kowtow * 0.22) * sx;
    const faceOffY = -r * (0.34 - kowtow * 0.52) * sy;
    ctx.translate(faceOffX, faceOffY);
    ctx.rotate(0.14 + kowtow * 0.25);

    if (m.status.stunned > 0 && !m.defeated) {
      ctx.fillStyle = mp.stroke;
      ctx.font = `800 ${Math.round(r * 0.7)}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('💫', 0, 0);
    } else {
      // Soft coral-peach cheek blush
      ctx.fillStyle = 'rgba(255, 130, 108, 0.32)';
      ctx.beginPath();
      ctx.ellipse(-r * 0.28, r * 0.08, r * 0.13, r * 0.07, 0, 0, Math.PI * 2);
      ctx.ellipse(r * 0.28, r * 0.08, r * 0.13, r * 0.07, 0, 0, Math.PI * 2);
      ctx.fill();

      // Iconic flat dark-brown ecstatic oval eyes with crisp white glint!
      const eyeY = -r * 0.16;
      const eyeSpread = r * 0.21;
      for (const side of [-1, 1]) {
        ctx.fillStyle = '#5a260a';
        ctx.beginPath();
        ctx.ellipse(side * eyeSpread, eyeY, r * 0.135, r * 0.068, side * 0.06, 0, Math.PI * 2);
        ctx.fill();

        if (!m.defeated) {
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.ellipse(side * eyeSpread - r * 0.015, eyeY - r * 0.005, r * 0.062, r * 0.028, 0, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Iconic wide open happy D-shaped laughing mouth (crimson interior + cute pink tongue!)
      if (m.defeated) {
        // Happy serene bowed smile
        ctx.strokeStyle = '#6e2d0e';
        ctx.lineWidth = Math.max(1.5, r * 0.09);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(0, r * 0.02, r * 0.13, 0.15 * Math.PI, 0.85 * Math.PI);
        ctx.stroke();
      } else {
        const mw = r * 0.24;
        const mh = r * (0.28 - kowtow * 0.06);
        const my = r * 0.01;
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(-mw, my);
        ctx.lineTo(mw, my + r * 0.02);
        ctx.bezierCurveTo(mw * 0.92, my + mh * 1.25, -mw * 0.92, my + mh * 1.25, -mw, my);
        ctx.closePath();
        ctx.fillStyle = '#8f2219';
        ctx.fill();
        ctx.save();
        ctx.clip();
        // Cute pink tongue nestled in lower bowl of mouth!
        ctx.fillStyle = '#f56e7c';
        ctx.beginPath();
        ctx.ellipse(0, my + mh * 0.88, mw * 0.78, mh * 0.56, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        ctx.strokeStyle = '#9c4212';
        ctx.lineWidth = Math.max(1.4, r * 0.09);
        ctx.stroke();
        ctx.restore();
      }
    }
    ctx.restore();

    // 4. Near-side big chunky mitten hand (drawn IN FRONT of the orb body on the right-upper flank!)
    if (kowtow < 0.75) {
      const frontRot = 0.42 + handWave * 0.26 - kowtow * 0.85;
      drawMittenHand(r * 0.48 * sx, -r * 0.22 * sy + kowtow * r * 0.45, frontRot, 0.96, true);
    } else {
      // Kowtow pose: near mitten slapped respectfully forward on the ground!
      drawMittenHand(-r * 0.12 * sx, r * 0.48 * sy, -1.05, 0.84, true);
    }

    ctx.restore(); // end flipped & tilted orb group

    // Defeated green "已服" badge
    if (m.defeated) {
      ctx.fillStyle = '#38a169';
      this.roundRect(ctx, cx - 13, cy - r * 1.05, 26, 14, 7);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.font = '700 9px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('已服', cx, cy - r * 1.05 + 7);
      ctx.restore();
      return;
    }

    // Golden Crown for Bosses!
    if (m.isBoss) {
      const crownY = cy - r * sy - 3;
      ctx.fillStyle = '#ffd046';
      ctx.strokeStyle = pal.ink;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.48, crownY);
      ctx.lineTo(cx - r * 0.34, crownY - r * 0.44);
      ctx.lineTo(cx, crownY - r * 0.16);
      ctx.lineTo(cx + r * 0.34, crownY - r * 0.44);
      ctx.lineTo(cx + r * 0.48, crownY);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // Compact GPA Pill top-right
    ctx.fillStyle = 'rgba(32, 42, 60, 0.86)';
    this.roundRect(ctx, cx + r * 0.18, cy - r * 1.24, 24, 13, 6);
    ctx.fill();
    ctx.fillStyle = m.isBoss ? '#ffd166' : '#ffffff';
    ctx.font = '700 9px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(m.gpa.toFixed(1), cx + r * 0.18 + 12, cy - r * 1.24 + 6.8);

    // Mini HP bar under orb
    const barW = ts * (m.isBoss ? 0.88 : 0.74);
    const barH = 4.5;
    const bx = cx - barW / 2;
    const by = (vy + 0.88) * ts;
    ctx.fillStyle = 'rgba(28, 36, 52, 0.72)';
    this.roundRect(ctx, bx - 1, by - 1, barW + 2, barH + 2, 3);
    ctx.fill();
    const ratio = Math.max(0, Math.min(1, m.hp / m.maxHp));
    ctx.fillStyle = m.isBoss ? '#f59e0b' : '#ef5350';
    this.roundRect(ctx, bx, by, barW * ratio, barH, 2);
    ctx.fill();

    ctx.restore();
  }

  private drawPlayer(
    ctx: CanvasRenderingContext2D,
    vx: number,
    vy: number,
    lift: number,
    pal: Palette,
  ): void {
    const ts = this.tileSize;
    const p = this.engine.player;
    const prof = this.engine.save.profile;
    const cx = (vx + 0.5) * ts;
    const bob = Math.sin(this.elapsed * 4.8) * 1.4;
    const cy = (vy + 0.5 - lift) * ts + bob;

    ctx.save();

    // Active buff auras
    if (p.firewallTurns > 0) {
      ctx.strokeStyle = 'rgba(46, 208, 196, 0.88)';
      ctx.fillStyle = 'rgba(77, 224, 208, 0.16)';
      ctx.lineWidth = 2.4;
      this.drawHexagon(ctx, cx, cy, ts * 0.48);
      ctx.fill();
      ctx.stroke();
    }
    if (p.lorentzTurns > 0) {
      ctx.strokeStyle = 'rgba(37, 150, 204, 0.88)';
      ctx.lineWidth = 2.2;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.arc(cx, cy, ts * 0.46, this.elapsed * 3, this.elapsed * 3 + Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    if (p.hasteTurns > 0) {
      ctx.strokeStyle = 'rgba(235, 148, 52, 0.8)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx, (vy + 0.78) * ts, ts * 0.34, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Shadow
    ctx.fillStyle = 'rgba(28, 38, 56, 0.22)';
    ctx.beginPath();
    ctx.ellipse(cx, (vy + 0.82) * ts, ts * 0.3, ts * 0.12, 0, 0, Math.PI * 2);
    ctx.fill();

    // Mini Bicycle under player when Bike Mode is ON!
    if (p.bikeMode) {
      ctx.strokeStyle = pal.ink;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx - ts * 0.22, cy + ts * 0.24, ts * 0.12, 0, Math.PI * 2);
      ctx.arc(cx + ts * 0.22, cy + ts * 0.24, ts * 0.12, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = '#3f7fd4';
      ctx.beginPath();
      ctx.moveTo(cx - ts * 0.22, cy + ts * 0.24);
      ctx.lineTo(cx, cy + ts * 0.1);
      ctx.lineTo(cx + ts * 0.22, cy + ts * 0.24);
      ctx.stroke();
    }

    // Backpack peeking slightly to the opposite side of facing
    const bpOffX = p.facing === 'left' ? ts * 0.17 : p.facing === 'right' ? -ts * 0.17 : 0;
    ctx.fillStyle = prof.backpackColor;
    ctx.strokeStyle = pal.ink;
    ctx.lineWidth = 1.6;
    this.roundRect(ctx, cx + bpOffX - ts * 0.13, cy - ts * 0.02, ts * 0.26, ts * 0.28, 6);
    ctx.fill();
    ctx.stroke();

    // Chibi Torso / Jacket
    ctx.fillStyle = prof.shirtColor;
    this.roundRect(ctx, cx - ts * 0.2, cy - ts * 0.02, ts * 0.4, ts * 0.3, 8);
    ctx.fill();
    ctx.stroke();

    // Cute Chibi Head
    const headR = ts * 0.24;
    ctx.fillStyle = '#ffe5cc';
    ctx.beginPath();
    ctx.arc(cx, cy - ts * 0.16, headR, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Clean dark hair fringe
    ctx.fillStyle = '#2e384d';
    ctx.beginPath();
    ctx.arc(cx, cy - ts * 0.2, headR * 1.02, Math.PI * 1.05, Math.PI * 1.95);
    ctx.closePath();
    ctx.fill();

    // Directional eyes
    const gazeX = p.facing === 'left' ? -2.5 : p.facing === 'right' ? 2.5 : 0;
    const gazeY = p.facing === 'up' ? -2 : p.facing === 'down' ? 1.5 : 0;
    if (p.facing !== 'up') {
      ctx.fillStyle = pal.ink;
      ctx.beginPath();
      ctx.arc(cx - headR * 0.34 + gazeX, cy - ts * 0.13 + gazeY, 2.2, 0, Math.PI * 2);
      ctx.arc(cx + headR * 0.34 + gazeX, cy - ts * 0.13 + gazeY, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  private drawVfx(ctx: CanvasRenderingContext2D): void {
    const ts = this.tileSize;

    for (const b of this.beams) {
      const t = 1 - b.elapsed / b.duration;
      ctx.save();
      ctx.globalAlpha = Math.max(0, t);
      ctx.strokeStyle = b.color;
      ctx.lineWidth = b.width * (0.6 + t * 0.6);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo((b.from.x + 0.5) * ts, (b.from.y + 0.5) * ts);
      ctx.lineTo((b.to.x + 0.5) * ts, (b.to.y + 0.5) * ts);
      ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = b.width * 0.35;
      ctx.stroke();
      ctx.restore();
    }

    for (const br of this.bursts) {
      const t = br.elapsed / br.duration;
      const cx = (br.tile.x + 0.5) * ts;
      const cy = (br.tile.y + 0.5) * ts;
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - t);
      ctx.strokeStyle = br.color;
      ctx.lineWidth = 3 * (1 - t) + 1;
      ctx.beginPath();
      ctx.arc(cx, cy, ts * (0.2 + t * 0.52), 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    for (const pop of this.popups) {
      const t = pop.elapsed / pop.duration;
      const px = pop.x * ts;
      const py = (pop.y - t * 0.65) * ts;
      ctx.save();
      ctx.globalAlpha = Math.min(1, (1 - t) * 1.6);
      ctx.font = `800 ${pop.big ? 15 : 12}px "Segoe UI", "PingFang SC", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = '#ffffff';
      ctx.strokeText(pop.text, px, py);
      ctx.fillStyle = pop.color;
      ctx.fillText(pop.text, px, py);
      ctx.restore();
    }
  }

  private drawArrow(
    ctx: CanvasRenderingContext2D,
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    color: string,
    dashed: boolean,
  ): void {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.hypot(dx, dy);
    if (len < 4) return;
    const ang = Math.atan2(dy, dx);

    ctx.save();
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = dashed ? 2.4 : 3.2;
    ctx.lineCap = 'round';
    if (dashed) ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2 - Math.cos(ang) * 7, y2 - Math.sin(ang) * 7);
    ctx.stroke();
    ctx.setLineDash([]);

    const head = 8;
    ctx.beginPath();
    ctx.moveTo(x2, y2);
    ctx.lineTo(x2 - Math.cos(ang - 0.48) * head, y2 - Math.sin(ang - 0.48) * head);
    ctx.lineTo(x2 - Math.cos(ang + 0.48) * head, y2 - Math.sin(ang + 0.48) * head);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  private drawHexagon(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number): void {
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (Math.PI / 3) * i - Math.PI / 6;
      const x = cx + Math.cos(a) * r;
      const y = cy + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
  }

  private roundRect(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    r: number,
  ): void {
    const rr = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.arcTo(x + w, y, x + w, y + h, rr);
    ctx.arcTo(x + w, y + h, x, y + h, rr);
    ctx.arcTo(x, y + h, x, y, rr);
    ctx.arcTo(x, y, x + w, y, rr);
    ctx.closePath();
  }
}
