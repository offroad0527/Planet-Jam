// @ts-check
/**
 * 4 套穿插星域玩法 + 满盘高难关卡生成器（星控消消乐 · Planet Jam v4.1.0）
 * - 取消第 10 关后数量回落，持续拉升至 132~198 件满盘堆叠：
 *   - 第 1~2 关：24~36 件（2 层，教学）
 *   - 第 3~5 关：54~78 件（3~4 层，第 5 关迷雾+大山首秀）
 *   - 第 6~9 关：90~126 件（5 层，极寒冰封+火球）
 *   - 第 10 关 Boss：138 件（6 层，迷雾+冰封）
 *   - 第 11~14 关：132~159 件（6 层，暗影盲盒+电磁脉冲）
 *   - 第 15~19 关：156~171 件（6 层，混合星域）
 *   - 第 20 关+ Boss：180~198 件（6~7 层，引力双子锁链+混合）
 * - 每种物品总数严格为 3 的倍数！
 */

import { PLANETS, SECTOR_ITEMS } from './planets.js?v=4.1.0';

/**
 * @typedef {import('./planets.js').PlanetId} PlanetId
 * @typedef {import('./planets.js').ItemId} ItemId
 * @typedef {import('./planets.js').SkillKind} SkillKind
 * @typedef {{
 *   uid: number;
 *   itemId: ItemId;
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
 *   badge: string;
 *   title: string;
 *   iconItemId: ItemId;
 *   bullets: string[];
 * }} IntroModalInfo
 * @typedef {{
 *   level: number;
 *   targetPlanetId: PlanetId;
 *   sectorName: string;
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
 *   tipText?: string;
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

/**
 * 获取各关卡玩法套组、难度曲线与新玩法教学弹窗
 * @param {number} level
 * @returns {LevelConfig}
 */
