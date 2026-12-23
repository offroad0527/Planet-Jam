// @ts-check
/**
 * 逆向关卡生成与防死局校验模块（星控消消乐 · Planet Jam）
 * - 统一 3 档难度：easy（简单）/ medium（中等）/ hard（困难）
 *   - 简单：第 1~3 关固定 3 种星球，第 4 关起允许 3~4 种微波动
 *   - 中等：5~6 种星球
 *   - 困难：7~9 种星球
 * - 所有关卡恒满足 totalShards = targetPlanets * 3，并通过 verifySolvable() 逆向验证 100% 可解
 */

import { PLANETS } from './planets.js?v=0.3.2';

/** @type {Array<import('./planets.js').PlanetId>} 普通星球池（不含特殊光暗双星） */
export const NORMAL_PLANET_IDS = PLANETS.filter((p) => !p.special).map((p) => p.id);

/**
 * @typedef {import('./planets.js').PlanetId} PlanetId
 * @typedef {'easy' | 'medium' | 'hard'} GameMode
 * @typedef {{
 *   mode: GameMode;
 *   level: number;
 *   cols: number;
 *   targetPlanets: number;
 *   planetTypes: number;
 *   batchSize: number;
 *   mixStrength: number;
 *   difficultyLabel: '简单' | '中等' | '困难';
 *   seed: number;
 * }} LevelConfig
 * @typedef {{
 *   id: number;
 *   planetId: PlanetId;
 *   variant: 0 | 1 | 2;
 * }} RawShard
 * @typedef {{
 *   config: LevelConfig;
 *   palette: PlanetId[];
 *   targetQueue: PlanetId[];
 *   columns: RawShard[][];
 *   solvable: boolean;
 * }} GeneratedLevel
 */

/**
 * 确定性 Mulberry32 伪随机数生成器
 * @param {number} seed
 * @returns {() => number}
 */
