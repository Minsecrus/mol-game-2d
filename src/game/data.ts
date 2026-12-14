import type { ClassLevelSpec, DeptId, DeptSpec, SubjectId, SubjectSpec } from '@/game/types';

export const GPA_VALUES = [1.0, 1.3, 1.5, 1.7, 2.0, 2.3, 2.7, 3.0, 3.3, 3.7, 4.0, 4.3] as const;

export function gpaIndex(value: number): number {
  let best = 0;
  let bestDist = Infinity;
  for (let i = 0; i < GPA_VALUES.length; i++) {
    const d = Math.abs(GPA_VALUES[i] - value);
    if (d < bestDist) {
      bestDist = d;
      best = i;
    }
  }
  return best;
}

export function snapGpa(value: number): number {
  return GPA_VALUES[gpaIndex(value)];
}

export function gpaRankName(value: number): string {
  const names = [
    '膜新', '膜新', '膜萌', '膜萌',
    '膜中级', '膜中级', '膜进阶', '膜进阶',
    '膜大佬', '膜大佬', '全科巨佬', '殿堂巨佬',
  ];
  return names[gpaIndex(value)] ?? '膜新';
}

export const DEPTS: Record<DeptId, DeptSpec> = {
  math: {
    id: 'math',
    name: '数院',
    full: '数理学院',
    color: '#d45d8e',
    softBg: '#fcebf2',
    icon: '∑',
    bonusSubjects: ['mathanalysis', 'linearalgebra'],
    motto: '数分与线代成长 +45%',
  },
  physics: {
    id: 'physics',
    name: '物院',
    full: '物理与力学学院',
    color: '#3f7fd4',
    softBg: '#e9f2fc',
    icon: 'Φ',
    bonusSubjects: ['mechanics', 'electromagnetism'],
    motto: '力学与电磁成长 +45%',
  },
  chem: {
    id: 'chem',
    name: '化院',
    full: '炼金与材料学院',
    color: '#38a169',
    softBg: '#e8f7ef',
    icon: '⚗',
    bonusSubjects: ['chemistry'],
    motto: '冰火化学成长 +50%',
  },
  info: {
    id: 'info',
    name: '信院',
    full: '信息与计算学院',
    color: '#7858cf',
    softBg: '#f0ecfc',
    icon: '⌘',
    bonusSubjects: ['programming'],
    motto: '程设防火墙成长 +50%',
  },
  bio: {
    id: 'bio',
    name: '生院',
    full: '生命与生态学院',
    color: '#2e9e86',
    softBg: '#e6f7f3',
    icon: '☣',
    bonusSubjects: ['biology'],
    motto: '生安菌落成长 +50%',
  },
  shaopin: {
    id: 'shaopin',
    name: '少院',
    full: '苍穹少年班学院',
    color: '#dd8d28',
    softBg: '#fdf3e4',
    icon: '★',
    bonusSubjects: ['mathanalysis', 'mechanics', 'programming'],
    motto: '全学科均衡成长 +22%',
  },
};

export const DEPT_LIST: DeptSpec[] = Object.values(DEPTS);

export const SHIRT_PRESETS = [
  { id: 'sky_blue', label: '青空蓝', hex: '#4480d6' },
  { id: 'sakura', label: '樱花粉', hex: '#e07a9c' },
  { id: 'cream', label: '奶油白', hex: '#f2eadc' },
  { id: 'matcha', label: '抹茶绿', hex: '#4ca17b' },
  { id: 'amber', label: '蜜桔橙', hex: '#e08943' },
  { id: 'indigo', label: '墨水靛', hex: '#34466b' },
] as const;

export const BACKPACK_PRESETS = [
  { id: 'caramel', label: '焦糖帆布', hex: '#c77f45' },
  { id: 'ocean', label: '海盐蓝', hex: '#5596d4' },
  { id: 'berry', label: '浆果红', hex: '#c45870' },
  { id: 'graphite', label: '极客灰', hex: '#4a5568' },
  { id: 'olive', label: '森系绿', hex: '#5c8256' },
] as const;

