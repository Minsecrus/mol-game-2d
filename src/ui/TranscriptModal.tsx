import React from 'react';
import { DEPTS, SUBJECTS, calcSkillCost, calcSkillRange } from '@/game/data';
import type { HudSnapshot } from '@/game/types';

interface TranscriptModalProps {
  hud: HudSnapshot;
  onClose: () => void;
}

const BOSS_CATALOG = [
  { id: 'boss_bio', name: '生院绿藻巨佬膜 · 3.7', zone: '浮翠湖畔花园' },
  { id: 'boss_math', name: '数院积分巨佬膜 · 4.0', zone: '星环数理广场' },
  { id: 'boss_chem', name: '化院冰火巨佬膜 · 4.0', zone: '炼金实验迷宫' },
  { id: 'boss_track', name: '操场疾风巨佬膜 · 3.7', zone: '樱花钟楼学院' },
  { id: 'boss_shaoyuan', name: '少院全科巨佬膜 · 4.3', zone: '苍穹大讲堂' },
];

export const TranscriptModal: React.FC<TranscriptModalProps> = ({ hud, onClose }) => {
  const dept = DEPTS[hud.profile.deptId];

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="card modal-panel" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <h2>🎓 电子成绩单 · {hud.profile.playerName}</h2>
            <div style={{ fontSize: 12, color: '#5b677e', marginTop: 3 }}>
              {dept.icon} {dept.full} · 加权总 GPA <strong style={{ color: '#c27210' }}>{hud.weightedGpa.toFixed(2)}</strong>（{hud.gpaRank}）
            </div>
          </div>
          <button type="button" className="btn btn-sm" onClick={onClose}>
            关闭 [Tab]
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
                  <div style={{ fontWeight: 800, fontSize: 13.5, color: sub.color }}>
                    [{sub.hotkey}] {sub.icon} {sub.name}
                  </div>
                  <div style={{ fontWeight: 800, fontSize: 13.5, color: awake ? '#c27210' : '#2b3548' }}>
                    {g.toFixed(1)} {awake ? '★3.7觉醒' : ''}
                  </div>
                </div>
                <div style={{ fontSize: 11, color: '#5b677e', marginTop: 3 }}>
                  技能：{sub.skillName} · 消耗 {cost} 精神 · 射程 {range > 0 ? `${range} 格` : '自身'} · {sub.credits} 学分
                </div>
                <div className="bar-track" style={{ marginTop: 6, height: 6 }}>
                  <div className="bar-fill" style={{ width: `${prog}%`, background: sub.color }} />
                </div>
                <div style={{ fontSize: 10.5, color: awake ? '#9e5d10' : '#6c778c', marginTop: 4 }}>
                  {awake ? sub.upgrade37Tip : sub.shortTip}
                </div>
              </div>
            );
          })}
        </div>

        <h3 style={{ margin: '16px 0 8px', fontSize: 14 }}>👑 五大巨佬膜服印章</h3>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          {BOSS_CATALOG.map((b) => {
            const ok = hud.defeatedBossIds.includes(b.id);
            return (
              <div
                key={b.id}
                style={{
                  padding: '6px 10px',
                  borderRadius: 10,
                  border: `1.5px solid ${ok ? '#359c6a' : 'rgba(43,53,72,0.22)'}`,
                  background: ok ? '#e8f7ef' : '#f4eee0',
                  fontSize: 12,
                  fontWeight: 700,
                }}
              >
                {ok ? '✅' : '⬜'} {b.name} <span style={{ fontWeight: 400, color: '#5b677e' }}>({b.zone})</span>
              </div>
            );
          })}
        </div>

        <div className="stats-grid">
          <div className="stat-box">
            <strong>{hud.stats.defeatedMembranes}</strong>
            <span>已膜服数量</span>
          </div>
          <div className="stat-box">
            <strong>{hud.stats.wallSlams}</strong>
            <span>撞墙晕眩</span>
          </div>
          <div className="stat-box">
            <strong>{hud.stats.drowns}</strong>
            <span>推入落水</span>
          </div>
          <div className="stat-box">
            <strong>{hud.stats.friendlyFireHits}</strong>
            <span>互膜反噬</span>
          </div>
        </div>
      </div>
    </div>
  );
};
