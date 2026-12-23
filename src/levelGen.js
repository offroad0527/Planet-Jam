// @ts-check
/**
 * 4 套穿插星域玩法 + 递进高难关卡生成器（星控消消乐 · Planet Jam v4.0.0）
 * - 第 1~4 关：轻松入门（18~48 件，2~3 层）
 * - 第 5 关：迷雾星云首秀（星云迷雾 + ⛰️大山，57 件）
 * - 第 6~9 关：极寒冰封星域（冻结冰壳 + 🔥太阳火球，66~84 件，4 层）
 * - 第 10 关 Boss：超难混合（99 件，5 层，迷雾 + 冰封双障碍）
 * - 第 11~14 关：暗影盲盒星域（星尘盲盒 + ⚡电磁脉冲，75~90 件）
 * - 第 15 关：冰封 + 盲盒双障碍（96 件，5 层）
 * - 第 20 关+：引力双子锁链（必须两个物品同时抓起 + ⚡电磁断链，105~114 件，5 层）
 * - 每种物品总数严格为 3 的倍数！
 */

import { PLANETS, SECTOR_ITEMS } from './planets.js?v=4.0.0';

/**
 * @typedef {import('./planets.js').PlanetId} PlanetId
 * @typedef {import('./planets.js').ItemId} ItemId
 * @typedef {import('./planets.js').SkillKind} SkillKind
 * @typedef {{
 *   uid: number;
 *   itemId: ItemId;
 *   x: number;        // 屏幕空间相对星球中心归一化坐标（滚筒物理直接驱动）
 *   y: number;
 *   vx: number;
 *   vy: number;
 *   layer: number;    // 0=最底层, 越大越靠上层
 *   rot: number;
 *   vRot: number;
 *   scale: number;
 *   alive: boolean;
 *   shakeTime: number;
 *   frozen: boolean;    // 🧊 冰封壳
 *   mystery: boolean;   // ❓ 星尘盲盒
 *   shakeHits: number;  // 摇晃震击计数（>=2 自动爆开盲盒）
 *   pairId: number;     // ⛓️ 引力双子锁链 ID（0=无锁链）
 *   unlockPop: number;  // 从底层解锁时的弹性放大动画进度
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
 * 获取各关卡的玩法套组、难度曲线与新玩法教学弹窗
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
    const timeMap = [0, 95, 105, 115, 120];
    const layerMap = [0, 2, 2, 3, 3];
    return {
      level: lv, targetPlanetId, sectorName: '迷雾星云', isBoss: false, isMilestone: false,
      timeLimit: timeMap[lv], fogCount: 0, fogRespawnSec: 0, iceCount: 0, mysteryCount: 0, chainPairs: 0,
      layerCount: layerMap[lv], spinSpeed: 0.14 + (lv - 1) * 0.016,
      skillSlots: ['mountain', 'hourglass', 'rocket'], totalItems: 0, seed,
      tipText: lv === 1 ? '拖动旋转星球或按空格摇晃，3 个相同自动消除！' : undefined,
    };
  }

  if (lv === 5) {
    return {
      level: lv, targetPlanetId, sectorName: '迷雾星云', isBoss: false, isMilestone: true,
      timeLimit: 130, fogCount: 1, fogRespawnSec: 22, iceCount: 0, mysteryCount: 0, chainPairs: 0,
      layerCount: 3, spinSpeed: 0.18, skillSlots: ['mountain', 'hourglass', 'rocket'], totalItems: 0, seed,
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
    return {
      level: lv, targetPlanetId, sectorName: '极寒冰封', isBoss: false, isMilestone: lv === 6,
      timeLimit: 135 + Math.floor((lv - 6) / 2) * 5,
      fogCount: lv >= 8 ? 1 : 0, fogRespawnSec: 23,
      iceCount: 6 + (lv - 6), mysteryCount: 0, chainPairs: 0,
      layerCount: 4, spinSpeed: 0.2 + (lv - 6) * 0.01,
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
      timeLimit: 150, fogCount: 2, fogRespawnSec: 18, iceCount: 10, mysteryCount: 0, chainPairs: 0,
      layerCount: 5, spinSpeed: 0.24, skillSlots: ['mountain', 'fireball', 'hourglass'], totalItems: 0, seed,
      introModal: {
        badge: '👑 超难 Boss 关 · 第 10 关',
        title: '5 层厚堆 + 双障碍来袭',
        iconItemId: 'hourglass',
        bullets: [
          '本关高达 99 件物品、5 层深埋堆叠，请逐层剥开解锁底层！',
          '星云迷雾 + 极寒冰封同时登场，建议优先合成「大山」「火球」破局。',
          '限时 02:30，记得抢抓「沙漏」续命 +30 秒！',
        ],
      },
    };
  }

  if (lv >= 11 && lv <= 14) {
    return {
      level: lv, targetPlanetId, sectorName: '暗影盲盒', isBoss: false, isMilestone: lv === 11,
      timeLimit: 140 + (lv - 11) * 5,
      fogCount: 0, fogRespawnSec: 0, iceCount: 0, mysteryCount: 8 + (lv - 11), chainPairs: 0,
      layerCount: lv >= 13 ? 5 : 4, spinSpeed: 0.21,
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
      timeLimit: 155, fogCount: 0, fogRespawnSec: 0, iceCount: 8, mysteryCount: 8, chainPairs: 0,
      layerCount: 5, spinSpeed: 0.23, skillSlots: ['fireball', 'bolt', 'hourglass'], totalItems: 0, seed,
    };
  }

  if (lv >= 16 && lv <= 19) {
    const mode = lv % 3;
    return {
      level: lv, targetPlanetId, sectorName: '混合星域', isBoss: false, isMilestone: false,
      timeLimit: 150 + (lv - 16) * 3,
      fogCount: mode === 0 ? 1 : 0, fogRespawnSec: 20,
      iceCount: mode === 1 ? 8 : 6, mysteryCount: mode === 2 ? 9 : 5, chainPairs: 0,
      layerCount: 5, spinSpeed: 0.23,
      skillSlots: mode === 0 ? ['mountain', 'fireball', 'hourglass'] : ['fireball', 'bolt', 'hourglass'],
      totalItems: 0, seed,
    };
  }

  if (lv === 20) {
    return {
      level: lv, targetPlanetId, sectorName: '引力锁链', isBoss: true, isMilestone: true,
      timeLimit: 160, fogCount: 1, fogRespawnSec: 19, iceCount: 6, mysteryCount: 0, chainPairs: 5,
      layerCount: 5, spinSpeed: 0.25, skillSlots: ['bolt', 'mountain', 'hourglass'], totalItems: 0, seed,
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

  // 第 21 关起：4 套玩法循环轮换 + 5 层 90~114 件高难挑战
  const cycle = (lv - 21) % 4;
  if (cycle === 0) {
    return {
      level: lv, targetPlanetId, sectorName: '迷雾星云', isBoss, isMilestone,
      timeLimit: 155, fogCount: 2, fogRespawnSec: 18, iceCount: 0, mysteryCount: 6, chainPairs: 4,
      layerCount: 5, spinSpeed: 0.24, skillSlots: ['mountain', 'bolt', 'hourglass'], totalItems: 0, seed,
    };
  }
  if (cycle === 1) {
    return {
      level: lv, targetPlanetId, sectorName: '极寒冰封', isBoss, isMilestone,
      timeLimit: 155, fogCount: 0, fogRespawnSec: 0, iceCount: 10, mysteryCount: 0, chainPairs: 5,
      layerCount: 5, spinSpeed: 0.24, skillSlots: ['fireball', 'bolt', 'hourglass'], totalItems: 0, seed,
    };
  }
  if (cycle === 2) {
    return {
      level: lv, targetPlanetId, sectorName: '暗影盲盒', isBoss, isMilestone,
      timeLimit: 160, fogCount: 1, fogRespawnSec: 19, iceCount: 6, mysteryCount: 10, chainPairs: 4,
      layerCount: 5, spinSpeed: 0.25, skillSlots: ['bolt', 'fireball', 'hourglass'], totalItems: 0, seed,
    };
  }
  return {
    level: lv, targetPlanetId, sectorName: '引力锁链', isBoss, isMilestone,
    timeLimit: 165, fogCount: isBoss ? 2 : 1, fogRespawnSec: 18, iceCount: 6, mysteryCount: 6, chainPairs: isBoss ? 6 : 5,
    layerCount: 5, spinSpeed: 0.26, skillSlots: ['bolt', 'mountain', 'fireball'], totalItems: 0, seed,
  };
}

/**
 * 构建本关物品池（按套组轮换，每种数量严格为 3 的倍数）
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

  let targetNormalTriples = 5;
  /** @type {ItemId[]} */
  let primary = SECTOR_ITEMS.nebula.slice();

  if (config.level === 1) { targetNormalTriples = 5; primary = SECTOR_ITEMS.nebula.slice(); }
  else if (config.level === 2) { targetNormalTriples = 8; primary = SECTOR_ITEMS.nebula.slice(); }
  else if (config.level === 3) { targetNormalTriples = 12; primary = SECTOR_ITEMS.nebula.slice(); }
  else if (config.level === 4) { targetNormalTriples = 15; primary = SECTOR_ITEMS.nebula.slice(); }
  else if (config.level === 5) { targetNormalTriples = 16; primary = SECTOR_ITEMS.nebula.slice(); }
  else if (config.level <= 9) {
    targetNormalTriples = 18 + (config.level - 6) * 2;
    primary = [...SECTOR_ITEMS.arctic, ...SECTOR_ITEMS.nebula.slice(0, 6)];
  } else if (config.level === 10) {
    targetNormalTriples = 28;
    primary = [...SECTOR_ITEMS.arctic, ...SECTOR_ITEMS.nebula];
  } else if (config.level <= 14) {
    targetNormalTriples = 21 + (config.level - 11) * 2;
    primary = [...SECTOR_ITEMS.scifi, ...SECTOR_ITEMS.nebula.slice(0, 5)];
  } else if (config.level === 15) {
    targetNormalTriples = 27;
    primary = [...SECTOR_ITEMS.scifi, ...SECTOR_ITEMS.arctic];
  } else if (config.level === 20) {
    targetNormalTriples = 31;
    primary = [...SECTOR_ITEMS.nebula, ...SECTOR_ITEMS.arctic, ...SECTOR_ITEMS.scifi];
  } else {
    targetNormalTriples = config.isBoss ? 33 : 27 + (config.level % 4);
    if (config.sectorName === '极寒冰封') primary = [...SECTOR_ITEMS.arctic, ...SECTOR_ITEMS.scifi.slice(0, 6)];
    else if (config.sectorName === '暗影盲盒') primary = [...SECTOR_ITEMS.scifi, ...SECTOR_ITEMS.arctic.slice(0, 6)];
    else primary = [...SECTOR_ITEMS.nebula, ...SECTOR_ITEMS.arctic, ...SECTOR_ITEMS.scifi];
  }

  shuffle(primary, rng);
  // 分配普通物品组：让每个种类出现 1~2 组（增加辨识与策略感，减少无脑纯堆重复）
  let used = 0;
  let idx = 0;
  while (used < targetNormalTriples) {
    const id = primary[idx % primary.length];
    const sets = used + 2 <= targetNormalTriples && rng() > 0.58 ? 2 : 1;
    addSets(id, sets);
    used += sets;
    idx++;
  }

  // 注入本关技能物品组（保证每种配对的克制技能都有足够数量可用！）
  for (const sk of config.skillSlots) {
    const count = sk === 'hourglass' ? 1 : config.isBoss ? 2 : (sk === 'mountain' && config.fogCount > 0) || (sk === 'fireball' && config.iceCount > 0) || (sk === 'bolt' && (config.mysteryCount > 0 || config.chainPairs > 0)) ? 2 : 1;
    addSets(sk, count);
  }

  return pool;
}

