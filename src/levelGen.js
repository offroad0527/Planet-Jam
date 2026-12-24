// @ts-check
/**
 * 50 关银河远征 + 4 套穿插星域玩法生成器（星控消消乐 · Planet Jam v5.0.0）
 * - 第 1~25 关：太阳系巡航（10 颗经典 3D 天体）
 * - 第 26~50 关：银河深空远征（10 颗新 3D 天体，第 50 关终极银河核心）
 * - 优雅舒缓旋转速度（0.09~0.14 rad/s）+ 大/中/小真实比例与质量
 */

import { GALAXY_PLANETS, ITEM_MAP, SECTOR_ITEMS, SOLAR_PLANETS } from './planets.js?v=5.0.0';

/**
 * @typedef {import('./planets.js').PlanetId} PlanetId
 * @typedef {import('./planets.js').ItemId} ItemId
 * @typedef {import('./planets.js').SkillKind} SkillKind
 * @typedef {'nebula' | 'arctic' | 'scifi' | 'chain' | 'mixed'} SectorKey
 * @typedef {{
 *   uid: number;
 *   itemId: ItemId;
 *   sizeMult: number;
 *   mass: number;
 *   x: number;
 *   y: number;
 *   vx: number;
 *   vy: number;
 *   layer: number;
 *   rot: number;
 *   vRot: number;
 *   scale: number;
 *   alive: boolean;
 *   shakeTime: number;
 *   frozen: boolean;
 *   mystery: boolean;
 *   shakeHits: number;
 *   pairId: number;
 *   unlockPop: number;
 * }} PlanetItem
 * @typedef {{
 *   id: number;
 *   lx: number;
 *   ly: number;
 *   radiusNorm: number;
 *   driftPhase: number;
 *   active: boolean;
 * }} FogCloud
 * @typedef {{
 *   introKey: string;
 *   iconItemId?: ItemId;
 *   iconPlanetId?: PlanetId;
 * }} IntroModalInfo
 * @typedef {{
 *   level: number;
 *   targetPlanetId: PlanetId;
 *   sectorKey: SectorKey;
 *   isBoss: boolean;
 *   isMilestone: boolean;
 *   timeLimit: number;
 *   fogCount: number;
 *   fogRespawnSec: number;
 *   iceCount: number;
 *   mysteryCount: number;
 *   chainPairs: number;
 *   layerCount: number;
 *   spinSpeed: number;
 *   skillSlots: [SkillKind, SkillKind, SkillKind];
 *   totalItems: number;
 *   seed: number;
 *   tipKey?: string;
 *   introModal?: IntroModalInfo;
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

/** @param {number} lv @returns {PlanetId} */
export function getPlanetForLevel(lv) {
  if (lv === 50) return 'milkyway';
  if (lv <= 25) return SOLAR_PLANETS[(lv - 1) % SOLAR_PLANETS.length].id;
  return GALAXY_PLANETS[(lv - 26) % GALAXY_PLANETS.length].id;
}

/**
 * 获取各关卡玩法套组、50 关舒缓旋转与难度曲线
 * @param {number} level
 * @returns {LevelConfig}
 */