export const SUBJECTS: SubjectSpec[] = [
  {
    id: 'mathanalysis',
    hotkey: 1,
    name: '数学分析',
    short: '数分',
    dept: 'math',
    credits: 6,
    icon: '∫',
    color: '#3f7fd4',
    skillName: '数列穿刺',
    upgrade37Name: '3.7 极限萎缩线',
    baseCost: 2,
    baseRange: 4,
    targetPattern: 'line',
    dependencies: [],
    shortTip: '沿直线发射数列射线，击中首个目标并造成伤害。',
    upgrade37Tip: 'GPA≥3.7：穿透整行所有膜，并施加「极限萎缩」（伤害减半 + 击退 1 格）。',
  },
  {
    id: 'linearalgebra',
    hotkey: 2,
    name: '线性代数',
    short: '线代',
    dept: 'math',
    credits: 3,
    icon: '⊞',
    color: '#7858cf',
    skillName: '矩阵转置',
    upgrade37Name: '3.7 正交震荡',
    baseCost: 3,
    baseRange: 4,
    targetPattern: 'any_entity_or_crate',
    dependencies: [{ id: 'mathanalysis', weight: 0.5 }],
    shortTip: '与视野内任意膜或刚体箱互换格子，并冻结其下回合意图（绝佳互膜借刀神技！）。',
    upgrade37Tip: 'GPA≥3.7：转置后在目标落点四周十字爆发 10 点正交震荡伤害，完美配合互膜反噬！',
  },
  {
    id: 'mechanics',
    hotkey: 3,
    name: '力学与理论力学',
    short: '力学',
    dept: 'physics',
    credits: 5,
    icon: '⚙',
    color: '#d46b3b',
    skillName: '刚体撞击',
    upgrade37Name: '3.7 强力击飞',
    baseCost: 2,
    baseRange: 2,
    targetPattern: 'push_or_crate',
    dependencies: [
      { id: 'mathanalysis', weight: 0.6 },
      { id: 'linearalgebra', weight: 0.15 },
    ],
    shortTip: '对膜/箱子：沿直线强力猛推 2 格（撞墙晕眩、互撞双伤、落水秒服、冰面滑行！）；对空地：召唤刚体箱。',
    upgrade37Tip: 'GPA≥3.7：推力提升至 3 格且撞击伤害大幅提升！',
  },
  {
    id: 'electromagnetism',
    hotkey: 4,
    name: '电磁学',
    short: '电磁',
    dept: 'physics',
    credits: 4,
    icon: '⚡',
    color: '#2596cc',
    skillName: '洛伦兹闪现',
    upgrade37Name: '3.7 洛伦兹斥力环',
    baseCost: 3,
    baseRange: 4,
    targetPattern: 'dash_line',
    dependencies: [
      { id: 'mathanalysis', weight: 0.5 },
      { id: 'linearalgebra', weight: 0.1 },
    ],
    shortTip: '沿直线电弧瞬移穿透敌人与湖水；路径触及水域时触发全湖连锁感电！',
    upgrade37Tip: 'GPA≥3.7：落点自带 1 回合洛伦兹斥力环，弹飞并震伤贴身来袭之膜。',
  },
  {
    id: 'chemistry',
    hotkey: 5,
    name: '无机化学',
    short: '无机',
    dept: 'chem',
    credits: 4,
    icon: '⚗',
    color: '#38a169',
    skillName: '冰火烧瓶',
    upgrade37Name: '3.7 反应强化',
    baseCost: 3,
    baseRange: 3,
    targetPattern: 'lob_cross',
    dependencies: [{ id: 'mathanalysis', weight: 0.3 }],
    shortTip: '抛投十字范围药剂（按 [R] 切冰/火）：制冷造冰面+缓速断招；加热造灼热格+融冰成水！',
    upgrade37Tip: 'GPA≥3.7：十字范围威力增强，制冷附带冻结眩晕，加热使目标额外易击退。',
  },
  {
    id: 'programming',
    hotkey: 6,
    name: '程序设计',
    short: '程设',
    dept: 'info',
    credits: 3,
    icon: '⌘',
    color: '#4e67a8',
    skillName: '逻辑防火墙',
    upgrade37Name: '3.7 异步零耗时',
    baseCost: 2,
    baseRange: 0,
    targetPattern: 'self',
    dependencies: [
      { id: 'linearalgebra', weight: 0.45 },
      { id: 'mathanalysis', weight: 0.15 },
    ],
    shortTip: '展开 2 回合免疫护盾，完全抵挡伤害与掉 GPA，并反伤近身膜拜！',
    upgrade37Tip: 'GPA≥3.7：每 3 回合可触发 1 次不消耗回合的「异步瞬发防火墙」！',
  },
  {
    id: 'biology',
    hotkey: 7,
    name: '生物实验安全',
    short: '生安',
    dept: 'bio',
    credits: 2,
    icon: '☣',
    color: '#5fa343',
    skillName: '菌落扩散',
    upgrade37Name: '3.7 强效胞子',
    baseCost: 3,
    baseRange: 3,
    targetPattern: 'lob_bio',
    dependencies: [{ id: 'chemistry', weight: 0.5 }],
    shortTip: '投掷十字菌落区，使膜中毒持续掉血；中毒的膜贴近同伴时会自动传染扩散！',
    upgrade37Tip: 'GPA≥3.7：菌落持续更久且中毒伤害大幅提高。',
  },
  {
    id: 'novel',
    hotkey: 8,
    name: '摸鱼小说',
    short: '小说',
    dept: 'shaopin',
    credits: 2,
    icon: '📖',
    color: '#c9883e',
    skillName: '翻页回神',
    upgrade37Name: '3.7 速读摸鱼',
    baseCost: 0,
    baseRange: 0,
    targetPattern: 'self',
    dependencies: [],
    shortTip: '0 消耗瞬间恢复精神力与心态值（温馨提示：总 GPA 越高，摸鱼爽感略微下降！）。',
    upgrade37Tip: 'GPA≥3.7：额外驱散不良状态并附带 1 回合轻步疾走。',
  },
];

