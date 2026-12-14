import React, { useMemo } from 'react';
import {
  ALL_BOSS_CATALOG,
  MAP_DEFINITIONS,
  MAP_NEIGHBORS,
  MAP_ORDER,
  ROOM_GRID_CELLS,
  ROOM_GRID_COLS,
  ROOM_GRID_ROWS,
} from '@/game/maps';
import type { HudSnapshot, MapId, MapRegion } from '@/game/types';

interface AtlasModalProps {
  hud: HudSnapshot;
  onTravel: (mapId: MapId) => void;
  onClose: () => void;
}

const REGION_ACCENT: Record<MapRegion, string> = {
  west: '#38a169',
  mid: '#3f7fd4',
  east: '#d45d8e',
};

const REGION_CARD_BG: Record<MapRegion, string> = {
  west: '#e3f5ea',
  mid: '#e4effd',
  east: '#fbe6f0',
};

export const AtlasModal: React.FC<AtlasModalProps> = ({ hud, onTravel, onClose }) => {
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

  const corridors = useMemo(() => {
    const out: Array<{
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

        for (const [dx, dy] of [
          [1, 0],
          [0, 1],
        ] as const) {
          const nx = gx + dx;
          const ny = gy + dy;
          if (nx >= ROOM_GRID_COLS || ny >= ROOM_GRID_ROWS) continue;
          const nStack = ROOM_GRID_CELLS[ny][nx];
          const bIds = [nStack.ground, nStack.upper].filter((x): x is MapId => x !== null);
          if (bIds.length === 0) continue;

          let connected = false;
          let overpass = false;
          let explored = false;
          let visible = hud.mode === 'freeroam';

          for (const a of aIds) {
            for (const b of bIds) {
              if (MAP_NEIGHBORS[a]?.includes(b)) {
                connected = true;
                if (MAP_DEFINITIONS[a].grid.floor !== MAP_DEFINITIONS[b].grid.floor) {
                  overpass = true;
                }
                if (visitedSet.has(a) || visitedSet.has(b)) visible = true;
                if (visitedSet.has(a) && visitedSet.has(b)) explored = true;
              }
            }
          }

          if (!connected || !visible) continue;
          out.push({
            key: `${gx},${gy}-${nx},${ny}`,
            x1: (gx + 0.5) * 100,
            y1: (gy + 0.5) * 100,
            x2: (nx + 0.5) * 100,
            y2: (ny + 0.5) * 100,
            explored: explored || hud.mode === 'freeroam',
            overpass,
          });
        }
      }
    }
    return out;
  }, [hud.mode, visitedSet]);

  const renderStatusBadge = (id: MapId) => {
    const def = MAP_DEFINITIONS[id];
    const isQuestTarget = hud.activeLevel?.targetMapId === id;
    const bossDef = def.membranes.find((m) => m.isBoss);
    const bossDefeated = bossDef ? hud.defeatedBossIds.includes(bossDef.id) : false;
    const isSafe = def.membranes.length === 0;

    if (!isQuestTarget && !bossDef && !isSafe) return null;

    return (
      <div className="atlas-room-meta">
        {isQuestTarget && <span style={{ color: '#c27210', fontWeight: 800 }}>★</span>}
        {bossDef && (
          <span style={{ color: bossDefeated ? '#2e8b57' : '#c73848', fontWeight: 800 }}>
            {bossDefeated ? '✅' : `👑${bossDef.gpa.toFixed(1)}`}
          </span>
        )}
        {isSafe && <span>{id === 'sakura_cat_garden' ? '🐱' : '☕'}</span>}
      </div>
    );
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="card modal-panel" style={{ maxWidth: 860 }} onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <h2>🗺️ 校园地图</h2>
            <span className="atlas-coord-tag">
              {hud.visitedMaps.length}/{MAP_ORDER.length} · 👑 {hud.defeatedBossIds.length}/{ALL_BOSS_CATALOG.length}
            </span>
          </div>
          <button type="button" className="btn btn-sm" onClick={onClose}>
            ✕
          </button>
        </div>

        <div className="atlas-region-bands">
          <div style={{ color: REGION_ACCENT.west }}>西区</div>
          <div style={{ color: REGION_ACCENT.mid }}>中区</div>
          <div style={{ color: REGION_ACCENT.east }}>东区</div>
        </div>

        <div className="atlas-grid-board">
          <svg
            className="atlas-corridor-svg"
            viewBox={`0 0 ${ROOM_GRID_COLS * 100} ${ROOM_GRID_ROWS * 100}`}
            preserveAspectRatio="none"
          >
            {corridors.map((c) => (
              <line
                key={c.key}
                x1={c.x1}
                y1={c.y1}
                x2={c.x2}
                y2={c.y2}
                stroke={c.overpass ? '#7858cf' : c.explored ? '#4f6482' : '#94a3b8'}
                strokeWidth={c.overpass ? 5 : 6}
                strokeDasharray={c.explored && !c.overpass ? undefined : '8 6'}
                strokeLinecap="round"
              />
            ))}
          </svg>

          <div className="atlas-grid-cells">
            {ROOM_GRID_CELLS.flat().map((stack) => {
              const { gx, gy, ground, upper } = stack;
              if (!ground && !upper) {
                return <div key={`${gx}-${gy}`} className="atlas-empty-slot" />;
              }

              const gId = ground!;
              const gDef = MAP_DEFINITIONS[gId];
              const gVisited = visitedSet.has(gId);
              const gDiscovered = discoveredSet.has(gId);
              const gCurrent = hud.mapId === gId;
              const gCanTravel = hud.mode === 'freeroam' || gVisited;
              const gIsQuest = hud.activeLevel?.targetMapId === gId;

              const uDef = upper ? MAP_DEFINITIONS[upper] : null;
              const uVisited = upper ? visitedSet.has(upper) : false;
              const uDiscovered = upper ? discoveredSet.has(upper) : false;
              const uCurrent = upper === hud.mapId;
              const uCanTravel = Boolean(upper && (hud.mode === 'freeroam' || uVisited));

              return (
                <div key={`${gx}-${gy}`} className="atlas-cell-slot">
                  {upper && uDef && (uDiscovered || gVisited || hud.mode === 'freeroam') && (
                    <button
                      type="button"
                      className={`atlas-upper-chip ${uCurrent ? 'current' : ''} ${!uCanTravel ? 'locked' : ''}`}
                      disabled={!uCanTravel || uCurrent}
                      onClick={() => {
                        onTravel(upper);
                        onClose();
                      }}
                    >
                      <span>▲ {uCanTravel ? uDef.shortName : uDef.grid.floorBadge ?? '2F'}</span>
                    </button>
                  )}

                  <button
                    type="button"
                    className={`atlas-room-card ${gCurrent ? 'current' : ''} ${!gCanTravel ? 'locked' : ''} ${
                      !gDiscovered && !gCanTravel ? 'fogged' : ''
                    }`}
                    style={
                      gCanTravel && !gCurrent
                        ? { background: REGION_CARD_BG[gDef.region] }
                        : undefined
                    }
                    disabled={!gCanTravel || gCurrent}
                    onClick={() => {
                      onTravel(gId);
                      onClose();
                    }}
                  >
                    <div className="atlas-room-title">
                      <span>{gCanTravel ? gDef.shortName : gIsQuest ? '★' : '?'}</span>
                      {gCurrent && <span style={{ color: '#c27210' }}>●</span>}
                    </div>
                    {gCanTravel && renderStatusBadge(gId)}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
