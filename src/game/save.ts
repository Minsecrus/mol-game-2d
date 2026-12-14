import { SUBJECTS, snapGpa } from '@/game/data';
import type { DeptId, GameMode, PlayerProfile, PlayerSettings, SaveGameData, SubjectId } from '@/game/types';

const STORAGE_KEY = 'mol_game_2d_save_v1';

export function createDefaultSettings(): PlayerSettings {
  return {
    muted: false,
    volume: 0.55,
    showGridCoords: false,
    reducedMotion: false,
  };
}

export function createDefaultProfile(): PlayerProfile {
  return {
    playerName: '方格萌新',
    deptId: 'physics',
    shirtColor: '#4480d6',
    backpackColor: '#c77f45',
  };
}

export function createNewSave(profile: PlayerProfile, mode: GameMode = 'campaign'): SaveGameData {
  const subjectGpas = {} as Record<SubjectId, number>;
  const subjectProgress = {} as Record<SubjectId, number>;

  for (const s of SUBJECTS) {
    if (mode === 'freeroam') {
      subjectGpas[s.id] = 3.7;
      subjectProgress[s.id] = 50;
    } else {
      const isHome = s.dept === profile.deptId || (profile.deptId === 'shaopin' && s.id === 'mathanalysis');
      subjectGpas[s.id] = isHome ? 1.7 : 1.3;
      subjectProgress[s.id] = isHome ? 30 : 10;
    }
  }

  return {
    version: 1,
    updatedAt: Date.now(),
    profile: { ...profile },
    mode,
    levelIndex: 0,
    completedLevels: [],
    subjectGpas,
    subjectProgress,
    defeatedBossIds: [],
    stats: {
      turnsTaken: 0,
      defeatedMembranes: 0,
      wallSlams: 0,
      drowns: 0,
      friendlyFireHits: 0,
      catsPetted: 0,
      classesAttended: 0,
    },
    settings: createDefaultSettings(),
  };
}

export function loadSaveGame(): SaveGameData | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SaveGameData>;
    if (!parsed || typeof parsed !== 'object' || !parsed.profile) return null;

    const cleanGpas = {} as Record<SubjectId, number>;
    const cleanProg = {} as Record<SubjectId, number>;
    for (const s of SUBJECTS) {
      cleanGpas[s.id] = snapGpa(parsed.subjectGpas?.[s.id] ?? 1.3);
      cleanProg[s.id] = Math.max(0, Math.min(100, Number(parsed.subjectProgress?.[s.id] ?? 0)));
    }

    const validDepts: DeptId[] = ['math', 'physics', 'chem', 'info', 'bio', 'shaopin'];
    const deptId = validDepts.includes(parsed.profile.deptId as DeptId)
      ? (parsed.profile.deptId as DeptId)
      : 'physics';

    return {
      version: 1,
      updatedAt: Number(parsed.updatedAt ?? Date.now()),
      profile: {
        playerName: String(parsed.profile.playerName || '方格萌新').slice(0, 12),
        deptId,
        shirtColor: String(parsed.profile.shirtColor || '#4480d6'),
        backpackColor: String(parsed.profile.backpackColor || '#c77f45'),
      },
      mode: parsed.mode === 'freeroam' ? 'freeroam' : 'campaign',
      levelIndex: Math.max(0, Math.min(4, Number(parsed.levelIndex ?? 0))),
      completedLevels: Array.isArray(parsed.completedLevels) ? parsed.completedLevels.map(Number) : [],
      subjectGpas: cleanGpas,
      subjectProgress: cleanProg,
      defeatedBossIds: Array.isArray(parsed.defeatedBossIds) ? parsed.defeatedBossIds.map(String) : [],
      stats: {
        turnsTaken: Number(parsed.stats?.turnsTaken ?? 0),
        defeatedMembranes: Number(parsed.stats?.defeatedMembranes ?? 0),
        wallSlams: Number(parsed.stats?.wallSlams ?? 0),
        drowns: Number(parsed.stats?.drowns ?? 0),
        friendlyFireHits: Number(parsed.stats?.friendlyFireHits ?? 0),
        catsPetted: Number(parsed.stats?.catsPetted ?? 0),
        classesAttended: Number(parsed.stats?.classesAttended ?? 0),
      },
      settings: {
        ...createDefaultSettings(),
        ...(parsed.settings ?? {}),
      },
    };
  } catch {
    return null;
  }
}

export function persistSaveGame(save: SaveGameData): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    save.updatedAt = Date.now();
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(save));
  } catch {
    // ignore quota errors
  }
}

export function clearSaveGame(): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore
  }
}