export const SUBJECT_MAP: Record<SubjectId, SubjectSpec> = Object.fromEntries(
  SUBJECTS.map((s) => [s.id, s]),
) as Record<SubjectId, SubjectSpec>;

export const CLASS_LEVELS: ClassLevelSpec[] = [
  {
    index: 0,
    id: 'lvl_1_lake',
    title: '第 1 节 · 早八力学课',
    courseName: '力学与湖畔实验',
    subjectId: 'mechanics',
    subtitle: '从晨光宿舍惊醒！骑车或巧用推拉落水，赶往浮翠湖心亭讲台签到',
    startMapId: 'dorm_courtyard',
    startPos: { x: 3, y: 8 },
    targetMapId: 'emerald_lake',
    targetPos: { x: 12, y: 9 },
    targetLabel: '浮翠湖畔花园 · 湖心亭讲台',
    turnBudget: 42,
    rewardXp: 120,
  },
  {
    index: 1,
    id: 'lvl_2_math',
    title: '第 2 节 · 数学分析大课',
    courseName: '数学分析与几何拓扑',
    subjectId: 'mathanalysis',
    subtitle: '跨过北虹桥进入星环数理广场，善用立柱撞墙与矩阵转置突破讲台',
    startMapId: 'emerald_lake',
    startPos: { x: 12, y: 9 },
    targetMapId: 'math_plaza',
    targetPos: { x: 12, y: 4 },
    targetLabel: '星环数理广场 · 坐标系大讲台',
    turnBudget: 46,
    rewardXp: 130,
  },
  {
    index: 2,
    id: 'lvl_3_alchemy',
    title: '第 3 节 · 冰火炼金实验',
    courseName: '无机化学与电磁传导',
    subjectId: 'chemistry',
    subtitle: '闯入炼金实验迷宫！推动刚体箱踩下机关开门，利用冰面滑行与融冰导电抵达实验台',
    startMapId: 'math_plaza',
    startPos: { x: 12, y: 4 },
    targetMapId: 'alchemy_maze',
    targetPos: { x: 21, y: 9 },
    targetLabel: '炼金实验迷宫 · 反应堆讲台',
    turnBudget: 52,
    rewardXp: 140,
  },
  {
    index: 3,
    id: 'lvl_4_sakura',
    title: '第 4 节 · 樱花程设上机课',
    courseName: '程序设计思维',
    subjectId: 'programming',
    subtitle: '穿行樱花钟楼学院与疾风跑道，提防二步疾风膜突袭，前往机房讲台打卡',
    startMapId: 'alchemy_maze',
    startPos: { x: 21, y: 9 },
    targetMapId: 'sakura_tower',
    targetPos: { x: 19, y: 4 },
    targetLabel: '樱花钟楼学院 · 钟楼机房讲台',
    turnBudget: 48,
    rewardXp: 150,
  },
  {
    index: 4,
    id: 'lvl_5_final',
    title: '第 5 节 · 苍穹全科总评',
    courseName: '综合战术与 GPA 终审',
    subjectId: 'linearalgebra',
    subtitle: '踏入苍穹大讲堂！在日落前破解少院全科 4.3 巨佬膜的阵势，登上终极讲台！',
    startMapId: 'sakura_tower',
    startPos: { x: 19, y: 4 },
    targetMapId: 'grand_hall',
    targetPos: { x: 20, y: 9 },
    targetLabel: '苍穹大讲堂 · 殿堂终极讲台',
    turnBudget: 56,
    rewardXp: 180,
  },
];

export function calcWeightedGpa(subjectGpas: Record<SubjectId, number>): number {
  let num = 0;
  let den = 0;
  for (const sub of SUBJECTS) {
    const g = subjectGpas[sub.id] ?? 1.0;
    num += g * sub.credits;
    den += sub.credits;
  }
  return den > 0 ? Number((num / den).toFixed(2)) : 1.0;
}