/**
 * 生成完整关卡（含“露 2 埋 1”排布、分层锁底、冰封、盲盒、双子锁链）
 * @param {number} level
 * @returns {GeneratedLevel}
 */
export function generateLevel(level) {
  const config = getLevelConfig(level);
  const rng = createRng(config.seed);

  const pool = buildItemPool(config, rng);
  config.totalItems = pool.length;

  // 按 3 个一组切分，执行“露 2 埋 1”：约 35% 组拆开埋进更深一层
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
      // 技能组优先放中上层，确保玩家来得及拿到反制障碍！
      let targetL = 0;
      if (isSkill) {
        targetL = Math.max(0, L - 1 - Math.floor(rng() * Math.min(2, L)));
      } else {
        targetL = layerFill.indexOf(Math.min(...layerFill));
      }
      for (const id of tri) {
        assigned.push({ id, layer: targetL });
        layerFill[targetL]++;
      }
    }
  }

  // 在星球圆形碗面内分布各层坐标（活跃上层略靠上，深埋层分布匀称）
  /** @type {PlanetItem[]} */
  const items = assigned.map((entry, idx) => {
    const a = idx * 2.39996 + rng() * 0.5;
    const maxR = entry.layer === 0 ? 0.72 : 0.78;
    const dist = Math.min(maxR, Math.max(0.14, Math.sqrt(((idx % 17) + 0.7) / 17.7) * maxR));
    return {
      uid: idx + 1,
      itemId: entry.id,
      x: Math.cos(a) * dist,
      y: Math.sin(a) * dist,
      vx: 0,
      vy: 0,
      layer: entry.layer,
      rot: (rng() - 0.5) * 0.45,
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

  // 分配 🧊 极寒冰封（不冻技能物品，避免锁死克制火球）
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

  // 分配 ❓ 星尘盲盒（优先放中上层，玩家一晃就能体验爆盲盒快感）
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

  // 分配 ⛓️ 引力双子锁链（同层或相邻上层配对，绝不绑死冰封/盲盒/技能物）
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

  // 漂移星云迷雾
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
