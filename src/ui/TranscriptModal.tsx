import React from 'react';
import { SUBJECTS, calcSkillCost, calcSkillRange } from '@/game/data';
import { ALL_BOSS_CATALOG } from '@/game/maps';
import type { HudSnapshot } from '@/game/types';

interface TranscriptModalProps {
  hud: HudSnapshot;
  onClose: () => void;
}

export const TranscriptModal: React.FC<TranscriptModalProps> = ({ hud, onClose }) => {
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="card modal-panel" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <h2>🎓 成绩单</h2>
            <span className="gpa-inline">GPA {hud.weightedGpa.toFixed(2)}</span>
          </div>
          <button type="button" className="btn btn-sm" onClick={onClose}>
            ✕
          </button>
        </div>

        <div className="subject-grid">
          {SUBJECTS.map((sub) => {
            const g = hud.subjectGpas[sub.id] ?? 1.3;
            const prog = hud.subjectProgress[sub.id] ?? 0;
            const awake = g >= 3.7;
            const cost = calcSkillCost(sub.id, g);
            const range = calcSkillRange(sub.id, g);
            return (
              <div key={sub.id} className="subject-row">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div style={{ fontWeight: 800, fontSize: 13, color: sub.color }}>
                    [{sub.hotkey}] {sub.icon} {sub.name}
                  </div>
                  <div style={{ fontWeight: 800, fontSize: 13, color: awake ? '#c27210' : '#2b3548' }}>
                    {g.toFixed(1)}
                    {awake ? '★' : ''}
                  </div>
                </div>
                <div style={{ fontSize: 11, color: '#5b677e', marginTop: 3 }}>
                  {cost}⚡ · {range > 0 ? `${range}格` : '自身'} · {awake ? sub.upgrade37Tip : sub.shortTip}
                </div>
                <div className="bar-track" style={{ marginTop: 6, height: 6 }}>
                  <div className="bar-fill" style={{ width: `${prog}%`, background: sub.color }} />
                </div>
              </div>
            );
          })}
        </div>

        <h3 style={{ margin: '14px 0 8px', fontSize: 13.5 }}>
          👑 巨佬 {hud.defeatedBossIds.length}/{ALL_BOSS_CATALOG.length}
        </h3>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
          {ALL_BOSS_CATALOG.map((b) => {
            const ok = hud.defeatedBossIds.includes(b.id);
            return (
              <div
                key={b.id}
                style={{
                  padding: '5px 10px',
                  borderRadius: 8,
                  background: ok ? '#e1f5ea' : '#f3ede0',
                  color: ok ? '#1f6f4a' : '#5b677e',
                  fontSize: 11.5,
                  fontWeight: 700,
                }}
              >
                {ok ? '✅' : '⬜'} {b.name}
              </div>
            );
          })}
        </div>

        <div className="stats-grid">
          <div className="stat-box">
            <strong>{hud.stats.defeatedMembranes}</strong>
            <span>膜服</span>
          </div>
          <div className="stat-box">
            <strong>{hud.stats.wallSlams}</strong>
            <span>撞墙</span>
          </div>
          <div className="stat-box">
            <strong>{hud.stats.drowns}</strong>
            <span>落水</span>
          </div>
          <div className="stat-box">
            <strong>{hud.stats.friendlyFireHits}</strong>
            <span>互膜</span>
          </div>
        </div>
      </div>
    </div>
  );
};
