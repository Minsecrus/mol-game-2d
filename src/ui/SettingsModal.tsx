import React from 'react';
import type { HudSnapshot, PlayerSettings } from '@/game/types';

interface SettingsModalProps {
  hud: HudSnapshot;
  onUpdateSettings: (partial: Partial<PlayerSettings>) => void;
  onRetry: () => void;
  onEnterFreeRoam: () => void;
  onReturnTitle: () => void;
  onResetSave: () => void;
  onClose: () => void;
}

const KEY_HINTS = [
  ['WASD', '移动/推'],
  ['1–8', '技能'],
  ['Q', '单车'],
  ['R', '冰/火'],
  ['E', '互动'],
  ['Space', '回蓝'],
  ['M', '地图'],
  ['Tab', '成绩'],
] as const;

export const SettingsModal: React.FC<SettingsModalProps> = ({
  hud,
  onUpdateSettings,
  onRetry,
  onEnterFreeRoam,
  onReturnTitle,
  onResetSave,
  onClose,
}) => {
  const s = hud.settings;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="card modal-panel" style={{ maxWidth: 440 }} onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>⚙️ 设置</h2>
          <button type="button" className="btn btn-sm" onClick={onClose}>
            ✕
          </button>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 11 }}>
          <label style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontWeight: 700, fontSize: 13 }}>
            <span>🔊 音效</span>
            <button
              type="button"
              className={`btn btn-sm ${!s.muted ? 'btn-primary' : ''}`}
              onClick={() => onUpdateSettings({ muted: !s.muted })}
            >
              {s.muted ? '关' : '开'}
            </button>
          </label>

          <label style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontWeight: 700, fontSize: 13 }}>
            <span>音量 {Math.round(s.volume * 100)}%</span>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={s.volume}
              onChange={(e) => onUpdateSettings({ volume: Number(e.target.value) })}
              style={{ width: 160 }}
            />
          </label>

          <label style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontWeight: 700, fontSize: 13 }}>
            <span>📐 坐标</span>
            <input
              type="checkbox"
              checked={s.showGridCoords}
              onChange={(e) => onUpdateSettings({ showGridCoords: e.target.checked })}
            />
          </label>

          <label style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontWeight: 700, fontSize: 13 }}>
            <span>🌿 减弱动效</span>
            <input
              type="checkbox"
              checked={s.reducedMotion}
              onChange={(e) => onUpdateSettings({ reducedMotion: e.target.checked })}
            />
          </label>

          <div className="key-grid">
            {KEY_HINTS.map(([k, label]) => (
              <div key={k} className="key-grid-item">
                <span className="keycap">{k}</span>
                <span>{label}</span>
              </div>
            ))}
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 7, marginTop: 4 }}>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => {
                onRetry();
                onClose();
              }}
            >
              🔄 重开
            </button>
            {hud.mode === 'campaign' && (
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => {
                  onEnterFreeRoam();
                  onClose();
                }}
              >
                🧭 漫游
              </button>
            )}
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => {
                onReturnTitle();
                onClose();
              }}
            >
              🏠 主页
            </button>
            <button
              type="button"
              className="btn btn-danger btn-sm"
              onClick={() => {
                onResetSave();
                onClose();
              }}
            >
              🗑️ 清档
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