export function getLevelConfig(level) {
  const lv = Math.max(1, Math.floor(level));
  const targetPlanetId = getPlanetForLevel(lv);
  const isBoss = lv % 10 === 0;
  const isMilestone = lv === 5 || lv === 6 || lv === 11 || lv === 15 || lv === 20 || lv === 26 || lv === 50 || (lv > 20 && lv % 5 === 0);
  const seed = (lv * 2654435761 + 9127) >>> 0;

  if (lv <= 4) {
    const timeMap = [0, 95, 110, 125, 135];
    const layerMap = [0, 2, 2, 3, 3];
    return {
      level: lv, targetPlanetId, sectorKey: 'nebula', isBoss: false, isMilestone: false,
      timeLimit: timeMap[lv], fogCount: 0, fogRespawnSec: 0, iceCount: 0, mysteryCount: 0, chainPairs: 0,
      layerCount: layerMap[lv], spinSpeed: 0.09 + (lv - 1) * 0.007,
      skillSlots: ['mountain', 'hourglass', 'rocket'], totalItems: 0, seed,
      tipKey: lv === 1 ? 'tipLv1' : undefined,
    };
  }

  if (lv === 5) {
    return {
      level: lv, targetPlanetId, sectorKey: 'nebula', isBoss: false, isMilestone: true,
      timeLimit: 150, fogCount: 1, fogRespawnSec: 22, iceCount: 0, mysteryCount: 0, chainPairs: 0,
      layerCount: 4, spinSpeed: 0.105, skillSlots: ['mountain', 'hourglass', 'rocket'], totalItems: 0, seed,
      introModal: { introKey: 'lv5', iconItemId: 'mountain' },
    };
  }

  if (lv >= 6 && lv <= 9) {
    const timeMap = [160, 168, 176, 185];
    return {
      level: lv, targetPlanetId, sectorKey: 'arctic', isBoss: false, isMilestone: lv === 6,
      timeLimit: timeMap[lv - 6],
      fogCount: lv >= 8 ? 1 : 0, fogRespawnSec: 23,
      iceCount: 8 + Math.min(4, lv - 6), mysteryCount: 0, chainPairs: 0,
      layerCount: 5, spinSpeed: 0.108 + (lv - 6) * 0.004,
      skillSlots: lv >= 8 ? ['fireball', 'mountain', 'hourglass'] : ['fireball', 'hourglass', 'rocket'],
      totalItems: 0, seed,
      introModal: lv === 6 ? { introKey: 'lv6', iconItemId: 'fireball' } : undefined,
    };
  }

  if (lv === 10) {
    return {
      level: lv, targetPlanetId, sectorKey: 'mixed', isBoss: true, isMilestone: false,
      timeLimit: 195, fogCount: 2, fogRespawnSec: 18, iceCount: 12, mysteryCount: 0, chainPairs: 0,
      layerCount: 6, spinSpeed: 0.125, skillSlots: ['mountain', 'fireball', 'hourglass'], totalItems: 0, seed,
      introModal: { introKey: 'lv10', iconItemId: 'hourglass' },
    };
  }

  if (lv >= 11 && lv <= 14) {
    const timeMap = [185, 192, 200, 208];
    return {
      level: lv, targetPlanetId, sectorKey: 'scifi', isBoss: false, isMilestone: lv === 11,
      timeLimit: timeMap[lv - 11],
      fogCount: 0, fogRespawnSec: 0, iceCount: 0, mysteryCount: 10 + (lv - 11), chainPairs: 0,
      layerCount: 6, spinSpeed: 0.112 + (lv - 11) * 0.004,
      skillSlots: ['bolt', 'hourglass', 'rocket'], totalItems: 0, seed,
      introModal: lv === 11 ? { introKey: 'lv11', iconItemId: 'bolt' } : undefined,
    };
  }

  if (lv === 15) {
    return {
      level: lv, targetPlanetId, sectorKey: 'mixed', isBoss: false, isMilestone: true,
      timeLimit: 205, fogCount: 0, fogRespawnSec: 0, iceCount: 10, mysteryCount: 10, chainPairs: 0,
      layerCount: 6, spinSpeed: 0.12, skillSlots: ['fireball', 'bolt', 'hourglass'], totalItems: 0, seed,
    };
  }

  if (lv >= 16 && lv <= 19) {
    const mode = lv % 3;
    return {
      level: lv, targetPlanetId, sectorKey: 'mixed', isBoss: false, isMilestone: false,
      timeLimit: 210 + (lv - 16) * 4,
      fogCount: mode === 0 ? 1 : 0, fogRespawnSec: 20,
      iceCount: mode === 1 ? 10 : 8, mysteryCount: mode === 2 ? 12 : 8, chainPairs: 0,
      layerCount: 6, spinSpeed: 0.122,
      skillSlots: mode === 0 ? ['mountain', 'fireball', 'hourglass'] : ['fireball', 'bolt', 'hourglass'],
      totalItems: 0, seed,
    };
  }

  if (lv === 20) {
    return {
      level: lv, targetPlanetId, sectorKey: 'chain', isBoss: true, isMilestone: true,
      timeLimit: 235, fogCount: 1, fogRespawnSec: 19, iceCount: 8, mysteryCount: 0, chainPairs: 6,
      layerCount: 6, spinSpeed: 0.13, skillSlots: ['bolt', 'mountain', 'hourglass'], totalItems: 0, seed,
      introModal: { introKey: 'lv20', iconItemId: 'bolt' },
    };
  }

  if (lv === 50) {
    return {
      level: 50, targetPlanetId: 'milkyway', sectorKey: 'mixed', isBoss: true, isMilestone: true,
      timeLimit: 270, fogCount: 2, fogRespawnSec: 18, iceCount: 10, mysteryCount: 10, chainPairs: 8,
      layerCount: 7, spinSpeed: 0.14, skillSlots: ['bolt', 'fireball', 'mountain'], totalItems: 0, seed,
      introModal: { introKey: 'lv50', iconPlanetId: 'milkyway' },
    };
  }

  // 第 21~49 关及后续：4 套玩法循环轮换，第 26 关弹银河深空启程弹窗
  const cycle = (lv - 21) % 4;
  const spin = Math.min(0.14, 0.115 + Math.floor((lv - 21) / 10) * 0.008);
  const introModal = lv === 26 ? { introKey: 'lv26', iconPlanetId: 'mercury' } : undefined;
  if (cycle === 0) {
    return {
      level: lv, targetPlanetId, sectorKey: 'nebula', isBoss, isMilestone,
      timeLimit: isBoss ? 255 : 235, fogCount: 2, fogRespawnSec: 18, iceCount: 0, mysteryCount: 8, chainPairs: 6,
      layerCount: 7, spinSpeed: spin, skillSlots: ['mountain', 'bolt', 'hourglass'], totalItems: 0, seed, introModal,
    };
  }
  if (cycle === 1) {
    return {
      level: lv, targetPlanetId, sectorKey: 'arctic', isBoss, isMilestone,
      timeLimit: isBoss ? 255 : 240, fogCount: 0, fogRespawnSec: 0, iceCount: 12, mysteryCount: 0, chainPairs: 6,
      layerCount: 7, spinSpeed: spin, skillSlots: ['fireball', 'bolt', 'hourglass'], totalItems: 0, seed, introModal,
    };
  }
  if (cycle === 2) {
    return {
      level: lv, targetPlanetId, sectorKey: 'scifi', isBoss, isMilestone,
      timeLimit: isBoss ? 255 : 240, fogCount: 1, fogRespawnSec: 19, iceCount: 8, mysteryCount: 12, chainPairs: 6,
      layerCount: 7, spinSpeed: spin, skillSlots: ['bolt', 'fireball', 'hourglass'], totalItems: 0, seed, introModal,
    };
  }
  return {
    level: lv, targetPlanetId, sectorKey: 'chain', isBoss, isMilestone,
    timeLimit: 255, fogCount: isBoss ? 2 : 1, fogRespawnSec: 18, iceCount: 8, mysteryCount: 8, chainPairs: isBoss ? 8 : 7,
    layerCount: 7, spinSpeed: spin, skillSlots: ['bolt', 'mountain', 'fireball'], totalItems: 0, seed, introModal,
  };
}

