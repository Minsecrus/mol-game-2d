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
  const [showCustom, setShowCustom] = useState(false);

  const selectedDept = DEPTS[profile.deptId];

  return (
    <div className="title-backdrop">
      <div className="card title-card">
        <h1 className="title-heading">
          <img
            src="./membrane-icon.png"
            alt="膜"
            style={{ width: 42, height: 42, objectFit: 'contain' }}
          />
          <span>膜 · 赶课 2D</span>
        </h1>
        <p className="title-sub">回合制方格校园战术 Roguelike</p>

        <div className="title-cta-stack">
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
            🎒 开始赶课
          </button>

          {existingSave && (
            <button type="button" className="btn btn-gold" onClick={() => onContinue(existingSave)}>
              ▶ 继续存档（{existingSave.profile.playerName} · 第 {existingSave.levelIndex + 1} 节）
            </button>
          )}

          <div className="title-secondary-row">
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
              🧭 自由漫游
            </button>
            <button
              type="button"
              className="btn"
              onClick={() => setShowCustom((v) => !v)}
            >
              🎨 {showCustom ? '收起定制' : `${selectedDept.icon} ${selectedDept.name} · 角色定制`}
            </button>
          </div>
        </div>

        {showCustom && (
          <div className="custom-drawer">
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 10 }}>
              <svg width="46" height="46" viewBox="0 0 64 64" style={{ flexShrink: 0 }}>
                <ellipse cx="32" cy="54" rx="18" ry="6" fill="rgba(43,53,72,0.16)" />
                <rect x="13" y="29" width="14" height="19" rx="5" fill={profile.backpackColor} stroke="#2b3548" strokeWidth="2.5" />
                <rect x="20" y="30" width="24" height="20" rx="7" fill={profile.shirtColor} stroke="#2b3548" strokeWidth="2.5" />
                <circle cx="32" cy="21" r="13" fill="#ffe5cc" stroke="#2b3548" strokeWidth="2.5" />
                <path d="M 19 20 A 13 13 0 0 1 45 20 Z" fill="#2e384d" />
                <circle cx="28" cy="22" r="2.2" fill="#2b3548" />
                <circle cx="37" cy="22" r="2.2" fill="#2b3548" />
              </svg>
              <div style={{ flex: 1 }}>
                <input
                  className="text-input"
                  maxLength={12}
                  value={profile.playerName}
                  onChange={(e) => setProfile({ ...profile, playerName: e.target.value })}
                  placeholder="输入昵称"
                />
                <div style={{ fontSize: 11, color: selectedDept.color, fontWeight: 700, marginTop: 3 }}>
                  {selectedDept.full} · {selectedDept.motto}
                </div>
              </div>
            </div>

            <label className="field-label">院系</label>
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
                  {d.icon} {d.name}
                </button>
              ))}
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, marginTop: 10 }}>
              <div>
                <label className="field-label">上衣</label>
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
              </div>
              <div>
                <label className="field-label">书包</label>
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
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
