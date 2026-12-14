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
      <div className="card modal-panel" style={{ maxWidth: 520 }} onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>⚙️ 暂停与设置</h2>
          <button type="button" className="btn btn-sm" onClick={onClose}>
            继续游玩 [Esc]
          </button>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <label style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontWeight: 700 }}>
            <span>🔊 游戏音效开关</span>
            <button
              type="button"
              className={`btn btn-sm ${!s.muted ? 'btn-primary' : ''}`}
              onClick={() => onUpdateSettings({ muted: !s.muted })}
            >
              {s.muted ? '已静音' : '已开启'}
            </button>
          </label>

          <label style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontWeight: 700 }}>
            <span>音量 ({Math.round(s.volume * 100)}%)</span>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={s.volume}
              onChange={(e) => onUpdateSettings({ volume: Number(e.target.value) })}
              style={{ width: 180 }}
            />
          </label>

          <label style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontWeight: 700 }}>
            <span>📐 显示方格坐标 (x, y)</span>
            <input
              type="checkbox"
              checked={s.showGridCoords}
              onChange={(e) => onUpdateSettings({ showGridCoords: e.target.checked })}
            />
          </label>

          <label style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontWeight: 700 }}>
            <span>🌿 减弱震动与花瓣动效</span>
            <input
              type="checkbox"
              checked={s.reducedMotion}
              onChange={(e) => onUpdateSettings({ reducedMotion: e.target.checked })}
            />
          </label>

          <div
            style={{
              padding: '10px 12px',
              borderRadius: 10,
              background: '#f4eee0',
              fontSize: 12,
              lineHeight: 1.65,
            }}
          >
            <strong>键位指南：</strong>
            <br />
            <code>WASD / 方向键</code> 移动（直接撞膜轻推 / 推箱）· <code>点击相邻格</code> 亦可移动
            <br />
            <code>1–8</code> 选择/释放 8 本教材 · <code>点击高亮格</code> 释放 · <code>右键 / Esc</code> 取消
            <br />
            <code>R</code> 切换无机化学冰/火 · <code>Q</code> 开关单车 · <code>E</code> 互动/签到 · <code>Space</code> 休整回蓝
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 6 }}>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                onRetry();
                onClose();
              }}
            >
              🔄 重试当前课程 / 重置区域
            </button>
            {hud.mode === 'campaign' && (
              <button
                type="button"
                className="btn"
                onClick={() => {
                  onEnterFreeRoam();
                  onClose();
                }}
              >
                🧭 切到自由漫游
              </button>
            )}
            <button
              type="button"
              className="btn"
              onClick={() => {
                onReturnTitle();
                onClose();
              }}
            >
              🏠 返回主界面
            </button>
            <button
              type="button"
              className="btn btn-danger"
              onClick={() => {
                onResetSave();
                onClose();
              }}
            >
              🗑️ 清空本地存档
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
