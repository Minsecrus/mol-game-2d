import React, { useState } from 'react';
import { ALL_BOSS_CATALOG, MAP_DEFINITIONS, MAP_EDGES, MAP_ORDER } from '@/game/maps';
import type { HudSnapshot, MapId } from '@/game/types';

interface AtlasModalProps {
  hud: HudSnapshot;
  onTravel: (mapId: MapId) => void;
  onClose: () => void;
}

const REGION_ACCENT: Record<'west' | 'mid' | 'east', string> = {
  west: '#38a169',
  mid: '#3f7fd4',
  east: '#d45d8e',
};

export const AtlasModal: React.FC<AtlasModalProps> = ({ hud, onTravel, onClose }) => {
  const visitedSet = new Set(hud.visitedMaps);
  const [hoverId, setHoverId] = useState<MapId | null>(null);
  const inspected = MAP_DEFINITIONS[hoverId ?? hud.mapId];

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="card modal-panel" style={{ maxWidth: 880 }} onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <h2>🗺️ 膜方岛 · 19 区虚构科大拓扑图</h2>
            <div style={{ fontSize: 11.5, color: '#5b677e', marginTop: 2 }}>
              点击已探索园区（自由漫游模式可直达全部 19 区）即可校车快传
            </div>
          </div>
          <button type="button" className="btn btn-sm" onClick={onClose}>
            关闭 [M]
          </button>
        </div>

        <div className="atlas-canvas-box" style={{ height: 430 }}>
          <svg
            style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', zIndex: 1, pointerEvents: 'none' }}
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
          >
            {MAP_EDGES.map(([a, b]) => {
              const pa = MAP_DEFINITIONS[a].atlasPos;
              const pb = MAP_DEFINITIONS[b].atlasPos;
              return (
                <line
                  key={`${a}-${b}`}
                  x1={pa.x}
                  y1={pa.y}
                  x2={pb.x}
                  y2={pb.y}
                  stroke="#7488a6"
                  strokeWidth="0.7"
                  strokeDasharray="1.8 1.2"
                />
              );
            })}
          </svg>

          {MAP_ORDER.map((id) => {
            const def = MAP_DEFINITIONS[id];
            const isCurrent = hud.mapId === id;
            const isQuestTarget = hud.activeLevel?.targetMapId === id;
            const canTravel = hud.mode === 'freeroam' || visitedSet.has(id);
            const bossDef = def.membranes.find((m) => m.isBoss);
            const bossDefeated = bossDef ? hud.defeatedBossIds.includes(bossDef.id) : false;
            const isSafe = def.membranes.length === 0;

            return (
              <button
                key={id}
                type="button"
                className={`atlas-node ${isCurrent ? 'current' : ''} ${!canTravel ? 'locked' : ''}`}
                style={{
                  left: `${def.atlasPos.x}%`,
                  top: `${def.atlasPos.y}%`,
                  borderLeftWidth: 4,
                  borderLeftColor: canTravel ? REGION_ACCENT[def.region] : '#8892a6',
                }}
                disabled={!canTravel || isCurrent}
                onMouseEnter={() => setHoverId(id)}
                onMouseLeave={() => setHoverId(null)}
                onClick={() => {
                  onTravel(id);
                  onClose();
                }}
              >
                <div style={{ fontWeight: 800, fontSize: 11, display: 'flex', justifyContent: 'space-between', gap: 2 }}>
                  <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {def.shortName}
                  </span>
                  {isCurrent && <span style={{ color: '#c27210' }}>●</span>}
                </div>
                <div style={{ fontSize: 9.5, color: '#5b677e', marginTop: 2, display: 'flex', gap: 4, alignItems: 'center' }}>
                  {isQuestTarget && <span style={{ color: '#c27210', fontWeight: 800 }}>★目标</span>}
                  {bossDef && (
                    <span style={{ color: bossDefeated ? '#2e8b57' : '#c73848', fontWeight: 800 }}>
                      {bossDefeated ? '✅巨佬' : `👑${bossDef.gpa.toFixed(1)}`}
                    </span>
                  )}
                  {isSafe && <span style={{ color: '#2e8b57', fontWeight: 700 }}>☕安全屋</span>}
                  {!bossDef && !isSafe && !isQuestTarget && <span>{def.width}×{def.height}</span>}
                </div>
              </button>
            );
          })}
        </div>

        <div
          style={{
            marginTop: 10,
            padding: '7px 10px',
            borderRadius: 9,
            background: '#f4eee0',
            fontSize: 12,
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 10,
          }}
        >
          <span>
            <strong>{inspected.name}</strong>：{inspected.subtitle}
          </span>
          <span style={{ whiteSpace: 'nowrap', color: '#5b677e', fontWeight: 700 }}>
            探索 {hud.visitedMaps.length}/{MAP_ORDER.length} · 巨佬 {hud.defeatedBossIds.length}/{ALL_BOSS_CATALOG.length}
          </span>
        </div>
      </div>
    </div>
  );
};
