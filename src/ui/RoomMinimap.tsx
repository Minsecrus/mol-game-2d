import React, { useMemo, useState } from 'react';
import {
  MAP_DEFINITIONS,
  MAP_NEIGHBORS,
  MAP_ORDER,
  ROOM_GRID_CELLS,
  ROOM_GRID_COLS,
  ROOM_GRID_ROWS,
} from '@/game/maps';
import type { HudSnapshot, MapId, MapRegion } from '@/game/types';

interface RoomMinimapProps {
  hud: HudSnapshot;
  onOpenAtlas: () => void;
}

const REGION_FILL: Record<MapRegion, string> = {
  west: '#d8f0df',
  mid: '#dbeafe',
  east: '#fce2ee',
};

const REGION_STROKE: Record<MapRegion, string> = {
  west: '#38a169',
  mid: '#3f7fd4',
  east: '#d45d8e',
};

const CELL_W = 21;
const CELL_H = 15;
const GAP = 6;
const PAD = 7;

function cellRect(gx: number, gy: number) {
  return {
    x: PAD + gx * (CELL_W + GAP),
    y: PAD + gy * (CELL_H + GAP),
    cx: PAD + gx * (CELL_W + GAP) + CELL_W / 2,
    cy: PAD + gy * (CELL_H + GAP) + CELL_H / 2,
  };
}