export function calcLearningMultiplier(
  subjectId: SubjectId,
  playerDept: DeptId,
  subjectGpas: Record<SubjectId, number>,
): number {
  const sub = SUBJECT_MAP[subjectId];
  let mult = 1.0;
  if (playerDept === 'shaopin') {
    mult *= 1.22;
  } else if (sub.dept === playerDept) {
    mult *= DEPTS[playerDept].bonusSubjects.length === 1 ? 1.5 : 1.45;
  }

  if (sub.dependencies.length > 0) {
    let totalW = 0;
    let sum = 0;
    for (const dep of sub.dependencies) {
      const norm = Math.max(0, Math.min(1, ((subjectGpas[dep.id] ?? 1.0) - 1.0) / 3.3));
      sum += norm * dep.weight;
      totalW += dep.weight;
    }
    const ratio = totalW > 0 ? sum / totalW : 0.5;
    mult *= 0.65 + ratio * 0.6;
  }

  return Number(mult.toFixed(3));
}

export function calcSkillCost(subjectId: SubjectId, subjectGpa: number): number {
  const spec = SUBJECT_MAP[subjectId];
  if (spec.baseCost <= 0) return 0;
  if (subjectGpa >= 2.7) return Math.max(1, spec.baseCost - 1);
  return spec.baseCost;
}

export function calcSkillRange(subjectId: SubjectId, subjectGpa: number): number {
  const spec = SUBJECT_MAP[subjectId];
  if (spec.baseRange <= 0) return 0;
  return spec.baseRange + (subjectGpa >= 2.7 ? 1 : 0);
}

export function calcSkillDamageBonus(subjectGpa: number, weightedGpa: number, targetGpa?: number): number {
  const tierBonus = Math.round(((subjectGpa - 1.0) / 3.3) * 8);
  let mult = 1.0;
  if (targetGpa !== undefined) {
    const diff = weightedGpa - targetGpa;
    if (diff >= 1.0) mult = 1.25;
    else if (diff <= -1.3) mult = 0.72;
  }
  return Math.round((1 + tierBonus * 0.08) * mult * 100) / 100;
}

export function advanceSubjectProgress(
  subjectGpas: Record<SubjectId, number>,
  subjectProgress: Record<SubjectId, number>,
  subjectId: SubjectId,
  baseDelta: number,
  playerDept: DeptId,
): { leveledUp: boolean; oldGpa: number; newGpa: number; progress: number } {
  const oldGpa = snapGpa(subjectGpas[subjectId] ?? 1.0);
  const idx = gpaIndex(oldGpa);
  if (idx >= GPA_VALUES.length - 1) {
    subjectGpas[subjectId] = 4.3;
    subjectProgress[subjectId] = 100;
    return { leveledUp: false, oldGpa: 4.3, newGpa: 4.3, progress: 100 };
  }

  const mult = calcLearningMultiplier(subjectId, playerDept, subjectGpas);
  const tierFactor = 1 / (1 + idx * 0.12);
  let prog = (subjectProgress[subjectId] ?? 0) + baseDelta * mult * tierFactor;
  let curIdx = idx;
  let leveledUp = false;

  while (prog >= 100 && curIdx < GPA_VALUES.length - 1) {
    prog -= 100;
    curIdx++;
    leveledUp = true;
  }
  if (curIdx >= GPA_VALUES.length - 1) prog = 100;

  const newGpa = GPA_VALUES[curIdx];
  subjectGpas[subjectId] = newGpa;
  subjectProgress[subjectId] = Number(Math.min(100, prog).toFixed(1));
  return { leveledUp, oldGpa, newGpa, progress: subjectProgress[subjectId] };
}

export function dropSubjectGpa(
  subjectGpas: Record<SubjectId, number>,
  preferredSubjectId?: SubjectId,
): { subjectId: SubjectId; oldGpa: number; newGpa: number; dropped: boolean } {
  let chosen: SubjectId | null =
    preferredSubjectId && (subjectGpas[preferredSubjectId] ?? 1.0) > 1.0
      ? preferredSubjectId
      : null;

  if (!chosen) {
    let best = 1.0;
    for (const s of SUBJECTS) {
      if (s.id === 'novel') continue;
      const g = subjectGpas[s.id] ?? 1.0;
      if (g > best) {
        best = g;
        chosen = s.id;
      }
    }
  }

  if (!chosen) {
    return { subjectId: preferredSubjectId ?? 'mathanalysis', oldGpa: 1.0, newGpa: 1.0, dropped: false };
  }

  const oldGpa = snapGpa(subjectGpas[chosen]);
  const idx = gpaIndex(oldGpa);
  const newGpa = GPA_VALUES[Math.max(0, idx - 1)];
  subjectGpas[chosen] = newGpa;
  return { subjectId: chosen, oldGpa, newGpa, dropped: newGpa < oldGpa };
}
