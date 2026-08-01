/** 三维矩阵：品类 × 市场 → 钩子；受众为第三维。 */

export type CreativeGenre = 'hypercasual' | 'casual' | 'midcore_slg' | 'hardcore';
export type CreativeMarket = 'na' | 'jpkr' | 'sea' | 'mena';
export type CreativeAudience = 'mass' | 'core' | 'competitor_return' | 'lapsed';
export type CreativeGesture = 'any' | 'tap' | 'swipe' | 'drag';

export const GENRE_LABELS: Record<CreativeGenre, string> = {
  hypercasual: '超休闲',
  casual: '休闲',
  midcore_slg: '中度(SLG)',
  hardcore: '重度(RPG/FPS)',
};

export const MARKET_LABELS: Record<CreativeMarket, string> = {
  na: '北美',
  jpkr: '日韩',
  sea: '东南亚',
  mena: '中东',
};

export const AUDIENCE_LABELS: Record<CreativeAudience, string> = {
  mass: '泛量获客',
  core: '品类核心',
  competitor_return: '竞品回流',
  lapsed: '老玩家召回',
};

export const GESTURE_LABELS: Record<CreativeGesture, string> = {
  any: '不限',
  tap: 'tap',
  swipe: 'swipe',
  drag: 'drag',
};

export const GENRE_ORDER: CreativeGenre[] = [
  'hypercasual',
  'casual',
  'midcore_slg',
  'hardcore',
];

export const MARKET_ORDER: CreativeMarket[] = ['na', 'jpkr', 'sea', 'mena'];

export interface MatrixCellDef {
  hook: string;
  /** 同格「换一批」时使用的备选钩子 */
  variants: string[];
}

/** 文档三维矩阵格内容（品类列 × 市场行） */
export const CREATIVE_MATRIX: Record<
  CreativeMarket,
  Record<CreativeGenre, MatrixCellDef>
> = {
  na: {
    hypercasual: { hook: '跑酷/割草', variants: ['一镜到底跑酷', '清屏割草爽感', '障碍闪避冲刺'] },
    casual: { hook: '三消+X', variants: ['三消连锁爆炸', '三消+收集', '三消+建造'] },
    midcore_slg: { hook: '副玩法引流', variants: ['跑酷锚定建造', '割草锚定布阵', '塔防微决策'] },
    hardcore: { hook: '角色展示', variants: ['英雄登场特写', '技能连招预览', 'Boss 反杀瞬间'] },
  },
  jpkr: {
    hypercasual: { hook: '合成/养成', variants: ['二合进化', '养成进度条暴涨', '合成出稀有'] },
    casual: { hook: '换装/装修', variants: ['一键换装对比', '房间装修前后', '时装走秀'] },
    midcore_slg: { hook: '策略布阵', variants: ['三选一布阵', '克制关系秒懂', '以少胜多'] },
    hardcore: { hook: '抽卡演示', variants: ['十连高潮', 'UP 角色亮相', '碎片合成觉醒'] },
  },
  sea: {
    hypercasual: { hook: '即时反馈', variants: ['点击即爆奖励', '连击倍增', '金币雨'] },
    casual: { hook: '社交掠夺', variants: ['偷好友资源', '排行榜反超', '公会抢旗'] },
    midcore_slg: { hook: '快速建造', variants: ['10 秒建城', '一键升级爆兵', '城墙瞬间完工'] },
    hardcore: { hook: '装备收集', variants: ['击杀掉装', '金色装备拾取', '套装激活'] },
  },
  mena: {
    hypercasual: { hook: '简单操作', variants: ['单指通关', '自动战斗+一次点击', '零教学关卡'] },
    casual: { hook: '资源管理', variants: ['资源周转闭环', '仓储爆满决策', '生产队列加速'] },
    midcore_slg: { hook: '联盟对战', variants: ['集结冲锋', '联盟互助瞬间', '城战占领'] },
    hardcore: { hook: '角色养成', variants: ['战力飙升动画', '突破境界', '羁绊激活'] },
  },
};

export type RankedHook = {
  hook: string;
  /** 0–100，相对当前品类×市场的推荐度 */
  score: number;
};

/** 矩阵内全部钩子（去重，顺序稳定） */
export function listAllCreativeHooks(): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const market of MARKET_ORDER) {
    for (const genre of GENRE_ORDER) {
      const cell = CREATIVE_MATRIX[market][genre];
      for (const h of [cell.hook, ...cell.variants]) {
        if (!seen.has(h)) {
          seen.add(h);
          out.push(h);
        }
      }
    }
  }
  return out;
}

/**
 * 全量钩子按当前品类×市场推荐度降序。
 * 打分：本格主钩子 100；本格备选 90/85/80；同品类其他市场主钩 70；
 * 同品类备选 55；同市场其他品类主钩 45；同市场备选 35；其余 20。
 */
export function rankHooksForContext(
  market: CreativeMarket,
  genre: CreativeGenre,
): RankedHook[] {
  const scores = new Map<string, number>();
  const bump = (hook: string, score: number) => {
    const prev = scores.get(hook) ?? 0;
    if (score > prev) scores.set(hook, score);
  };

  for (const h of listAllCreativeHooks()) {
    bump(h, 20);
  }

  for (const m of MARKET_ORDER) {
    for (const g of GENRE_ORDER) {
      const cell = CREATIVE_MATRIX[m][g];
      const sameGenre = g === genre;
      const sameMarket = m === market;
      const exact = sameGenre && sameMarket;

      if (exact) {
        bump(cell.hook, 100);
        cell.variants.forEach((v, i) => bump(v, Math.max(80, 90 - i * 5)));
        continue;
      }
      if (sameGenre) {
        bump(cell.hook, 70);
        cell.variants.forEach((v) => bump(v, 55));
        continue;
      }
      if (sameMarket) {
        bump(cell.hook, 45);
        cell.variants.forEach((v) => bump(v, 35));
      }
    }
  }

  return [...scores.entries()]
    .map(([hook, score]) => ({ hook, score }))
    .sort((a, b) => b.score - a.score || a.hook.localeCompare(b.hook, 'zh'));
}

export const DEFAULT_TRACKING_EVENTS: { timing: string; event: string }[] = [
  { timing: '加载的时候', event: 'LOADING' },
  { timing: '加载完毕', event: 'LOADED' },
  { timing: '加载后显示', event: 'DISPLAYED' },
  { timing: '开始移动时', event: 'CHALLENGE_STARTED' },
  { timing: '25 进度', event: 'CHALLENGE_PASS_25' },
  { timing: '50 进度', event: 'CHALLENGE_PASS_50' },
  { timing: '100 完成进度', event: 'CHALLENGE_SOLVED' },
  { timing: '用户点击下载按钮', event: 'CTA_CLICKED' },
  { timing: '点击 continue 按钮', event: 'ENDCARD_SHOWN' },
];