export const RoomMinimap: React.FC<RoomMinimapProps> = ({ hud, onOpenAtlas }) => {
  const [hoveredId, setHoveredId] = useState<MapId | null>(null);

  const visitedSet = useMemo(() => new Set(hud.visitedMaps), [hud.visitedMaps]);

  const discoveredSet = useMemo(() => {
    if (hud.mode === 'freeroam') return new Set<MapId>(MAP_ORDER);
    const set = new Set<MapId>(hud.visitedMaps);
    for (const id of hud.visitedMaps) {
      for (const nb of MAP_NEIGHBORS[id] ?? []) {
        set.add(nb);
      }
    }
    return set;
  }, [hud.mode, hud.visitedMaps]);

  const curDef = MAP_DEFINITIONS[hud.mapId];
  const questTargetId = hud.activeLevel?.targetMapId ?? null;

  const svgW = PAD * 2 + ROOM_GRID_COLS * CELL_W + (ROOM_GRID_COLS - 1) * GAP;
  const svgH = PAD * 2 + ROOM_GRID_ROWS * CELL_H + (ROOM_GRID_ROWS - 1) * GAP;

  // Build orthogonal corridor connectors between adjacent cells (gx, gy)
  const connectors = useMemo(() => {
    const list: Array<{
      key: string;
      x1: number;
      y1: number;
      x2: number;
      y2: number;
      explored: boolean;
      overpass: boolean;
    }> = [];

    for (let gy = 0; gy < ROOM_GRID_ROWS; gy++) {
      for (let gx = 0; gx < ROOM_GRID_COLS; gx++) {
        const stack = ROOM_GRID_CELLS[gy][gx];
        const aIds = [stack.ground, stack.upper].filter((x): x is MapId => x !== null);
        if (aIds.length === 0) continue;

        // Check east neighbor (gx + 1, gy) and south neighbor (gx, gy + 1)
        const dirs: Array<[number, number]> = [
          [1, 0],
          [0, 1],
        ];
        for (const [dx, dy] of dirs) {
          const nx = gx + dx;
          const ny = gy + dy;
          if (nx >= ROOM_GRID_COLS || ny >= ROOM_GRID_ROWS) continue;
          const nStack = ROOM_GRID_CELLS[ny][nx];
          const bIds = [nStack.ground, nStack.upper].filter((x): x is MapId => x !== null);
          if (bIds.length === 0) continue;

          let connected = false;
          let overpass = false;
          let anyVisited = false;
          let bothVisited = false;

          for (const a of aIds) {
            for (const b of bIds) {
              if (MAP_NEIGHBORS[a]?.includes(b)) {
                connected = true;
                if (MAP_DEFINITIONS[a].grid.floor !== MAP_DEFINITIONS[b].grid.floor) {
                  overpass = true;
                }
                if (visitedSet.has(a) || visitedSet.has(b)) anyVisited = true;
                if (visitedSet.has(a) && visitedSet.has(b)) bothVisited = true;
              }
            }
          }

          if (!connected) continue;
          if (hud.mode !== 'freeroam' && !anyVisited) continue;

          const ra = cellRect(gx, gy);
          const rb = cellRect(nx, ny);
          list.push({
            key: `${gx},${gy}-${nx},${ny}`,
            x1: dx === 1 ? ra.x + CELL_W : ra.cx,
            y1: dy === 1 ? ra.y + CELL_H : ra.cy,
            x2: dx === 1 ? rb.x : rb.cx,
            y2: dy === 1 ? rb.y : rb.cy,
            explored: bothVisited || hud.mode === 'freeroam',
            overpass,
          });
        }
      }
    }

    return list;
  }, [hud.mode, visitedSet]);

  const captionText = (() => {
    if (hoveredId) {
      if (hud.mode !== 'freeroam' && !visitedSet.has(hoveredId)) return '?';
      return MAP_DEFINITIONS[hoveredId].shortName;
    }
    if (curDef.grid.floor === 1) {
      return `▲ ${curDef.grid.floorBadge ?? '2F'} · ${hud.visitedMaps.length}/${MAP_ORDER.length}`;
    }
    return `${hud.visitedMaps.length}/${MAP_ORDER.length}`;
  })();

  return (
    <div
      className="room-minimap"
      onClick={onOpenAtlas}
      title="地图 [M]"
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onOpenAtlas();
        }
      }}
    >
      <div className="minimap-head">
        <span className="minimap-title">{captionText}</span>
      </div>

      <svg
        width={svgW}
        height={svgH}
        viewBox={`0 0 ${svgW} ${svgH}`}
        className="minimap-svg"
        onMouseLeave={() => setHoveredId(null)}
      >
        {/* Orthogonal corridor bars */}
        {connectors.map((c) => (
          <line
            key={c.key}
            x1={c.x1}
            y1={c.y1}
            x2={c.x2}
            y2={c.y2}
            stroke={c.overpass ? '#7858cf' : c.explored ? '#4a5a75' : '#9aa8bd'}
            strokeWidth={c.overpass ? 2.4 : 2.8}
            strokeDasharray={c.explored ? undefined : '2 1.8'}
            strokeLinecap="round"
          />
        ))}

        {/* Room grid squares (Soul Knight style) */}
        {ROOM_GRID_CELLS.flat().map((stack) => {
          const { gx, gy, ground, upper } = stack;
          if (!ground && !upper) return null;

          const activeId =
            upper && hud.mapId === upper
              ? upper
              : ground ?? upper!;
          const def = MAP_DEFINITIONS[activeId];

          const groundVisited = ground ? visitedSet.has(ground) : false;
          const upperVisited = upper ? visitedSet.has(upper) : false;
          const groundDiscovered = ground ? discoveredSet.has(ground) : false;
          const upperDiscovered = upper ? discoveredSet.has(upper) : false;

          const isCurrentGround = ground === hud.mapId;
          const isCurrentUpper = upper === hud.mapId;
          const isCurrent = isCurrentGround || isCurrentUpper;

          const isQuestTarget =
            questTargetId !== null && (questTargetId === ground || questTargetId === upper);

          const isVisible = groundDiscovered || upperDiscovered || isQuestTarget;
          if (!isVisible) return null;

          const anyVisited = groundVisited || upperVisited;
          const r = cellRect(gx, gy);

          const bossDef = def.membranes.find((m) => m.isBoss);
          const hasLiveBoss = bossDef ? !hud.defeatedBossIds.includes(bossDef.id) : false;
          const isSafe = def.membranes.length === 0;

          const fill = isCurrentUpper
            ? '#ede7ff'
            : isCurrentGround
              ? '#ffe7a6'
              : anyVisited
                ? REGION_FILL[def.region]
                : isQuestTarget
                  ? 'rgba(255, 236, 179, 0.5)'
                  : 'rgba(130, 146, 172, 0.22)';

          const stroke = isCurrentUpper
            ? '#6c5ce7'
            : isCurrentGround
              ? '#d47f16'
              : anyVisited
                ? REGION_STROKE[def.region]
                : isQuestTarget
                  ? '#e09326'
                  : '#8b99b0';

          return (
            <g
              key={`${gx}-${gy}`}
              onMouseEnter={() => setHoveredId(activeId)}
              style={{ cursor: 'pointer' }}
            >
              {/* Elevated upper-floor offset shadow card when a room stack exists */}
              {upper && (groundVisited || upperDiscovered) && (
                <rect
                  x={r.x + 2.2}
                  y={r.y - 2.2}
                  width={CELL_W}
                  height={CELL_H}
                  rx={3.5}
                  fill={isCurrentUpper ? '#6c5ce7' : upperVisited ? '#a78bfa' : 'rgba(120, 88, 207, 0.35)'}
                  opacity={isCurrentUpper ? 0.35 : 0.45}
                />
              )}

              {/* Main room tile — borderless unless current room */}
              <rect
                x={r.x}
                y={r.y}
                width={CELL_W}
                height={CELL_H}
                rx={4}
                fill={fill}
                stroke={isCurrent ? stroke : 'none'}
                strokeWidth={isCurrent ? 1.8 : 0}
              />

              {/* Micro room icon / indicator */}
              {isQuestTarget && (
                <text
                  x={r.cx}
                  y={r.cy + 0.8}
                  textAnchor="middle"
                  dominantBaseline="middle"
                  fontSize="9.5"
                  fontWeight="800"
                  fill="#c27210"
                >
                  ★
                </text>
              )}

              {!isQuestTarget && isCurrent && (
                <circle
                  cx={r.cx}
                  cy={r.cy}
                  r={3.2}
                  fill={isCurrentUpper ? '#6c5ce7' : '#d47f16'}
                  className="minimap-pulse-dot"
                />
              )}

              {!isQuestTarget && !isCurrent && anyVisited && hasLiveBoss && (
                <circle cx={r.cx} cy={r.cy} r={2.8} fill="#d9434e" />
              )}

              {!isQuestTarget && !isCurrent && anyVisited && !hasLiveBoss && isSafe && (
                <circle cx={r.cx} cy={r.cy} r={2.4} fill="#2e9e66" />
              )}

              {!isQuestTarget && !anyVisited && (
                <text
                  x={r.cx}
                  y={r.cy + 0.6}
                  textAnchor="middle"
                  dominantBaseline="middle"
                  fontSize="8.5"
                  fontWeight="800"
                  fill="#6e7f99"
                >
                  ?
                </text>
              )}

              {/* Tiny upper-floor triangle badge on stacked cells */}
              {upper && (groundVisited || upperDiscovered) && (
                <path
                  d={`M ${r.x + CELL_W - 4.5} ${r.y + 1.5} L ${r.x + CELL_W - 1.5} ${r.y + 5.2} L ${r.x + CELL_W - 7.5} ${r.y + 5.2} Z`}
                  fill={isCurrentUpper ? '#6c5ce7' : upperVisited ? '#5b3fd4' : '#7b6aa8'}
                />
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
};