export function getLevelConfig(level) {
  const lv = Math.max(1, Math.floor(level));
  const targetPlanetId = PLANETS[(lv - 1) % PLANETS.length].id;
  const isBoss = lv % 10 === 0;
  const isMilestone = lv === 5 || lv === 6 || lv === 11 || lv === 15 || lv === 20 || (lv > 20 && lv % 5 === 0);
  const seed = (lv * 2654435761 + 9127) >>> 0;

  if (lv <= 4) {
    const timeMap = [0, 95, 110, 125, 135];
    const layerMap = [0, 2, 2, 3, 3];
    return {
      level: lv, targetPlanetId, sectorName: '迷雾星云', isBoss: false, isMilestone: false,
      timeLimit: timeMap[lv], fogCount: 0, fogRespawnSec: 0, iceCount: 0, mysteryCount: 0, chainPairs: 0,
      layerCount: layerMap[lv], spinSpeed: 0.22 + (lv - 1) * 0.015,
      skillSlots: ['mountain', 'hourglass', 'rocket'], totalItems: 0, seed,
      tipText: lv === 1 ? '拖动旋转星球或按空格摇晃，3 个相同自动消除！' : undefined,
    };
  }

  if (lv === 5) {
    return {
      level: lv, targetPlanetId, sectorName: '迷雾星云', isBoss: false, isMilestone: true,
      timeLimit: 150, fogCount: 1, fogRespawnSec: 22, iceCount: 0, mysteryCount: 0, chainPairs: 0,
      layerCount: 4, spinSpeed: 0.27, skillSlots: ['mountain', 'hourglass', 'rocket'], totalItems: 0, seed,
      introModal: {
        badge: '✨ 新玩法解锁 · 第 5 关',
        title: '星云迷雾 & ⛰️ 大山砸雾',
        iconItemId: 'mountain',
        bullets: [
          '紫雾会遮住下方物品，无法直接抓取。',
          '集齐 3 座「大山」获得技能卡，点击释放即可震碎全场迷雾！',
          '迷雾砸碎后过一会儿还会缓慢再生，记得留好大山哦。',
        ],
      },
    };
  }

  if (lv >= 6 && lv <= 9) {
    const timeMap = [160, 168, 176, 185];
    return {
      level: lv, targetPlanetId, sectorName: '极寒冰封', isBoss: false, isMilestone: lv === 6,
      timeLimit: timeMap[lv - 6],
      fogCount: lv >= 8 ? 1 : 0, fogRespawnSec: 23,
      iceCount: 8 + Math.min(4, lv - 6), mysteryCount: 0, chainPairs: 0,
      layerCount: 5, spinSpeed: 0.28 + (lv - 6) * 0.012,
      skillSlots: lv >= 8 ? ['fireball', 'mountain', 'hourglass'] : ['fireball', 'hourglass', 'rocket'],
      totalItems: 0, seed,
      introModal: lv === 6 ? {
        badge: '🧊 新星域解锁 · 第 6 关',
        title: '极寒冰封 & 🔥 太阳火球',
        iconItemId: 'fireball',
        bullets: [
          '全新极地萌物套组登场（企鹅、雪人、北极熊、冰堡等）！',
          '带蓝色冰壳的物品暂时无法直接抓取。',
          '每次消除 3 连都会震裂 1 块冰壳；合成「火球」更能一口气融化全场冰封！',
        ],
      } : undefined,
    };
  }

  if (lv === 10) {
    return {
      level: lv, targetPlanetId, sectorName: '混合星域', isBoss: true, isMilestone: false,
      timeLimit: 195, fogCount: 2, fogRespawnSec: 18, iceCount: 12, mysteryCount: 0, chainPairs: 0,
      layerCount: 6, spinSpeed: 0.32, skillSlots: ['mountain', 'fireball', 'hourglass'], totalItems: 0, seed,
      introModal: {
        badge: '👑 超难 Boss 关 · 第 10 关',
        title: '6 层满盘厚堆 + 双障碍来袭',
        iconItemId: 'hourglass',
        bullets: [
          '本关高达 138 件物品、6 层深埋堆叠，请逐层剥开解锁底层！',
          '星云迷雾 + 极寒冰封同时登场，建议优先合成「大山」「火球」破局。',
          '限时 03:15，记得抢抓「沙漏」续命 +30 秒！',
        ],
      },
    };
  }

  if (lv >= 11 && lv <= 14) {
    const timeMap = [185, 192, 200, 208];
    return {
      level: lv, targetPlanetId, sectorName: '暗影盲盒', isBoss: false, isMilestone: lv === 11,
      timeLimit: timeMap[lv - 11],
      fogCount: 0, fogRespawnSec: 0, iceCount: 0, mysteryCount: 10 + (lv - 11), chainPairs: 0,
      layerCount: 6, spinSpeed: 0.31 + (lv - 11) * 0.008,
      skillSlots: ['bolt', 'hourglass', 'rocket'], totalItems: 0, seed,
      introModal: lv === 11 ? {
        badge: '❓ 新星域解锁 · 第 11 关',
        title: '星尘盲盒 & ⚡ 电磁脉冲',
        iconItemId: 'bolt',
        bullets: [
          '全新科幻工坊套组登场（机器人、齿轮、魔方、望远镜等）！',
          '紫色「?」盲盒藏着随机物品，晃动手机 / 按空格键 2 下即可震开显形！',
          '合成「电磁脉冲」能瞬间震开全场盲盒，后续还能斩断锁链！',
        ],
      } : undefined,
    };
  }

  if (lv === 15) {
    return {
      level: lv, targetPlanetId, sectorName: '混合星域', isBoss: false, isMilestone: true,
      timeLimit: 205, fogCount: 0, fogRespawnSec: 0, iceCount: 10, mysteryCount: 10, chainPairs: 0,
      layerCount: 6, spinSpeed: 0.33, skillSlots: ['fireball', 'bolt', 'hourglass'], totalItems: 0, seed,
    };
  }

  if (lv >= 16 && lv <= 19) {
    const mode = lv % 3;
    return {
      level: lv, targetPlanetId, sectorName: '混合星域', isBoss: false, isMilestone: false,
      timeLimit: 210 + (lv - 16) * 4,
      fogCount: mode === 0 ? 1 : 0, fogRespawnSec: 20,
      iceCount: mode === 1 ? 10 : 8, mysteryCount: mode === 2 ? 12 : 8, chainPairs: 0,
      layerCount: 6, spinSpeed: 0.34,
      skillSlots: mode === 0 ? ['mountain', 'fireball', 'hourglass'] : ['fireball', 'bolt', 'hourglass'],
      totalItems: 0, seed,
    };
  }

  if (lv === 20) {
    return {
      level: lv, targetPlanetId, sectorName: '引力锁链', isBoss: true, isMilestone: true,
      timeLimit: 235, fogCount: 1, fogRespawnSec: 19, iceCount: 8, mysteryCount: 0, chainPairs: 6,
      layerCount: 6, spinSpeed: 0.35, skillSlots: ['bolt', 'mountain', 'hourglass'], totalItems: 0, seed,
      introModal: {
        badge: '⛓️ 终极新玩法 · 第 20 关',
        title: '引力双子锁链登场！',
        iconItemId: 'bolt',
        bullets: [
          '被霓虹锁链绑住的一对物品必须「两个一起抓起」！',
          '需确保两端都已露出且无遮挡，并且底部抓取槽至少有 2 个空位。',
          '合成「电磁脉冲」可以直接斩断全场锁链，解放被绑物品！',
        ],
      },
    };
  }

  // 第 21 关起：4 套玩法循环轮换 + 6~7 层 180~198 件满盘高难挑战
  const cycle = (lv - 21) % 4;
  const spin = Math.min(0.36, 0.33 + Math.floor((lv - 21) / 5) * 0.01);
  if (cycle === 0) {
    return {
      level: lv, targetPlanetId, sectorName: '迷雾星云', isBoss, isMilestone,
      timeLimit: isBoss ? 255 : 235, fogCount: 2, fogRespawnSec: 18, iceCount: 0, mysteryCount: 8, chainPairs: 6,
      layerCount: 7, spinSpeed: spin, skillSlots: ['mountain', 'bolt', 'hourglass'], totalItems: 0, seed,
    };
  }
  if (cycle === 1) {
    return {
      level: lv, targetPlanetId, sectorName: '极寒冰封', isBoss, isMilestone,
      timeLimit: isBoss ? 255 : 240, fogCount: 0, fogRespawnSec: 0, iceCount: 12, mysteryCount: 0, chainPairs: 6,
      layerCount: 7, spinSpeed: spin, skillSlots: ['fireball', 'bolt', 'hourglass'], totalItems: 0, seed,
    };
  }
  if (cycle === 2) {
    return {
      level: lv, targetPlanetId, sectorName: '暗影盲盒', isBoss, isMilestone,
      timeLimit: isBoss ? 255 : 240, fogCount: 1, fogRespawnSec: 19, iceCount: 8, mysteryCount: 12, chainPairs: 6,
      layerCount: 7, spinSpeed: spin, skillSlots: ['bolt', 'fireball', 'hourglass'], totalItems: 0, seed,
    };
  }
  return {
    level: lv, targetPlanetId, sectorName: '引力锁链', isBoss, isMilestone,
    timeLimit: 255, fogCount: isBoss ? 2 : 1, fogRespawnSec: 18, iceCount: 8, mysteryCount: 8, chainPairs: isBoss ? 8 : 7,
    layerCount: 7, spinSpeed: spin, skillSlots: ['bolt', 'mountain', 'fireball'], totalItems: 0, seed,
  };
}

