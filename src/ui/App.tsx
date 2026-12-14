import React, { useEffect, useMemo, useRef, useState } from 'react';
import { SoundSynth } from '@/audio/SoundSynth';
import { SUBJECTS, SUBJECT_MAP, calcSkillCost } from '@/game/data';
import { TacticalGridEngine } from '@/game/engine';
import { ALL_BOSS_CATALOG } from '@/game/maps';
import { clearSaveGame, loadSaveGame } from '@/game/save';
import type {
  Direction,
  GameMode,
  HudSnapshot,
  MapId,
  PlayerProfile,
  SaveGameData,
  SubjectId,
} from '@/game/types';
import { CanvasRenderer } from '@/render/CanvasRenderer';
import { AtlasModal } from '@/ui/AtlasModal';
import { SettingsModal } from '@/ui/SettingsModal';
import { TitleScreen } from '@/ui/TitleScreen';
import { TranscriptModal } from '@/ui/TranscriptModal';

type OpenModal = 'none' | 'atlas' | 'transcript' | 'settings';

export const App: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const soundRef = useRef<SoundSynth | null>(null);
  const engineRef = useRef<TacticalGridEngine | null>(null);
  const rendererRef = useRef<CanvasRenderer | null>(null);

  const [existingSave, setExistingSave] = useState<SaveGameData | null>(() => loadSaveGame());

  if (!engineRef.current) {
    engineRef.current = new TacticalGridEngine(existingSave);
  }
  if (!soundRef.current) {
    soundRef.current = new SoundSynth();
  }

  const engine = engineRef.current;
  const [hud, setHud] = useState<HudSnapshot>(() => engine.getHudSnapshot());
  const [modal, setModal] = useState<OpenModal>('none');
  const [hoveredSkillId, setHoveredSkillId] = useState<SubjectId | null>(null);

  // Bind engine state changes + mount Canvas2D renderer loop
  useEffect(() => {
    const sync = () => {
      setHud(engine.getHudSnapshot());
    };
    engine.onChange = sync;

    const canvas = canvasRef.current;
    if (canvas && soundRef.current) {
      const renderer = new CanvasRenderer(canvas, engine, soundRef.current);
      rendererRef.current = renderer;
      renderer.start();
    }

    return () => {
      engine.onChange = undefined;
      rendererRef.current?.stop();
      rendererRef.current = null;
    };
  }, [engine]);

  // Keyboard bindings
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;

      if (engine.phase !== 'playing') {
        if (e.key === 'Escape' && modal !== 'none') {
          e.preventDefault();
          setModal('none');
        }
        return;
      }

      const key = e.key.toLowerCase();

      if (key === 'escape') {
        e.preventDefault();
        if (modal !== 'none') {
          setModal('none');
        } else if (engine.selectedSkillId) {
          engine.selectSkill(null);
        } else {
          setModal('settings');
        }
        return;
      }

      if (key === 'm') {
        e.preventDefault();
        setModal((prev) => (prev === 'atlas' ? 'none' : 'atlas'));
        return;
      }

      if (key === 'tab') {
        e.preventDefault();
        setModal((prev) => (prev === 'transcript' ? 'none' : 'transcript'));
        return;
      }

      if (modal !== 'none') return;

      const moveMap: Record<string, Direction> = {
        w: 'up',
        arrowup: 'up',
        s: 'down',
        arrowdown: 'down',
        a: 'left',
        arrowleft: 'left',
        d: 'right',
        arrowright: 'right',
      };

      if (moveMap[key]) {
        e.preventDefault();
        engine.movePlayer(moveMap[key]);
        return;
      }

      if (key === ' ' || key === '.') {
        e.preventDefault();
        engine.waitTurn();
        return;
      }

      if (key === 'e') {
        e.preventDefault();
        engine.interactAdjacent();
        return;
      }

      if (key === 'q') {
        e.preventDefault();
        engine.toggleBike();
        return;
      }

      if (key === 'r') {
        e.preventDefault();
        engine.toggleChemMode();
        return;
      }

      if (key >= '1' && key <= '8') {
        e.preventDefault();
        const sub = SUBJECTS[Number(key) - 1];
        if (sub) engine.selectSkill(sub.id);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [engine, modal]);

  const activePreview = useMemo(() => {
    if (!hud.selectedSkillId || hud.phase !== 'playing') return null;
    return engine.getSkillPreview(hud.selectedSkillId, engine.hoveredTile);
  }, [engine, hud]);

  const handleCanvasMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (engine.phase !== 'playing' || modal !== 'none') return;
    const tile = rendererRef.current?.screenToTile(e.clientX, e.clientY) ?? null;
    engine.setHoveredTile(tile);
  };

  const handleCanvasLeave = () => {
    engine.setHoveredTile(null);
  };

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (engine.phase !== 'playing' || modal !== 'none') return;
    const tile = rendererRef.current?.screenToTile(e.clientX, e.clientY);
    if (!tile) return;

    if (engine.selectedSkillId) {
      const ok = engine.castSkill(engine.selectedSkillId, tile);
      if (!ok) {
        engine.selectSkill(null);
      }
      return;
    }

    const dx = tile.x - engine.player.x;
    const dy = tile.y - engine.player.y;
    const dist = Math.abs(dx) + Math.abs(dy);

    if (dist === 0) {
      if (!engine.interactAdjacent()) {
        engine.waitTurn();
      }
      return;
    }

    if (dist === 1 || (engine.player.bikeMode && (dx === 0 || dy === 0) && dist === 2)) {
      if (Math.abs(dx) >= Math.abs(dy)) {
        engine.movePlayer(dx > 0 ? 'right' : 'left');
      } else {
        engine.movePlayer(dy > 0 ? 'down' : 'up');
      }
    }
  };

  const handleContextMenu = (e: React.MouseEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    if (engine.selectedSkillId) {
      engine.selectSkill(null);
    }
  };

  const handleStartNew = (profile: PlayerProfile, mode: GameMode) => {
    engine.startNewGame(profile, mode);
    setExistingSave(loadSaveGame());
    setModal('none');
  };

  const handleContinue = (save: SaveGameData) => {
    engine.continueFromSave(save);
    setModal('none');
  };

  const handleResetSave = () => {
    clearSaveGame();
    setExistingSave(null);
    engine.returnToTitle();
    setModal('none');
  };

  const hpPct = Math.max(0, Math.min(100, (hud.player.hp / hud.player.maxHp) * 100));
  const focusPct = Math.max(0, Math.min(100, (hud.player.focus / hud.player.maxFocus) * 100));
  const hoveredSub = hoveredSkillId ? SUBJECT_MAP[hoveredSkillId] : null;

  return (
    <div className="app-root">
      <canvas
        ref={canvasRef}
        className="game-canvas"
        onMouseMove={handleCanvasMove}
        onMouseLeave={handleCanvasLeave}
        onClick={handleCanvasClick}
        onContextMenu={handleContextMenu}
      />

      {hud.phase === 'title' && (
        <TitleScreen
          existingSave={existingSave}
          onStartNew={handleStartNew}
          onContinue={handleContinue}
        />
      )}

      {hud.phase !== 'title' && (
        <>
          {/* ─── Slim Single-Row Top HUD ─── */}
          <div className="hud-top">
            <div className="card stat-pill">
              <span className="stat-item" title={`心态值 ${hud.player.hp}/${hud.player.maxHp}`}>
                <span>❤️</span>
                <span className="mini-bar">
                  <span className="bar-fill" style={{ display: 'block', width: `${hpPct}%`, background: '#e05858' }} />
                </span>
                <span>{hud.player.hp}</span>
              </span>

              <span className="stat-item" title={`精神力 ${hud.player.focus}/${hud.player.maxFocus}`}>
                <span>⚡</span>
                <span className="mini-bar">
                  <span className="bar-fill" style={{ display: 'block', width: `${focusPct}%`, background: '#3f7fd4' }} />
                </span>
                <span>{hud.player.focus}</span>
              </span>

              <span className="gpa-inline" title={`加权 GPA ${hud.weightedGpa.toFixed(2)} (${hud.gpaRank})`}>
                GPA {hud.weightedGpa.toFixed(2)}
              </span>

              {hud.player.firewallTurns > 0 && (
                <span className="buff-dot" style={{ background: '#e3faf8' }} title="逻辑防火墙">
                  ⌘{hud.player.firewallTurns}
                </span>
              )}
              {hud.player.lorentzTurns > 0 && (
                <span className="buff-dot" style={{ background: '#e5f5fd' }} title="洛伦兹斥力环">
                  ⚡{hud.player.lorentzTurns}
                </span>
              )}
              {hud.player.hasteTurns > 0 && (
                <span className="buff-dot" style={{ background: '#fff3df' }} title="咖啡/猫咪双动">
                  ☕{hud.player.hasteTurns}
                </span>
              )}
            </div>

            <div
              className="card zone-pill"
              title={
                hud.activeLevel
                  ? `${hud.activeLevel.title} → ${hud.activeLevel.targetLabel}`
                  : hud.mapSubtitle
              }
            >
              <span>{hud.mapName}</span>
              {hud.activeLevel ? (
                <span
                  className={`turn-badge ${hud.overtime ? 'over' : hud.sunsetWarning ? 'warn' : ''}`}
                >
                  {hud.overtime ? '🌇' : '⏱'} {hud.levelTurnsUsed}/{hud.levelTurnBudget}
                </span>
              ) : (
                <span className="turn-badge">T{hud.turnCount}</span>
              )}
            </div>

            <div className="hud-actions">
              <button
                type="button"
                className="btn icon-btn"
                title="园区地图 [M]"
                onClick={() => setModal('atlas')}
              >
                🗺️
              </button>
              <button
                type="button"
                className="btn icon-btn"
                title="成绩单 [Tab]"
                onClick={() => setModal('transcript')}
              >
                🎓
              </button>
              <button
                type="button"
                className="btn icon-btn"
                title="暂停与设置 [Esc]"
                onClick={() => setModal('settings')}
              >
                ⚙️
              </button>
            </div>
          </div>

          {/* Slim Boss Pill (only while undefeated Boss is on map) */}
          {hud.activeBoss && !hud.activeBoss.defeated && (
            <div className="card boss-pill">
              <span>👑 {hud.activeBoss.name}</span>
              <span className="mini-bar" style={{ width: 64 }}>
                <span
                  className="bar-fill"
                  style={{
                    display: 'block',
                    width: `${(hud.activeBoss.hp / hud.activeBoss.maxHp) * 100}%`,
                    background: '#e59a28',
                  }}
                />
              </span>
              <span>
                {hud.activeBoss.hp}/{hud.activeBoss.maxHp}
              </span>
              <span className="boss-intent-tag">· {hud.activeBoss.intentLabel}</span>
            </div>
          )}

          {/* Compact Hover Entity Card (bottom-right, hidden when not hovering) */}
          {hud.hoveredEntityInfo && (
            <div className="card hover-chip">
              <div className="inspector-title">{hud.hoveredEntityInfo.title}</div>
              <div className="inspector-sub">{hud.hoveredEntityInfo.subtitle}</div>
              {hud.hoveredEntityInfo.intentText && (
                <div className="inspector-intent">⚠️ {hud.hoveredEntityInfo.intentText}</div>
              )}
              {hud.hoveredEntityInfo.statusTags.length > 0 && (
                <div className="tag-row">
                  {hud.hoveredEntityInfo.statusTags.map((t) => (
                    <span key={t} className="mini-tag">
                      {t}
                    </span>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Context Prompt Pill [E] */}
          {hud.adjacentPrompt && !hud.selectedSkillId && (
            <button
              type="button"
              className="card prompt-pill"
              style={{ borderColor: hud.adjacentPrompt.accent }}
              onClick={() => engine.interactAdjacent()}
            >
              <span className="keycap">{hud.adjacentPrompt.key}</span>
              <span style={{ fontWeight: 800, fontSize: 12.5 }}>{hud.adjacentPrompt.label}</span>
            </button>
          )}

          {/* Mobile D-Pad */}
          <div className="mobile-dpad">
            <div />
            <button type="button" className="btn btn-sm" onClick={() => engine.movePlayer('up')}>
              ▲
            </button>
            <div />
            <button type="button" className="btn btn-sm" onClick={() => engine.movePlayer('left')}>
              ◀
            </button>
            <button type="button" className="btn btn-sm" onClick={() => engine.waitTurn()}>
              ●
            </button>
            <button type="button" className="btn btn-sm" onClick={() => engine.movePlayer('right')}>
              ▶
            </button>
            <div />
            <button type="button" className="btn btn-sm" onClick={() => engine.movePlayer('down')}>
              ▼
            </button>
            <div />
          </div>

          {/* ─── Slim Bottom Skill Dock ─── */}
          <div className="hud-bottom">
            {activePreview ? (
              <div className="card skill-tip-pill">
                <span style={{ color: SUBJECT_MAP[activePreview.subjectId].color }}>
                  {SUBJECT_MAP[activePreview.subjectId].icon} {SUBJECT_MAP[activePreview.subjectId].skillName}
                </span>
                <span>{activePreview.summary}</span>
                {activePreview.subjectId === 'chemistry' && (
                  <button type="button" className="btn btn-sm" onClick={() => engine.toggleChemMode()}>
                    [R] {hud.player.chemMode === 'cryo' ? '❄️→🔥' : '🔥→❄️'}
                  </button>
                )}
              </div>
            ) : hoveredSub ? (
              <div className="card skill-tip-pill" style={{ pointerEvents: 'none' }}>
                <span style={{ color: hoveredSub.color }}>
                  [{hoveredSub.hotkey}] {hoveredSub.name} · {hoveredSub.skillName}
                </span>
                <span style={{ color: '#5b677e', fontWeight: 600 }}>
                  {(hud.subjectGpas[hoveredSub.id] ?? 1.3) >= 3.7
                    ? hoveredSub.upgrade37Tip
                    : hoveredSub.shortTip}
                </span>
              </div>
            ) : null}

            <div className="card skill-dock">
              {SUBJECTS.map((sub) => {
                const gpa = hud.subjectGpas[sub.id] ?? 1.3;
                const cost = calcSkillCost(sub.id, gpa);
                const selected = hud.selectedSkillId === sub.id;
                const lowFocus = hud.player.focus < cost;
                const awake = gpa >= 3.7;
                const chemTag =
                  sub.id === 'chemistry' ? (hud.player.chemMode === 'cryo' ? '❄️' : '🔥') : '';

                return (
                  <button
                    key={sub.id}
                    type="button"
                    className={`skill-btn ${selected ? 'selected' : ''} ${lowFocus ? 'low-focus' : ''}`}
                    onMouseEnter={() => setHoveredSkillId(sub.id)}
                    onMouseLeave={() => setHoveredSkillId((cur) => (cur === sub.id ? null : cur))}
                    onClick={() => engine.selectSkill(sub.id)}
                  >
                    <span className="skill-hotkey">{sub.hotkey}</span>
                    <span className="skill-cost">{cost === 0 ? '0' : cost}</span>
                    <span className="skill-icon" style={{ color: sub.color }}>
                      {sub.icon}
                      {chemTag}
                    </span>
                    <span className={`skill-gpa ${awake ? 'awake' : ''}`}>
                      {gpa.toFixed(1)}
                      {awake ? '★' : ''}
                    </span>
                  </button>
                );
              })}

              <div className="dock-divider" />

              <button
                type="button"
                className={`skill-btn ${hud.player.bikeMode ? 'active-toggle' : ''}`}
                title="校园单车 [Q]：石道/广场/木桥直冲 2 格"
                onClick={() => engine.toggleBike()}
              >
                <span className="skill-hotkey">Q</span>
                <span className="skill-icon">🚲</span>
                <span className="skill-gpa">{hud.player.bikeMode ? '骑行' : '步行'}</span>
              </button>

              <button
                type="button"
                className="skill-btn"
                title="原地休整 1 回合 [Space]：精神力 +3"
                onClick={() => engine.waitTurn()}
              >
                <span className="skill-hotkey">␣</span>
                <span className="skill-icon">☕</span>
                <span className="skill-gpa">+3</span>
              </button>
            </div>
          </div>
        </>
      )}

      {modal === 'atlas' && (
        <AtlasModal
          hud={hud}
          onTravel={(id: MapId) => engine.fastTravel(id)}
          onClose={() => setModal('none')}
        />
      )}

      {modal === 'transcript' && (
        <TranscriptModal hud={hud} onClose={() => setModal('none')} />
      )}

      {modal === 'settings' && (
        <SettingsModal
          hud={hud}
          onUpdateSettings={(p) => engine.updateSettings(p)}
          onRetry={() => engine.retryCurrentClass()}
          onEnterFreeRoam={() => engine.enterFreeRoamAfterVictory()}
          onReturnTitle={() => engine.returnToTitle()}
          onResetSave={handleResetSave}
          onClose={() => setModal('none')}
        />
      )}

      {hud.phase === 'class_clear' && hud.classClearSummary && (
        <div className="modal-backdrop">
          <div className="card modal-panel" style={{ maxWidth: 420, textAlign: 'center' }}>
            <div style={{ fontSize: 38 }}>🎓</div>
            <h2 style={{ margin: '6px 0' }}>{hud.classClearSummary.level.title} · 签到成功</h2>
            <div className="stats-grid" style={{ gridTemplateColumns: 'repeat(3, 1fr)' }}>
              <div className="stat-box">
                <strong>
                  {hud.classClearSummary.turnsUsed}/{hud.classClearSummary.turnBudget}
                </strong>
                <span>耗时回合</span>
              </div>
              <div className="stat-box">
                <strong>+{hud.classClearSummary.xpEarned}</strong>
                <span>学科经验</span>
              </div>
              <div className="stat-box">
                <strong style={{ color: '#c27210' }}>
                  {hud.classClearSummary.newSubjectGpa.toFixed(1)}
                </strong>
                <span>{SUBJECT_MAP[hud.classClearSummary.level.subjectId].short} GPA</span>
              </div>
            </div>
            <div style={{ marginTop: 16, display: 'flex', justifyContent: 'center', gap: 10 }}>
              <button type="button" className="btn btn-primary" onClick={() => engine.advanceToNextClass()}>
                下一节课 →
              </button>
              <button type="button" className="btn" onClick={() => setModal('transcript')}>
                成绩单
              </button>
            </div>
          </div>
        </div>
      )}

      {hud.phase === 'semester_victory' && (
        <div className="modal-backdrop">
          <div className="card modal-panel" style={{ maxWidth: 460, textAlign: 'center' }}>
            <div style={{ fontSize: 42 }}>🏆</div>
            <h2 style={{ margin: '6px 0' }}>全学期 5 节赶课通关！</h2>
            <p style={{ fontSize: 13, color: '#5b677e', margin: '4px 0 12px' }}>
              加权总 GPA <strong style={{ color: '#c27210' }}>{hud.weightedGpa.toFixed(2)}</strong>（{hud.gpaRank}）
            </p>
            <div className="stats-grid">
              <div className="stat-box">
                <strong>{hud.defeatedBossIds.length}/{ALL_BOSS_CATALOG.length}</strong>
                <span>膜服巨佬</span>
              </div>
              <div className="stat-box">
                <strong>{hud.stats.wallSlams}</strong>
                <span>撞墙晕眩</span>
              </div>
              <div className="stat-box">
                <strong>{hud.stats.drowns}</strong>
                <span>落水秒服</span>
              </div>
              <div className="stat-box">
                <strong>{hud.stats.friendlyFireHits}</strong>
                <span>互膜反噬</span>
              </div>
            </div>
            <div style={{ marginTop: 16, display: 'flex', justifyContent: 'center', gap: 10 }}>
              <button
                type="button"
                className="btn btn-gold"
                onClick={() => engine.enterFreeRoamAfterVictory()}
              >
                🧭 自由漫游
              </button>
              <button type="button" className="btn" onClick={() => engine.returnToTitle()}>
                🏠 主界面
              </button>
            </div>
          </div>
        </div>
      )}

      {hud.phase === 'failed' && (
        <div className="modal-backdrop">
          <div className="card modal-panel" style={{ maxWidth: 390, textAlign: 'center' }}>
            <div style={{ fontSize: 40 }}>😵</div>
            <h2 style={{ margin: '6px 0' }}>心态崩了 · 本节重修</h2>
            <div style={{ marginTop: 16, display: 'flex', justifyContent: 'center', gap: 10 }}>
              <button type="button" className="btn btn-primary" onClick={() => engine.retryCurrentClass()}>
                🔄 重试本节
              </button>
              <button type="button" className="btn" onClick={() => engine.returnToTitle()}>
                🏠 主界面
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