/**
 * 构建精确总数的物品池（严格为 3 的倍数）
 * @param {LevelConfig} config
 * @param {() => number} rng
 * @returns {ItemId[]}
 */
function buildItemPool(config, rng) {
  /** @type {ItemId[]} */
  const pool = [];
  /** @param {ItemId} id @param {number} sets */
  const addSets = (id, sets) => {
    for (let i = 0; i < sets * 3; i++) pool.push(id);
  };

  let targetTotalTriples = 8;
  /** @type {ItemId[]} */
  let primary = SECTOR_ITEMS.nebula.slice();

  if (config.level === 1) { targetTotalTriples = 8; }
  else if (config.level === 2) { targetTotalTriples = 12; }
  else if (config.level === 3) { targetTotalTriples = 18; }
  else if (config.level === 4) { targetTotalTriples = 22; }
  else if (config.level === 5) { targetTotalTriples = 26; }
  else if (config.level <= 9) {
    targetTotalTriples = 30 + (config.level - 6) * 4;
    primary = [...SECTOR_ITEMS.arctic, ...SECTOR_ITEMS.nebula.slice(0, 6)];
  } else if (config.level === 10) {
    targetTotalTriples = 46;
    primary = [...SECTOR_ITEMS.arctic, ...SECTOR_ITEMS.nebula];
  } else if (config.level <= 14) {
    targetTotalTriples = 44 + (config.level - 11) * 3;
    primary = [...SECTOR_ITEMS.scifi, ...SECTOR_ITEMS.nebula.slice(0, 6)];
  } else if (config.level === 15) {
    targetTotalTriples = 52;
    primary = [...SECTOR_ITEMS.scifi, ...SECTOR_ITEMS.arctic];
  } else if (config.level <= 19) {
    targetTotalTriples = 54 + (config.level - 16);
    primary = [...SECTOR_ITEMS.nebula, ...SECTOR_ITEMS.arctic, ...SECTOR_ITEMS.scifi];
  } else if (config.level === 20) {
    targetTotalTriples = 60;
    primary = [...SECTOR_ITEMS.nebula, ...SECTOR_ITEMS.arctic, ...SECTOR_ITEMS.scifi];
  } else if (config.level === 50) {
    targetTotalTriples = 66;
    primary = [...SECTOR_ITEMS.nebula, ...SECTOR_ITEMS.arctic, ...SECTOR_ITEMS.scifi];
  } else {
    targetTotalTriples = config.isBoss ? 66 : Math.min(66, 60 + ((config.level - 21) % 4) * 2);
    if (config.sectorKey === 'arctic') primary = [...SECTOR_ITEMS.arctic, ...SECTOR_ITEMS.scifi];
    else if (config.sectorKey === 'scifi') primary = [...SECTOR_ITEMS.scifi, ...SECTOR_ITEMS.arctic];
    else primary = [...SECTOR_ITEMS.nebula, ...SECTOR_ITEMS.arctic, ...SECTOR_ITEMS.scifi];
  }

  let skillTriples = 0;
  for (const sk of config.skillSlots) {
    let count = 1;
    if (sk === 'hourglass') count = targetTotalTriples >= 42 ? 2 : 1;
    else if (
      config.isBoss
      || (sk === 'mountain' && config.fogCount > 0)
      || (sk === 'fireball' && config.iceCount > 0)
      || (sk === 'bolt' && (config.mysteryCount > 0 || config.chainPairs > 0))
    ) count = 2;
    addSets(sk, count);
    skillTriples += count;
  }

  const targetNormalTriples = Math.max(4, targetTotalTriples - skillTriples);
  shuffle(primary, rng);
  let used = 0;
  let idx = 0;
  while (used < targetNormalTriples) {
    const id = primary[idx % primary.length];
    const maxSets = targetNormalTriples >= 40 ? 3 : 2;
    const rem = targetNormalTriples - used;
    const sets = rem >= 2 && rng() > 0.45 ? Math.min(rem, rng() > 0.72 ? maxSets : 2) : 1;
    addSets(id, sets);
    used += sets;
    idx++;
  }

  return pool;
}

