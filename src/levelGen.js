// @ts-check
/**
 * 单线 5/10 关递进关卡生成器（星控消消乐 · Planet Jam v3.1.0 旋转星球抓万物版）
 * - 彻底取消简单/中等/困难分栏，采用唯一单线通天航线：
 *   - 第 1~4 关：纯抓取入门（0 迷雾，4~6 种普通物品 + 1 组 ⏳沙漏，18~33 件）
 *   - 第 5 关：迷雾 + ⛰️大山首秀（1 团迷雾，2 组大山 + 1 组沙漏，39 件）
 *   - 第 6~9 关：逐步加入 🚀火箭与第 2 团迷雾（42~54 件）
 *   - 第 10 关（每 10 关超难关）：11 种物品 66 件 + 2 团较快再生迷雾（18s）
 * - 每种物品总数严格为 3 的倍数！
 */

import { NORMAL_ITEM_IDS, PLANETS } from './planets.js?v=3.1.0';

/**
 * @typedef {import('./planets.js').PlanetId} PlanetId
 * @typedef {import('./planets.js').ItemId} ItemId
 * @typedef {{
 *   uid: number;
 *   itemId: ItemId;
 *   // 相对星球中心的归一化极坐标偏移（本地坐标系，随星球一起旋转！）
 *   lx: number;
 *   ly: number;
 *   vx: number;
 *   vy: number;
 *   vRot: number;
 *   layer: number;    // 0=底层, 越大越靠上层
 *   rot: number;      // 物品自身微倾角
 *   scale: number;
 *   alive: boolean;
 *   shakeTime: number;
 * }} PlanetItem
 * @typedef {{
 *   id: number;
 *   lx: number;       // 迷雾相对星球中心本地坐标
 *   ly: number;
 *   radiusNorm: number;
 *   driftPhase: number;
 *   active: boolean;
 * }} FogCloud
 * @typedef {{
 *   level: number;
 *   targetPlanetId: PlanetId;
 *   isBoss: boolean;
 *   isMilestone: boolean;
 *   timeLimit: number;
 *   fogCount: number;
 *   fogRespawnSec: number;
 *   spinSpeed: number;
 *   totalItems: number;
 *   seed: number;
 *   tipText?: string;
 * }} LevelConfig
 * @typedef {{
 *   config: LevelConfig;
 *   items: PlanetItem[];
 *   fogs: FogCloud[];
 * }} GeneratedLevel
 */

/** @param {number} seed */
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
 * @template T
 * @param {T[]} arr
 * @param {() => number} rng
 */
function shuffle(arr, rng) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

/**
 * 单线闯关难度参数（每 5 关小提难，每 10 关超难关）
 * @param {number} level
 * @returns {LevelConfig}
 */
export function getLevelConfig(level) {
  const lv = Math.max(1, Math.floor(level));
  const targetPlanetId = PLANETS[(lv - 1) % PLANETS.length].id;
  const isBoss = lv % 10 === 0;
  const isMilestone = lv % 5 === 0 && !isBoss;
  const seed = (lv * 2654435761 + 7717) >>> 0;

  if (lv <= 4) {
    // 纯入门解压阶段：0 迷雾
    return {
      level: lv,
      targetPlanetId,
      isBoss: false,
      isMilestone: false,
      timeLimit: 90 + (lv - 1) * 15, // 90, 105, 120, 135s
      fogCount: 0,
      fogRespawnSec: 0,
      spinSpeed: 0.12 + (lv - 1) * 0.015,
      totalItems: 0, // 生成时回填
      seed,
      tipText: lv === 1 ? '点星球上的物品，3 个相同自动消除！' : undefined,
    };
  }

  if (lv === 5) {
    return {
      level: lv,
      targetPlanetId,
      isBoss: false,
      isMilestone: true,
      timeLimit: 150,
      fogCount: 1,
      fogRespawnSec: 24,
      spinSpeed: 0.17,
      totalItems: 0,
      seed,
      tipText: '✨ 星云迷雾出现！凑齐 3 座大山即可砸碎迷雾！',
    };
  }

  if (isBoss) {
    return {
      level: lv,
      targetPlanetId,
      isBoss: true,
      isMilestone: false,
      timeLimit: Math.min(240, 175 + Math.floor(lv / 10) * 10),
      fogCount: 2,
      fogRespawnSec: 18,
      spinSpeed: 0.24,
      totalItems: 0,
      seed,
      tipText: '🔥 超难星域关！善用 ⛰️大山 / ⏳沙漏 / 🚀火箭 破局！',
    };
  }

  const tier = Math.floor((lv - 1) / 5);
  return {
    level: lv,
    targetPlanetId,
    isBoss: false,
    isMilestone,
    timeLimit: Math.min(210, 145 + tier * 10),
    fogCount: lv >= 8 ? 2 : 1,
    fogRespawnSec: Math.max(19, 25 - tier),
    spinSpeed: Math.min(0.26, 0.16 + tier * 0.015),
    totalItems: 0,
    seed,
    tipText: lv === 6 ? '🚀 新技能：3 个火箭合体后可随时清走一组物品！' : undefined,
  };
}

