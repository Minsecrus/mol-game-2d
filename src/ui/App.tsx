import React, { useEffect, useMemo, useRef, useState } from 'react';
import { SoundSynth } from '@/audio/SoundSynth';
import { SUBJECTS, SUBJECT_MAP, calcSkillCost } from '@/game/data';
import { TacticalGridEngine } from '@/game/engine';
import { clearSaveGame, loadSaveGame } from '@/game/save';
import type { Direction, GameMode, HudSnapshot, MapId, PlayerProfile, SaveGameData } from '@/game/types';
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

      // Hotkeys 1..8 for Textbooks
      if (key >= '1' && key <= '8') {
        e.preventDefault();
        const sub = SUBJECTS[Number(key) - 1];
        if (sub) engine.selectSkill(sub.id);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [engine, modal]);

  // Skill preview summary when a textbook is selected
  const activePreview = useMemo(() => {
    if (!hud.selectedSkillId || hud.phase !== 'playing') return null;
    return engine.getSkillPreview(hud.selectedSkillId, engine.hoveredTile);
  }, [engine, hud]);

  // Pointer interactions on the square-grid canvas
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

    // 1. If a skill is selected, try casting at clicked square
    if (engine.selectedSkillId) {
      const ok = engine.castSkill(engine.selectedSkillId, tile);
      if (!ok) {
        engine.selectSkill(null);
      }
      return;
    }

    // 2. Otherwise click-to-step into adjacent square (or click self to wait/interact)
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

      {/* ─── Title Screen Overlay ─── */}
      {hud.phase === 'title' && (
        <TitleScreen
          existingSave={existingSave}
          onStartNew={handleStartNew}
          onContinue={handleContinue}
        />
      )}

      {/* ─── Active Playing Tactical HUD ─── */}
      {hud.phase !== 'title' && (
        <>
          <div className="hud-top">
            <div className="hud-left-cluster">
              <div className="card stat-strip">
                <div className="bar-block">
                  <div className="bar-label">
                    <span>❤️ 心态</span>
                    <span>
                      {hud.player.hp}/{hud.player.maxHp}
                    </span>
                  </div>
                  <div className="bar-track">
                    <div className="bar-fill" style={{ width: `${hpPct}%`, background: '#e05858' }} />
                  </div>
                </div>

                <div className="bar-block">
                  <div className="bar-label">
                    <span>⚡ 精神</span>
                    <span>
                      {hud.player.focus}/{hud.player.maxFocus}
                    </span>
                  </div>
                  <div className="bar-track">
                    <div className="bar-fill" style={{ width: `${focusPct}%`, background: '#3f7fd4' }} />
                  </div>
                </div>

                <div className="gpa-pill" title="加权总 GPA">
                  <strong>{hud.weightedGpa.toFixed(2)}</strong>
                  <span>{hud.gpaRank}</span>
                </div>
              </div>

              <div className="buff-strip">
                {hud.player.bikeMode && <span className="buff-chip">🚲 单车 (石道2格)</span>}
                {hud.player.firewallTurns > 0 && (
                  <span className="buff-chip" style={{ background: '#e3faf8' }}>
                    ⌘ 防火墙 {hud.player.firewallTurns}T
                  </span>
                )}
                {hud.player.lorentzTurns > 0 && (
                  <span className="buff-chip" style={{ background: '#e5f5fd' }}>
                    ⚡ 斥力环 {hud.player.lorentzTurns}T
                  </span>
                )}
                {hud.player.hasteTurns > 0 && (
                  <span className="buff-chip" style={{ background: '#fff3df' }}>
                    ☕ 双动 {hud.player.hasteTurns}T
                  </span>
                )}
              </div>
            </div>

            {/* Center Map & Class Quest Card */}
            <div className="card quest-card">
              <div className="quest-title">
                <span>📍 {hud.mapName}</span>
                {hud.activeLevel ? (
                  <span
                    className={`turn-badge ${hud.overtime ? 'over' : hud.sunsetWarning ? 'warn' : ''}`}
                  >
                    {hud.overtime ? '🌇 夕阳超期' : '⏱'} {hud.levelTurnsUsed}/{hud.levelTurnBudget} 回合
                  </span>
                ) : (
                  <span className="turn-badge">🧭 自由漫游 · 回合 {hud.turnCount}</span>
                )}
              </div>
              <div className="quest-sub">
                {hud.activeLevel
                  ? `${hud.activeLevel.title} → ${hud.activeLevel.targetLabel}`
                  : hud.mapSubtitle}
              </div>
            </div>

            {/* Right Quick Menu Buttons */}
            <div className="hud-actions">
              <button type="button" className="btn btn-sm" onClick={() => setModal('atlas')}>
                🗺️ 地图 [M]
              </button>
              <button type="button" className="btn btn-sm" onClick={() => setModal('transcript')}>
                🎓 成绩 [Tab]
              </button>
              <button type="button" className="btn btn-sm" onClick={() => setModal('settings')}>
                ⚙️ [Esc]
              </button>
            </div>
          </div>

          {/* Boss Banner if active Boss exists in current map */}
          {hud.activeBoss && (
            <div className="card boss-banner">
              <div className="boss-head">
                <span>👑 {hud.activeBoss.name}</span>
                <span>
                  {hud.activeBoss.defeated
                    ? '✅ 已膜服'
                    : `HP ${hud.activeBoss.hp}/${hud.activeBoss.maxHp}`}
                </span>
              </div>
              <div className="bar-track" style={{ height: 7 }}>
                <div
                  className="bar-fill"
                  style={{
                    width: `${(hud.activeBoss.hp / hud.activeBoss.maxHp) * 100}%`,
                    background: hud.activeBoss.defeated ? '#359c6a' : '#e59a28',
                  }}
                />
              </div>
              <div className="boss-intent">
                {hud.activeBoss.defeated
                  ? '恭敬鞠躬中（按 E 可礼貌回礼 +2 精神）'
                  : `下回合预告：${hud.activeBoss.intentLabel}`}
              </div>
            </div>
          )}

          {/* Combat Log (bottom-left) */}
          {hud.logs.length > 0 && (
            <div className="card side-log">
              {hud.logs.slice(0, 4).map((l) => (
                <div key={l.id} className={`log-line log-${l.tone}`}>
                  {l.text}
                </div>
              ))}
            </div>
          )}

          {/* Hover Entity Tactical Inspector (bottom-right) */}
          {hud.hoveredEntityInfo && (
            <div className="card side-inspector">
              <div className="inspector-title">{hud.hoveredEntityInfo.title}</div>
              <div className="inspector-sub">{hud.hoveredEntityInfo.subtitle}</div>
              {hud.hoveredEntityInfo.intentText && (
                <div className="inspector-intent">⚠️ 预告：{hud.hoveredEntityInfo.intentText}</div>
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
              <span style={{ fontWeight: 800, fontSize: 13 }}>{hud.adjacentPrompt.label}</span>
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

          {/* Bottom Textbook Skill Dock */}
          <div className="hud-bottom">
            {activePreview && (
              <div className="card skill-hint-bar">
                <span style={{ color: SUBJECT_MAP[activePreview.subjectId].color }}>
                  {SUBJECT_MAP[activePreview.subjectId].icon} {SUBJECT_MAP[activePreview.subjectId].skillName}
                </span>
                <span>{activePreview.summary}</span>
                {activePreview.subjectId === 'chemistry' && (
                  <button type="button" className="btn btn-sm" onClick={() => engine.toggleChemMode()}>
                    [R] 切换 {hud.player.chemMode === 'cryo' ? '❄️制冷 → 🔥加热' : '🔥加热 → ❄️制冷'}
                  </button>
                )}
                <button type="button" className="btn btn-sm" onClick={() => engine.selectSkill(null)}>
                  取消 [Esc]
                </button>
              </div>
            )}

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
                    title={`${sub.name} (${sub.skillName})：${awake ? sub.upgrade37Tip : sub.shortTip}`}
                    onClick={() => engine.selectSkill(sub.id)}
                  >
                    <span className="skill-hotkey">{sub.hotkey}</span>
                    <span className="skill-cost">{cost === 0 ? '0' : `⚡${cost}`}</span>
                    <span className="skill-icon" style={{ color: sub.color }}>
                      {sub.icon}
                      {chemTag}
                    </span>
                    <span className="skill-name">{sub.short}</span>
                    <span className={`skill-gpa ${awake ? 'awake' : ''}`}>
                      {gpa.toFixed(1)}
                      {awake ? '★' : ''}
                    </span>
                  </button>
                );
              })}

              <div className="dock-divider" />

              <div className="util-col">
                <button
                  type="button"
                  className={`btn btn-sm ${hud.player.bikeMode ? 'btn-primary' : ''}`}
                  onClick={() => engine.toggleBike()}
                  title="切换校园单车：在石道/广场/木桥上每回合移动 2 格"
                >
                  🚲 单车 [Q]
                </button>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => engine.waitTurn()}
                  title="原地休整 1 回合，精神力 +3"
                >
                  ☕ 休整 [Space]
                </button>
              </div>
            </div>
          </div>
        </>
      )}

      {/* ─── Modals ─── */}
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

      {/* ─── Class Clear Modal ─── */}
      {hud.phase === 'class_clear' && hud.classClearSummary && (
        <div className="modal-backdrop">
          <div className="card modal-panel" style={{ maxWidth: 460, textAlign: 'center' }}>
            <div style={{ fontSize: 40 }}>🎓</div>
            <h2 style={{ margin: '6px 0' }}>{hud.classClearSummary.level.title} · 签到成功！</h2>
            <p style={{ fontSize: 13, color: '#5b677e', margin: '4px 0 14px' }}>
              {hud.classClearSummary.onTime
                ? '准点冲进讲台，获得满额学霸经验奖励！'
                : '虽然踩着夕阳铃声到达，依然顺利拿下本节考勤！'}
            </p>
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
            <div style={{ marginTop: 18, display: 'flex', justifyContent: 'center', gap: 10 }}>
              <button type="button" className="btn btn-primary" onClick={() => engine.advanceToNextClass()}>
                下一节课 →
              </button>
              <button type="button" className="btn" onClick={() => setModal('transcript')}>
                查看成绩单
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ─── Semester Victory Modal ─── */}
      {hud.phase === 'semester_victory' && (
        <div className="modal-backdrop">
          <div className="card modal-panel" style={{ maxWidth: 500, textAlign: 'center' }}>
            <div style={{ fontSize: 44 }}>🏆</div>
            <h2 style={{ margin: '6px 0' }}>全学期 5 节赶课通关！</h2>
            <p style={{ fontSize: 13, color: '#5b677e' }}>
              恭喜 {hud.profile.playerName} 征服虚构膜方岛六大园区！加权总 GPA 达到{' '}
              <strong style={{ color: '#c27210' }}>{hud.weightedGpa.toFixed(2)}</strong>（{hud.gpaRank}）！
            </p>
            <div className="stats-grid">
              <div className="stat-box">
                <strong>{hud.defeatedBossIds.length}/5</strong>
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
            <div style={{ marginTop: 18, display: 'flex', justifyContent: 'center', gap: 10 }}>
              <button
                type="button"
                className="btn btn-gold"
                onClick={() => engine.enterFreeRoamAfterVictory()}
              >
                🧭 进入自由方格漫游
              </button>
              <button type="button" className="btn" onClick={() => engine.returnToTitle()}>
                🏠 返回主界面
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ─── Failed / Retry Modal ─── */}
      {hud.phase === 'failed' && (
        <div className="modal-backdrop">
          <div className="card modal-panel" style={{ maxWidth: 430, textAlign: 'center' }}>
            <div style={{ fontSize: 42 }}>😵</div>
            <h2 style={{ margin: '6px 0' }}>心态崩了 · 本节重修</h2>
            <p style={{ fontSize: 13, color: '#5b677e' }}>
              小贴士：善用红格意图预告躲避膜拜，用 [2] 矩阵转置借刀互膜、用 [3] 力学推膜撞墙/落水，或 [6] 防火墙挡大招！
            </p>
            <div style={{ marginTop: 18, display: 'flex', justifyContent: 'center', gap: 10 }}>
              <button type="button" className="btn btn-primary" onClick={() => engine.retryCurrentClass()}>
                🔄 一键重试本节课
              </button>
              <button type="button" className="btn" onClick={() => engine.returnToTitle()}>
                🏠 返回主界面
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
