import React, { useState } from 'react';
import { BACKPACK_PRESETS, DEPT_LIST, DEPTS, SHIRT_PRESETS } from '@/game/data';
import { createDefaultProfile } from '@/game/save';
import type { GameMode, PlayerProfile, SaveGameData } from '@/game/types';

interface TitleScreenProps {
  existingSave: SaveGameData | null;
  onStartNew: (profile: PlayerProfile, mode: GameMode) => void;
  onContinue: (save: SaveGameData) => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({ existingSave, onStartNew, onContinue }) => {
  const [profile, setProfile] = useState<PlayerProfile>(() =>
    existingSave ? { ...existingSave.profile } : createDefaultProfile(),
  );

  const selectedDept = DEPTS[profile.deptId];

  return (
    <div className="title-backdrop">
      <div className="card title-card">
        <div className="title-hero">
          <div>
            <span className="title-badge">MOL-GRID · 2D 回合制方格战术 Roguelike</span>
            <h1 style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <img
                src="./membrane-icon.png"
                alt="膜"
                style={{ width: 40, height: 40, objectFit: 'contain', filter: 'drop-shadow(0 2px 2px rgba(43,53,72,0.2))' }}
              />
              <span>膜 · 赶课 2D</span>
            </h1>
            <p>6 张纯虚构互联方格校园地图 × 8 本重制战术教材 × 预告意图与推拉地形连锁</p>
          </div>

          {/* Live Chibi Avatar SVG Preview */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 12,
              padding: '10px 14px',
              borderRadius: 14,
              background: selectedDept.softBg,
              border: '2px solid #2b3548',
            }}
          >
            <svg width="56" height="56" viewBox="0 0 64 64">
              <ellipse cx="32" cy="54" rx="18" ry="6" fill="rgba(43,53,72,0.16)" />
              <rect x="13" y="29" width="14" height="19" rx="5" fill={profile.backpackColor} stroke="#2b3548" strokeWidth="2.5" />
              <rect x="20" y="30" width="24" height="20" rx="7" fill={profile.shirtColor} stroke="#2b3548" strokeWidth="2.5" />
              <circle cx="32" cy="21" r="13" fill="#ffe5cc" stroke="#2b3548" strokeWidth="2.5" />
              <path d="M 19 20 A 13 13 0 0 1 45 20 Z" fill="#2e384d" />
              <circle cx="28" cy="22" r="2.2" fill="#2b3548" />
              <circle cx="37" cy="22" r="2.2" fill="#2b3548" />
            </svg>
            <div>
              <div style={{ fontWeight: 800, fontSize: 15 }}>{profile.playerName || '方格萌新'}</div>
              <div style={{ fontSize: 12, fontWeight: 700, color: selectedDept.color }}>
                {selectedDept.icon} {selectedDept.full}
              </div>
              <div style={{ fontSize: 11, color: '#5b677e', marginTop: 2 }}>{selectedDept.motto}</div>
            </div>
          </div>
        </div>

        <div className="rule-pills">
          <span className="rule-pill">♟️ 同步回合：你走 1 格 / 出招，膜按红格预告行动</span>
          <span className="rule-pill">💥 推拉连招：撞墙晕眩 · 互撞双伤 · 落水秒服 · 互膜反噬</span>
          <span className="rule-pill">❄️⚡ 地形反应：造冰滑行 · 融冰成水 · 全湖感电 · 推箱造桥</span>
          <span className="rule-pill">🎓 离散 GPA：2.7 减耗增程 · 3.7 全学科觉醒形态</span>
        </div>

        <div className="creator-grid">
          <div>
            <label className="field-label">角色昵称</label>
            <input
              className="text-input"
              maxLength={12}
              value={profile.playerName}
              onChange={(e) => setProfile({ ...profile, playerName: e.target.value })}
              placeholder="输入你的学园代号"
            />

            <label className="field-label" style={{ marginTop: 12 }}>
              选择虚构院系（影响主修教材 GPA 成长速率）
            </label>
            <div className="dept-grid">
              {DEPT_LIST.map((d) => (
                <button
                  key={d.id}
                  type="button"
                  className={`dept-chip ${profile.deptId === d.id ? 'active' : ''}`}
                  style={{
                    background: profile.deptId === d.id ? d.softBg : '#fff',
                    color: profile.deptId === d.id ? d.color : '#2b3548',
                  }}
                  onClick={() => setProfile({ ...profile, deptId: d.id })}
                >
                  <div>
                    {d.icon} {d.name}
                  </div>
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="field-label">上衣配色</label>
            <div className="swatch-row">
              {SHIRT_PRESETS.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  title={s.label}
                  className={`swatch ${profile.shirtColor === s.hex ? 'active' : ''}`}
                  style={{ background: s.hex }}
                  onClick={() => setProfile({ ...profile, shirtColor: s.hex })}
                />
              ))}
            </div>

            <label className="field-label" style={{ marginTop: 14 }}>
              书包配色
            </label>
            <div className="swatch-row">
              {BACKPACK_PRESETS.map((b) => (
                <button
                  key={b.id}
                  type="button"
                  title={b.label}
                  className={`swatch ${profile.backpackColor === b.hex ? 'active' : ''}`}
                  style={{ background: b.hex }}
                  onClick={() => setProfile({ ...profile, backpackColor: b.hex })}
                />
              ))}
            </div>

            <div
              style={{
                marginTop: 14,
                padding: '8px 10px',
                borderRadius: 10,
                background: '#f4eee0',
                fontSize: 11.5,
                lineHeight: 1.5,
                color: '#4f5a70',
              }}
            >
              <strong>操作速览：</strong>WASD/点击相邻格移动 · 1-8 切换教材 · 点击高亮格施放 · R 切冰火 · Q 骑单车（石道2格） · E 互动/签到 · Space 休整
            </div>
          </div>
        </div>

        <div className="title-cta-row">
          <button
            type="button"
            className="btn btn-primary"
            onClick={() =>
              onStartNew(
                { ...profile, playerName: profile.playerName.trim() || '方格萌新' },
                'campaign',
              )
            }
          >
            🎒 开始 5 节方格赶课
          </button>

          {existingSave && (
            <button type="button" className="btn btn-gold" onClick={() => onContinue(existingSave)}>
              ▶ 继续上次存档（{existingSave.profile.playerName} · 第 {existingSave.levelIndex + 1} 节）
            </button>
          )}

          <button
            type="button"
            className="btn"
            onClick={() =>
              onStartNew(
                { ...profile, playerName: profile.playerName.trim() || '方格萌新' },
                'freeroam',
              )
            }
          >
            🧭 自由方格漫游（全 3.7 觉醒）
          </button>
        </div>
      </div>
    </div>
  );
};