/**
 * 在星球圆盘内生成分层散落坐标（底层略分散、上层适当错开，确保一眼看得出叠放层次又好抓）
 * @param {number} total
 * @param {() => number} rng
 * @returns {Array<{ lx: number; ly: number; layer: number; rot: number; scale: number }>}
 */
function scatterPositions(total, rng) {
  /** @type {Array<{ lx: number; ly: number; layer: number; rot: number; scale: number }>} */
  const out = [];
  const layerSize = total <= 24 ? 10 : total <= 42 ? 14 : 18;
  for (let i = 0; i < total; i++) {
    const layer = Math.floor(i / layerSize);
    // 黄金角螺旋打底 + 轻微随机抖动，避免堆成一坨死角
    const angle = i * 2.39996 + rng() * 0.45;
    const distBase = Math.sqrt(((i % layerSize) + 0.65) / layerSize);
    const maxR = layer === 0 ? 0.8 : layer === 1 ? 0.72 : 0.62;
    const r = Math.min(maxR, Math.max(0.14, distBase * maxR + (rng() - 0.5) * 0.08));
    out.push({
      lx: Math.cos(angle) * r,
      ly: Math.sin(angle) * r,
      layer,
      rot: (rng() - 0.5) * 0.42,
      scale: 0.94 + rng() * 0.12,
    });
  }
  return out;
}

/**
 * 生成完整关卡
 * @param {number} level
 * @returns {GeneratedLevel}
 */
export function generateLevel(level) {
  const config = getLevelConfig(level);
  const rng = createRng(config.seed);

  // 构建物品池（每种数量严格为 3 的倍数）
  /** @type {ItemId[]} */
  const pool = [];
  const normalPool = shuffle(NORMAL_ITEM_IDS.slice(), rng);

  /** @param {ItemId} id @param {number} sets */
  const addSets = (id, sets) => {
    for (let i = 0; i < sets * 3; i++) pool.push(id);
  };

  if (config.level === 1) {
    // 第 1 关：4 种普通(各1组=12) + 1 组沙漏(3) + 再加 1 组松树(3) = 18 件
    addSets(normalPool[0], 2);
    addSets(normalPool[1], 1);
    addSets(normalPool[2], 1);
    addSets(normalPool[3], 1);
    addSets('hourglass', 1);
  } else if (config.level <= 4) {
    const kindCount = config.level === 2 ? 4 : config.level === 3 ? 5 : 6;
    for (let i = 0; i < kindCount; i++) {
      addSets(normalPool[i], i < 2 ? 2 : 1);
    }
    addSets('hourglass', 1);
  } else if (config.level === 5) {
    // 第 5 关：迷雾 + 大山首秀（放 2 组大山确保有得用！）
    for (let i = 0; i < 6; i++) addSets(normalPool[i], i < 2 ? 2 : 1);
    addSets('mountain', 2);
    addSets('hourglass', 1);
  } else if (config.isBoss) {
    // 每 10 关超难大关：60~66 件，厚堆叠
    const extra = Math.min(2, Math.floor(config.level / 20));
    for (let i = 0; i < 10; i++) addSets(normalPool[i % normalPool.length], i < 4 + extra ? 2 : 1);
    addSets('mountain', 2);
    addSets('hourglass', 1);
    addSets('rocket', 2);
  } else {
    const normalKinds = Math.min(10, 6 + Math.floor((config.level - 5) / 2));
    for (let i = 0; i < normalKinds; i++) addSets(normalPool[i % normalPool.length], i < 3 ? 2 : 1);
    addSets('mountain', 2);
    addSets('hourglass', 1);
    addSets('rocket', 1);
  }

  shuffle(pool, rng);
  config.totalItems = pool.length;

  const spots = scatterPositions(pool.length, rng);
  /** @type {PlanetItem[]} */
  const items = pool.map((itemId, idx) => ({
    uid: idx + 1,
    itemId,
    lx: spots[idx].lx,
    ly: spots[idx].ly,
    vx: 0,
    vy: 0,
    vRot: 0,
    layer: spots[idx].layer,
    rot: spots[idx].rot,
    scale: spots[idx].scale,
    alive: true,
    shakeTime: 0,
  }));

  // 迷雾团（第 5 关起）
  /** @type {FogCloud[]} */
  const fogs = [];
  for (let i = 0; i < config.fogCount; i++) {
    const a = i * Math.PI + 0.5 + rng() * 0.6;
    const d = config.fogCount === 1 ? 0.34 : 0.42;
    fogs.push({
      id: i + 1,
      lx: Math.cos(a) * d,
      ly: Math.sin(a) * d,
      radiusNorm: 0.34,
      driftPhase: rng() * Math.PI * 2,
      active: true,
    });
  }

  return { config, items, fogs };
}