/**
 * 构建精确总数的物品池（扣除技能组后填充普通物品，保证总件数为目标 3 的倍数）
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
    targetTotalTriples = 30 + (config.level - 6) * 4; // 30, 34, 38, 42 -> 90..126 件
    primary = [...SECTOR_ITEMS.arctic, ...SECTOR_ITEMS.nebula.slice(0, 6)];
  } else if (config.level === 10) {
    targetTotalTriples = 46; // 138 件
    primary = [...SECTOR_ITEMS.arctic, ...SECTOR_ITEMS.nebula];
  } else if (config.level <= 14) {
    targetTotalTriples = 44 + (config.level - 11) * 3; // 44, 47, 50, 53 -> 132..159 件
    primary = [...SECTOR_ITEMS.scifi, ...SECTOR_ITEMS.nebula.slice(0, 6)];
  } else if (config.level === 15) {
    targetTotalTriples = 52; // 156 件
    primary = [...SECTOR_ITEMS.scifi, ...SECTOR_ITEMS.arctic];
  } else if (config.level <= 19) {
    targetTotalTriples = 54 + (config.level - 16); // 54..57 -> 162..171 件
    primary = [...SECTOR_ITEMS.nebula, ...SECTOR_ITEMS.arctic, ...SECTOR_ITEMS.scifi];
  } else if (config.level === 20) {
    targetTotalTriples = 60; // 180 件
    primary = [...SECTOR_ITEMS.nebula, ...SECTOR_ITEMS.arctic, ...SECTOR_ITEMS.scifi];
  } else {
    targetTotalTriples = config.isBoss ? 66 : Math.min(66, 60 + ((config.level - 21) % 4) * 2); // 180..198 件
    if (config.sectorName === '极寒冰封') primary = [...SECTOR_ITEMS.arctic, ...SECTOR_ITEMS.scifi];
    else if (config.sectorName === '暗影盲盒') primary = [...SECTOR_ITEMS.scifi, ...SECTOR_ITEMS.arctic];
    else primary = [...SECTOR_ITEMS.nebula, ...SECTOR_ITEMS.arctic, ...SECTOR_ITEMS.scifi];
  }

  let skillTriples = 0;
  for (const sk of config.skillSlots) {
    let count = 1;
    if (sk === 'hourglass') {
      count = targetTotalTriples >= 42 ? 2 : 1;
    } else if (
      config.isBoss
      || (sk === 'mountain' && config.fogCount > 0)
      || (sk === 'fireball' && config.iceCount > 0)
      || (sk === 'bolt' && (config.mysteryCount > 0 || config.chainPairs > 0))
    ) {
      count = 2;
    }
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
 * 生成完整关卡（满盘分布 + “露 2 埋 1” + 分层锁底 + 障碍分配）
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
    for (let i = 0; i < arr.length; i += 3) {
      triples.push([arr[i], arr[i + 1], arr[i + 2]]);
    }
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

  // 铺满整颗星球圆盘（边缘到中心都饱满立体）
  /** @type {PlanetItem[]} */
  const items = assigned.map((entry, idx) => {
    const a = idx * 2.39996 + rng() * 0.45;
    const maxR = 0.78;
    const dist = Math.min(maxR, Math.max(0.1, Math.sqrt(((idx % 29) + 0.5) / 29.5) * maxR));
    return {
      uid: idx + 1,
      itemId: entry.id,
      x: Math.cos(a) * dist,
      y: Math.sin(a) * dist,
      vx: 0,
      vy: 0,
      layer: entry.layer,
      rot: (rng() - 0.5) * 0.65,
      vRot: 0,
      scale: 0.94 + rng() * 0.12,
      alive: true,
      shakeTime: 0,
      frozen: false,
      mystery: false,
      shakeHits: 0,
      pairId: 0,
      unlockPop: 0,
    };
  });

  // 分配 🧊 极寒冰封（不冻技能物品）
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

  // 分配 ❓ 星尘盲盒（优先中上层）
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

  // 分配 ⛓️ 引力双子锁链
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