/**
 * 生成完整关卡（含大/中/小真实比例、方案 A 分层、“露 2 埋 1”、障碍分配）
 * @param {number} level
 * @returns {GeneratedLevel}
 */
export function generateLevel(level) {
  const config = getLevelConfig(level);
  const rng = createRng(config.seed);

  const pool = buildItemPool(config, rng);
  config.totalItems = pool.length;

  /** @type {Map<ItemId, ItemId[]>} */
  const groups = new Map();
  for (const id of pool) {
    const arr = groups.get(id) ?? [];
    arr.push(id);
    groups.set(id, arr);
  }
  /** @type {Array<{ id: ItemId; layer: number }>} */
  const assigned = [];
  const L = config.layerCount;
  const layerFill = new Array(L).fill(0);

  const triples = [];
  for (const arr of groups.values()) {
    for (let i = 0; i < arr.length; i += 3) triples.push([arr[i], arr[i + 1], arr[i + 2]]);
  }
  shuffle(triples, rng);

  for (const tri of triples) {
    const isSkill = config.skillSlots.includes(/** @type {SkillKind} */ (tri[0]));
    const splitIt = config.level >= 4 && !isSkill && L >= 3 && rng() < 0.36;
    if (splitIt) {
      const highL = Math.min(L - 1, Math.max(1, L - 1 - Math.floor(rng() * 2)));
      const lowL = Math.max(0, highL - 1 - Math.floor(rng() * 2));
      assigned.push({ id: tri[0], layer: highL }, { id: tri[1], layer: highL }, { id: tri[2], layer: lowL });
      layerFill[highL] += 2;
      layerFill[lowL] += 1;
    } else {
      const targetL = isSkill
        ? Math.max(0, L - 1 - Math.floor(rng() * Math.min(2, L)))
        : layerFill.indexOf(Math.min(...layerFill));
      for (const id of tri) {
        assigned.push({ id, layer: targetL });
        layerFill[targetL]++;
      }
    }
  }

  /** @type {PlanetItem[]} */
  const items = assigned.map((entry, idx) => {
    const def = ITEM_MAP[entry.id];
    const a = idx * 2.39996 + rng() * 0.45;
    const maxR = 0.76;
    const dist = Math.min(maxR, Math.max(0.1, Math.sqrt(((idx % 29) + 0.5) / 29.5) * maxR));
    return {
      uid: idx + 1,
      itemId: entry.id,
      sizeMult: def?.sizeMult ?? 1.0,
      mass: def?.mass ?? 1.0,
      x: Math.cos(a) * dist,
      y: Math.sin(a) * dist,
      vx: 0,
      vy: 0,
      layer: entry.layer,
      rot: (rng() - 0.5) * 0.72,
      vRot: 0,
      scale: 0.96 + rng() * 0.08,
      alive: true,
      shakeTime: 0,
      frozen: false,
      mystery: false,
      shakeHits: 0,
      pairId: 0,
      unlockPop: 0,
    };
  });

  const normalCandidates = shuffle(
    items.filter((it) => !config.skillSlots.includes(/** @type {SkillKind} */ (it.itemId))),
    rng
  );
  let placedIce = 0;
  for (const it of normalCandidates) {
    if (placedIce >= config.iceCount) break;
    it.frozen = true;
    placedIce++;
  }

  const mysteryCandidates = shuffle(
    items.filter((it) => !it.frozen && !config.skillSlots.includes(/** @type {SkillKind} */ (it.itemId))),
    rng
  ).sort((a, b) => b.layer - a.layer);
  let placedMystery = 0;
  for (const it of mysteryCandidates) {
    if (placedMystery >= config.mysteryCount) break;
    it.mystery = true;
    placedMystery++;
  }

  let pairSeq = 1;
  const chainCandidates = shuffle(
    items.filter((it) => !it.frozen && !it.mystery && it.pairId === 0 && !config.skillSlots.includes(/** @type {SkillKind} */ (it.itemId))),
    rng
  ).sort((a, b) => b.layer - a.layer);
  for (let i = 0; i + 1 < chainCandidates.length && pairSeq <= config.chainPairs; i += 2) {
    const a = chainCandidates[i];
    const b = chainCandidates[i + 1];
    if (Math.abs(a.layer - b.layer) <= 1) {
      a.pairId = pairSeq;
      b.pairId = pairSeq;
      pairSeq++;
    }
  }

  /** @type {FogCloud[]} */
  const fogs = [];
  for (let i = 0; i < config.fogCount; i++) {
    const a = i * Math.PI + 0.55 + rng() * 0.5;
    const d = config.fogCount === 1 ? 0.34 : 0.42;
    fogs.push({
      id: i + 1,
      lx: Math.cos(a) * d,
      ly: Math.sin(a) * d,
      radiusNorm: 0.32,
      driftPhase: rng() * Math.PI * 2,
      active: true,
    });
  }

  return { config, items, fogs };
}