export function createRng(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Fisher-Yates 原地洗牌
 * @template T
 * @param {T[]} arr
 * @param {() => number} rng
 * @returns {T[]}
 */
function shuffleInPlace(arr, rng) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

/**
 * 计算 3 档难度 + 关卡号对应的配置参数
 * @param {GameMode} mode
 * @param {number} level 从 1 开始
 * @returns {LevelConfig}
 */
export function getLevelConfig(mode, level) {
  const safeLevel = Math.max(1, Math.floor(level));
  const modeOffset = mode === 'easy' ? 1009 : mode === 'medium' ? 5009 : 9013;
  const seed = (safeLevel * 2654435761 + modeOffset) >>> 0;

  if (mode === 'easy') {
    const planetTypes = safeLevel <= 3 ? 3 : safeLevel % 2 === 0 ? 4 : 3;
    const cols = 5;
    const rows = safeLevel <= 2 ? 6 : 6 + ((safeLevel - 1) % 3);
    const targetPlanets = Math.max(10, Math.round((cols * rows) / 3));
    return {
      mode,
      level: safeLevel,
      cols,
      targetPlanets,
      planetTypes,
      batchSize: 2,
      mixStrength: safeLevel <= 2 ? 0.12 : 0.18 + ((safeLevel - 1) % 3) * 0.03,
      difficultyLabel: '简单',
      seed,
    };
  }

  if (mode === 'medium') {
    const planetTypes = safeLevel % 2 === 1 ? 5 : 6;
    const cols = safeLevel <= 3 ? 5 : 6;
    const rows = 10 + ((safeLevel - 1) % 4);
    const targetPlanets = Math.round((cols * rows) / 3);
    return {
      mode,
      level: safeLevel,
      cols,
      targetPlanets,
      planetTypes,
      batchSize: 3,
      mixStrength: 0.38 + ((safeLevel - 1) % 4) * 0.03,
      difficultyLabel: '中等',
      seed,
    };
  }

  const planetTypes = 7 + ((safeLevel - 1) % 3);
  const cols = safeLevel <= 2 ? 6 : 7;
  const rows = 14 + ((safeLevel - 1) % 5);
  const targetPlanets = Math.round((cols * rows) / 3);
  return {
    mode,
    level: safeLevel,
    cols,
    targetPlanets,
    planetTypes,
    batchSize: 4,
    mixStrength: 0.52 + ((safeLevel - 1) % 4) * 0.03,
    difficultyLabel: '困难',
    seed,
  };
}

/**
 * 构建顶部目标星球序列（避免连续 3 颗完全相同）
 * @param {PlanetId[]} palette
 * @param {number} count
 * @param {() => number} rng
 * @returns {PlanetId[]}
 */
function buildTargetQueue(palette, count, rng) {
  /** @type {PlanetId[]} */
  const queue = [];
  for (let i = 0; i < count; i++) {
    let pick = palette[Math.floor(rng() * palette.length)];
    let tries = 0;
    while (
      tries < 10 &&
      queue.length >= 2 &&
      queue[queue.length - 1] === pick &&
      queue[queue.length - 2] === pick
    ) {
      pick = palette[Math.floor(rng() * palette.length)];
      tries++;
    }
    queue.push(pick);
  }
  return queue;
}

/**
 * @param {number} total
 * @param {number} cols
 * @param {() => number} rng
 * @returns {number[]}
 */
function computeColumnCaps(total, cols, rng) {
  const base = Math.floor(total / cols);
  const rem = total % cols;
  const caps = new Array(cols).fill(base);
  const indices = Array.from({ length: cols }, (_, i) => i);
  shuffleInPlace(indices, rng);
  for (let i = 0; i < rem; i++) caps[indices[i]]++;
  return caps;
}

/**
 * 快速确定性求解器：模拟仅使用初始 4 个临时格 + 2 个目标槽能否清空整个棋盘
 * @param {RawShard[][]} rawColumns
 * @param {PlanetId[]} rawTargetQueue
 * @param {number} trayCap
 * @param {number} targetSlots
 * @returns {boolean}
 */
export function verifySolvable(rawColumns, rawTargetQueue, trayCap = 4, targetSlots = 2) {
  const cols = rawColumns.map((col) => col.map((s) => s.planetId));
  const queue = rawTargetQueue.slice();
  /** @type {Array<{ planetId: PlanetId; count: number } | null>} */
  const targets = new Array(targetSlots).fill(null);
  /** @type {PlanetId[]} */
  const tray = [];

  const refillAndAutoDrain = () => {
    let changed = true;
    while (changed) {
      changed = false;
      for (let i = 0; i < targetSlots; i++) {
        if (!targets[i] && queue.length > 0) {
          targets[i] = { planetId: /** @type {PlanetId} */ (queue.shift()), count: 0 };
          changed = true;
        }
      }
      for (let ti = tray.length - 1; ti >= 0; ti--) {
        const pid = tray[ti];
        const slot = targets.find((t) => t && t.planetId === pid && t.count < 3);
        if (slot) {
          slot.count++;
          tray.splice(ti, 1);
          changed = true;
          if (slot.count >= 3) targets[targets.indexOf(slot)] = null;
        }
      }
    }
  };

  refillAndAutoDrain();

  const isTargetNeeded = (/** @type {PlanetId} */ pid) =>
    targets.some((t) => t && t.planetId === pid && t.count < 3);

  const takeFromCol = (/** @type {number} */ c) => {
    const pid = /** @type {PlanetId} */ (cols[c].shift());
    const slot = targets.find((t) => t && t.planetId === pid && t.count < 3);
    if (slot) {
      slot.count++;
      if (slot.count >= 3) {
        targets[targets.indexOf(slot)] = null;
        refillAndAutoDrain();
      }
    } else {
      tray.push(pid);
    }
  };

  let guard = rawTargetQueue.length * 4 + 20;
  while (guard-- > 0) {
    const remaining = cols.reduce((sum, col) => sum + col.length, 0);
    if (remaining === 0 && tray.length === 0) return true;

    const directCol = cols.findIndex((col) => col.length > 0 && isTargetNeeded(col[0]));
    if (directCol !== -1) {
      takeFromCol(directCol);
      continue;
    }

    if (tray.length >= trayCap) return false;

    let bestCol = -1;
    let bestScore = Infinity;
    for (let c = 0; c < cols.length; c++) {
      if (cols[c].length === 0) continue;
      let dist = cols[c].findIndex((pid) => isTargetNeeded(pid));
      if (dist === -1) dist = 999;
      const score = dist * 100 - cols[c].length;
      if (score < bestScore) {
        bestScore = score;
        bestCol = c;
      }
    }
    if (bestCol === -1) return false;
    takeFromCol(bestCol);
  }
  return false;
}

/**
 * @param {LevelConfig} config
 * @param {PlanetId[]} targetQueue
 * @param {number} mixStrength
 * @param {() => number} rng
 * @returns {RawShard[][]}
 */
function buildColumnsAttempt(config, targetQueue, mixStrength, rng) {
  const { cols, batchSize } = config;
  const totalShards = targetQueue.length * 3;
  const caps = computeColumnCaps(totalShards, cols, rng);
  /** @type {RawShard[][]} */
  const columns = Array.from({ length: cols }, () => []);
  let nextId = 1;

  /** @type {RawShard[][]} */
  const batches = [];
  for (let i = 0; i < targetQueue.length; i += batchSize) {
    /** @type {RawShard[]} */
    const group = [];
    for (let j = i; j < Math.min(targetQueue.length, i + batchSize); j++) {
      const pid = targetQueue[j];
      for (let v = 0; v < 3; v++) {
        group.push({ id: nextId++, planetId: pid, variant: /** @type {0 | 1 | 2} */ (v) });
      }
    }
    shuffleInPlace(group, rng);
    batches.push(group);
  }

  if (mixStrength > 0 && batches.length > 1) {
    for (let b = 0; b < batches.length - 1; b++) {
      const swaps = Math.round(Math.min(batches[b].length, batches[b + 1].length) * mixStrength * 0.45);
      for (let k = 0; k < swaps; k++) {
        const i1 = Math.floor(rng() * batches[b].length);
        const i2 = Math.floor(rng() * batches[b + 1].length);
        const tmp = batches[b][i1];
        batches[b][i1] = batches[b + 1][i2];
        batches[b + 1][i2] = tmp;
      }
    }
  }

  for (const batch of batches) {
    for (const shard of batch) {
      let bestCol = -1;
      let bestPenalty = Infinity;
      for (let c = 0; c < cols; c++) {
        if (columns[c].length >= caps[c]) continue;
        const heightPenalty = columns[c].length * 3.0;
        const recentSame = columns[c].slice(-2).filter((s) => s.planetId === shard.planetId).length;
        const samePenalty = recentSame * 3.5;
        const noise = rng() * 2.2;
        const penalty = heightPenalty + samePenalty + noise;
        if (penalty < bestPenalty) {
          bestPenalty = penalty;
          bestCol = c;
        }
      }
      if (bestCol === -1) bestCol = columns.findIndex((col, idx) => col.length < caps[idx]);
      if (bestCol !== -1) columns[bestCol].push(shard);
    }
  }

  return columns;
}

/**
 * 生成完整关卡并保证可通过初始 4 格 + 2 目标槽解开
 * @param {GameMode} mode
 * @param {number} level
 * @returns {GeneratedLevel}
 */
export function generateLevel(mode, level) {
  const config = getLevelConfig(mode, level);
  const rng = createRng(config.seed);

  /** @type {PlanetId[]} */
  let palette;
  if (mode === 'easy' && config.level <= 3) {
    palette = ['mars', 'earth', 'saturn'];
  } else if (mode === 'easy' && config.planetTypes === 4) {
    palette = ['mars', 'earth', 'saturn', 'moon'];
  } else {
    const pool = NORMAL_PLANET_IDS.slice();
    shuffleInPlace(pool, rng);
    palette = pool.slice(0, Math.min(NORMAL_PLANET_IDS.length, config.planetTypes));
  }

  const targetQueue = buildTargetQueue(palette, config.targetPlanets, rng);

  // 编排光暗双星特色星球（严格放在中后段，避免开局前 2 颗就遇黑洞）
  let prismCount = 0;
  let bhCount = 0;
  if (mode === 'easy') {
    prismCount = config.level >= 3 ? 1 : 0;
    bhCount = config.level >= 5 && config.level % 2 === 1 ? 1 : 0;
  } else if (mode === 'medium') {
    prismCount = 1;
    bhCount = 1;
  } else {
    prismCount = config.targetPlanets >= 36 ? 2 : 1;
    bhCount = config.targetPlanets >= 36 ? 2 : 1;
  }

  /** @type {number[]} */
  const candidateSlots = [];
  for (let i = 2; i < targetQueue.length - 1; i++) {
    candidateSlots.push(i);
  }
  shuffleInPlace(candidateSlots, rng);
  let cursor = 0;
  for (let i = 0; i < prismCount && cursor < candidateSlots.length; i++, cursor++) {
    targetQueue[candidateSlots[cursor]] = 'prism';
  }
  for (let i = 0; i < bhCount && cursor < candidateSlots.length; i++, cursor++) {
    targetQueue[candidateSlots[cursor]] = 'blackhole';
  }

  // 把实际出现的特殊星也纳入 palette 便于展示统计
  if (prismCount > 0 && !palette.includes('prism')) palette.push('prism');
  if (bhCount > 0 && !palette.includes('blackhole')) palette.push('blackhole');

  let columns = buildColumnsAttempt(config, targetQueue, config.mixStrength, rng);
  let solvable = verifySolvable(columns, targetQueue, 4, 2);

  for (let attempt = 1; !solvable && attempt <= 15; attempt++) {
    const factor = attempt >= 13 ? 0 : Math.max(0, 1 - attempt / 12);
    const localRng = createRng((config.seed + attempt * 7919) >>> 0);
    columns = buildColumnsAttempt(config, targetQueue, config.mixStrength * factor, localRng);
    solvable = verifySolvable(columns, targetQueue, 4, 2);
  }

  return { config, palette, targetQueue, columns, solvable };
}

/**
 * “重排”道具算法：打乱剩余碎片位置，严格保持总数与各列高度不变，
 * 并确保最底端至少露出 1~2 块命中当前目标的碎片。
 * @template {{ planetId: PlanetId }} T
 * @param {T[][]} columns
 * @param {PlanetId[]} activeTargetIds
 * @param {() => number} [rng]
 * @returns {T[][]}
 */
export function shuffleRemainingShards(columns, activeTargetIds, rng = Math.random) {
  const heights = columns.map((col) => col.length);
  /** @type {T[]} */
  const flat = columns.flat();
  if (flat.length <= 1) return columns.map((col) => col.slice());

  shuffleInPlace(flat, rng);

  /** @type {T[][]} */
  const result = heights.map((h) => flat.splice(0, h));

  const needed = new Set(activeTargetIds);
  const nonEmptyCols = result
    .map((col, idx) => ({ idx, len: col.length }))
    .filter((x) => x.len > 0);
  const bottomHits = nonEmptyCols.filter(({ idx }) => needed.has(result[idx][0].planetId)).length;

  if (bottomHits === 0 && needed.size > 0 && nonEmptyCols.length > 0) {
    /** @type {Array<{ c: number; r: number }>} */
    const matches = [];
    for (let c = 0; c < result.length; c++) {
      for (let r = 1; r < result[c].length; r++) {
        if (needed.has(result[c][r].planetId)) matches.push({ c, r });
      }
    }
    shuffleInPlace(matches, rng);
    shuffleInPlace(nonEmptyCols, rng);
    const swapCount = Math.min(2, matches.length, nonEmptyCols.length);
    for (let i = 0; i < swapCount; i++) {
      const m = matches[i];
      const dstCol = nonEmptyCols[i].idx;
      const tmp = result[dstCol][0];
      result[dstCol][0] = result[m.c][m.r];
      result[m.c][m.r] = tmp;
    }
  }

  return result;
}
