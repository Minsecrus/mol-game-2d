import React from 'react';
import { MAP_DEFINITIONS, MAP_ORDER } from '@/game/maps';
import type { HudSnapshot, MapId } from '@/game/types';

interface AtlasModalProps {
  hud: HudSnapshot;
  onTravel: (mapId: MapId) => void;
  onClose: () => void;
}

const EDGES: Array<[MapId, MapId]> = [
  ['dorm_courtyard', 'emerald_lake'],
  ['emerald_lake', 'math_plaza'],
  ['emerald_lake', 'alchemy_maze'],
  ['math_plaza', 'alchemy_maze'],
  ['math_plaza', 'sakura_tower'],
  ['alchemy_maze', 'sakura_tower'],
  ['sakura_tower', 'grand_hall'],
];

export const AtlasModal: React.FC<AtlasModalProps> = ({ hud, onTravel, onClose }) => {
  const visitedSet = new Set(hud.visitedMaps);

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="card modal-panel" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <h2>🗺️ 膜方岛 · 六大虚构园区拓扑图</h2>
            <div style={{ fontSize: 12, color: '#5b677e', marginTop: 3 }}>
              点击已探索园区（或自由模式下任意园区）可直接校车快传！
            </div>
          </div>
          <button type="button" className="btn btn-sm" onClick={onClose}>
            关闭 [Esc]
          </button>
        </div>

        <div className="atlas-canvas-box">
          <svg
            style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', zIndex: 1, pointerEvents: 'none' }}
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
          >
            {EDGES.map(([a, b]) => {
              const pa = MAP_DEFINITIONS[a].atlasPos;
              const pb = MAP_DEFINITIONS[b].atlasPos;
              return (
                <line
                  key={`${a}-${b}`}
                  x1={pa.x}
                  y1={pa.y}
                  x2={pb.x}
                  y2={pb.y}
                  stroke="#6d809e"
                  strokeWidth="1.2"
                  strokeDasharray="2.2 1.6"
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

            return (
              <button
                key={id}
                type="button"
                className={`atlas-node ${isCurrent ? 'current' : ''} ${!canTravel ? 'locked' : ''}`}
                style={{ left: `${def.atlasPos.x}%`, top: `${def.atlasPos.y}%` }}
                disabled={!canTravel || isCurrent}
                onClick={() => {
                  onTravel(id);
                  onClose();
                }}
              >
                <div style={{ fontWeight: 800, fontSize: 12.5, display: 'flex', justifyContent: 'space-between' }}>
                  <span>{def.name}</span>
                  {isCurrent && <span style={{ color: '#c27210' }}>●</span>}
                </div>
                <div style={{ fontSize: 10.5, color: '#5b677e', marginTop: 2 }}>
                  {def.width}×{def.height} 方格
                  {isQuestTarget ? ' · ★ 签到目标' : ''}
                </div>
                {bossDef && (
                  <div
                    style={{
                      fontSize: 10.5,
                      fontWeight: 700,
                      marginTop: 3,
                      color: bossDefeated ? '#2e8b57' : '#c73848',
                    }}
                  >
                    {bossDefeated ? `✓ ${bossDef.name.split(' ')[0]} 已膜服` : `👑 ${bossDef.name}`}
                  </div>
                )}
              </button>
            );
          })}
        </div>

        <div style={{ marginTop: 12, fontSize: 12, color: '#5b677e', display: 'flex', justifyContent: 'space-between' }}>
          <span>当前位置：{hud.mapName}</span>
          <span>
            已膜服巨佬：{hud.defeatedBossIds.length} / 5 · 已完成课程：{hud.completedLevels.length} / 5
          </span>
        </div>
      </div>
    </div>
  );
};
