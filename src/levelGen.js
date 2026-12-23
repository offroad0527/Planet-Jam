// @ts-check
/**
 * 逆向剥层晶格星球与解谜队列生成器（星控消消乐 · Planet Jam v1.0.0）
 * - 生成多层同心环 × 扇区的彩色晶格巨型星球
 * - 按外层→内层逆向打包弹药精准守恒的「星能球核」放入 5~6 串解谜队列
 * - 注入：⚡ 横向/斜向引力限制线、🌫️ 星云迷雾 `?`、🌈 光体彩虹炮、🟣 黑洞干扰块
 */

import { PLANET_MAP, PLANETS } from './planets.js?v=1.0.0';

/**
 * @typedef {import('./planets.js').PlanetId} PlanetId
 * @typedef {import('./planets.js').CrystalColorId} CrystalColorId
 * @typedef {'easy' | 'medium' | 'hard'} GameMode
 * @typedef {{
 *   ring: number;   // 0=最内层, ringCount-1=最外层
 *   sector: number; // 0..sectorCount-1
 *   color: CrystalColorId | 'dark';
 *   alive: boolean;
 *   flash: number;
 * }} CrystalCell
 * @typedef {{
 *   id: number;
 *   color: CrystalColorId | 'prism' | 'blackhole';
 *   ammo: number;
 *   maxAmmo: number;
 *   special?: 'prism' | 'blackhole';
 *   fog: boolean;
 *   pairId: number | null;     // 横向相邻双星绑定 ID（同时发射占 2 格）
 *   lockedById: number | null; // 斜向/纵向依赖锁：需先发射该 ID 球核解锁
 *   dropOffset: number;        // 正向偏移（从下方平滑向上推入 Row 0）
 *   shakeTime: number;
 *   revealTimer: number;
 * }} EnergyCore
 * @typedef {{
 *   mode: GameMode;
 *   level: number;
 *   targetPlanetId: PlanetId;
 *   difficultyLabel: '简单' | '中等' | '困难';
 *   ringCount: number;
 *   sectorCount: number;
 *   colorCount: number;
 *   colCount: number;
 *   totalCrystals: number;
 *   autoSpinSpeed: number;
 *   seed: number;
 * }} LevelConfig
 * @typedef {{
 *   config: LevelConfig;
 *   palette: CrystalColorId[];
 *   rings: CrystalCell[][]; // rings[ringIdx][sectorIdx]
 *   columns: EnergyCore[][]; // columns[colIdx][rowIdx], rowIdx=0 为最顶部可点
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
 * 获取某难度 + 关卡号的配置
 * @param {GameMode} mode
 * @param {number} level
 * @returns {LevelConfig}
 */
export function getLevelConfig(mode, level) {
  const safeLevel = Math.max(1, Math.floor(level));
  const targetPlanetId = PLANETS[(safeLevel - 1) % PLANETS.length].id;
  const modeOffset = mode === 'easy' ? 1009 : mode === 'medium' ? 5009 : 9013;
  const seed = (safeLevel * 2654435761 + modeOffset) >>> 0;

  if (mode === 'easy') {
    const ringCount = 3;
    const sectorCount = 16; // 48 晶格
    const colorCount = safeLevel <= 2 ? 3 : 4;
    return {
      mode,
      level: safeLevel,
      targetPlanetId,
      difficultyLabel: '简单',
      ringCount,
      sectorCount,
      colorCount,
      colCount: 5,
      totalCrystals: ringCount * sectorCount,
      autoSpinSpeed: 0.42,
      seed,
    };
  }

  if (mode === 'medium') {
    const ringCount = 4;
    const sectorCount = 20; // 80 晶格
    const colorCount = safeLevel % 2 === 1 ? 4 : 5;
    return {
      mode,
      level: safeLevel,
      targetPlanetId,
      difficultyLabel: '中等',
      ringCount,
      sectorCount,
      colorCount,
      colCount: 5,
      totalCrystals: ringCount * sectorCount,
      autoSpinSpeed: 0.56,
      seed,
    };
  }

  const ringCount = 5;
  const sectorCount = 22; // 110 晶格
  const colorCount = safeLevel <= 2 ? 5 : 6;
  return {
    mode,
    level: safeLevel,
    targetPlanetId,
    difficultyLabel: '困难',
    ringCount,
    sectorCount,
    colorCount,
    colCount: 6,
    totalCrystals: ringCount * sectorCount,
    autoSpinSpeed: 0.68,
    seed,
  };
}

/**
 * 构建美观的多层同心彩色晶格星球（每圈同色连片区块，视觉酷似真实星球色带）
 * @param {number} ringCount
 * @param {number} sectorCount
 * @param {CrystalColorId[]} palette
 * @param {() => number} rng
 * @returns {CrystalCell[][]}
 */
function buildCrystalRings(ringCount, sectorCount, palette, rng) {
  /** @type {CrystalCell[][]} */
  const rings = [];
  for (let r = 0; r < ringCount; r++) {
    /** @type {CrystalCell[]} */
    const row = [];
    let s = 0;
    let colorIdx = (r * 2) % palette.length;
    while (s < sectorCount) {
      const span = Math.min(sectorCount - s, 3 + Math.floor(rng() * 3));
      const color = palette[colorIdx % palette.length];
      colorIdx++;
      for (let k = 0; k < span; k++) {
        row.push({ ring: r, sector: s + k, color, alive: true, flash: 0 });
      }
      s += span;
    }
    // 随机轻微旋转整环偏移，避免层与层对齐过于死板
    const rot = Math.floor(rng() * sectorCount);
    const rotated = row.map((_, i) => {
      const src = row[(i + rot) % sectorCount];
      return { ...src, sector: i };
    });
    rings.push(rotated);
  }
  return rings;
}

/**
 * 将某颜色总晶格数拆分成 ammo ∈ [4, 8] 的若干球核（总弹药严格守恒）
 * @param {number} count
 * @param {() => number} rng
 * @returns {number[]}
 */
function splitAmmo(count, rng) {
  /** @type {number[]} */
  const out = [];
  let rem = count;
  while (rem > 0) {
    if (rem <= 8) {
      out.push(rem);
      break;
    }
    const maxTake = Math.min(8, rem - 3);
    const take = Math.max(4, Math.min(maxTake, 4 + Math.floor(rng() * 4)));
    out.push(take);
    rem -= take;
  }
  return out;
}

/**
 * 生成完整关卡：晶格大星球 + 逆向剥层球核队列 + 限制线 + 星云迷雾 + 光暗双星
 * @param {GameMode} mode
 * @param {number} level
 * @returns {GeneratedLevel}
 */
export function generateLevel(mode, level) {
  const config = getLevelConfig(mode, level);
  const rng = createRng(config.seed);
  const planetDef = PLANET_MAP[config.targetPlanetId] ?? PLANETS[0];
  const palette = planetDef.crystalPalette.slice(0, config.colorCount);
  const rings = buildCrystalRings(config.ringCount, config.sectorCount, palette, rng);

  let nextId = 1;
  /** @type {EnergyCore[]} */
  const orderedCores = [];

  // 逆向剥层：从最外层（ringCount-1）向最内层打包球核，确保队列前排优先匹配外层颜色
  const bandStep = config.mode === 'easy' ? 1 : 2;
  for (let topR = config.ringCount - 1; topR >= 0; topR -= bandStep) {
    const botR = Math.max(0, topR - bandStep + 1);
    /** @type {Map<CrystalColorId, number>} */
    const counts = new Map();
    for (let r = topR; r >= botR; r--) {
      for (const cell of rings[r]) {
        if (cell.color === 'dark') continue;
        counts.set(cell.color, (counts.get(cell.color) ?? 0) + 1);
      }
    }
    /** @type {EnergyCore[]} */
    const bandCores = [];
    for (const [color, cnt] of counts.entries()) {
      for (const ammo of splitAmmo(cnt, rng)) {
        bandCores.push({
          id: nextId++,
          color,
          ammo,
          maxAmmo: ammo,
          fog: false,
          pairId: null,
          lockedById: null,
          dropOffset: 0,
          shakeTime: 0,
          revealTimer: 0,
        });
      }
    }
    shuffle(bandCores, rng);
    orderedCores.push(...bandCores);
  }

  // 按顺序注入光体彩虹炮 / 黑洞干扰块（放在中段，不抢占最开局）
  const prismCount =
    mode === 'easy' ? (config.level >= 3 ? 1 : 0) : mode === 'medium' ? 1 : config.level >= 3 ? 2 : 1;
  const bhCount =
    mode === 'easy' ? 0 : mode === 'medium' ? 1 : config.level >= 2 ? 2 : 1;

  for (let i = 0; i < prismCount; i++) {
    const pos = Math.min(orderedCores.length, Math.max(2, Math.floor(orderedCores.length * (0.28 + i * 0.35))));
    orderedCores.splice(pos, 0, {
      id: nextId++,
      color: 'prism',
      ammo: 6,
      maxAmmo: 6,
      special: 'prism',
      fog: false,
      pairId: null,
      lockedById: null,
      dropOffset: 0,
      shakeTime: 0,
      revealTimer: 0,
    });
  }
  for (let i = 0; i < bhCount; i++) {
    const pos = Math.min(orderedCores.length, Math.max(3, Math.floor(orderedCores.length * (0.42 + i * 0.3))));
    orderedCores.splice(pos, 0, {
      id: nextId++,
      color: 'blackhole',
      ammo: 5,
      maxAmmo: 5,
      special: 'blackhole',
      fog: false,
      pairId: null,
      lockedById: null,
      dropOffset: 0,
      shakeTime: 0,
      revealTimer: 0,
    });
  }

  // 均匀分发到 colCount 串解谜队列（row 0 在最顶部紧挨发射轨）
  /** @type {EnergyCore[][]} */
  const columns = Array.from({ length: config.colCount }, () => []);
  orderedCores.forEach((core, idx) => {
    const colIdx = idx % config.colCount;
    core.dropOffset = Math.min(1.6, 0.25 + columns[colIdx].length * 0.14);
    columns[colIdx].push(core);
  });

  // 注入 🌫️ 星云迷雾 `?`（仅放在 row >= 1 非首排上，升至 row 0 时显形）
  const fogRate = mode === 'easy' ? (config.level <= 2 ? 0 : 0.2) : mode === 'medium' ? 0.34 : 0.44;
  if (fogRate > 0) {
    for (const col of columns) {
      for (let r = 1; r < col.length; r++) {
        if (!col[r].special && rng() < fogRate) {
          col[r].fog = true;
        }
      }
    }
  }

  // 注入 ⚡ 引力限制线：横向双星绑定 + 斜向依赖锁
  let nextPairId = 1;
  const maxPairs = mode === 'easy' ? (config.level <= 2 ? 0 : 1) : mode === 'medium' ? 2 : 3;
  const maxSlants = mode === 'easy' ? 0 : mode === 'medium' ? 1 : 2;

  // 横向相邻绑定（同一行相邻两列，避免绑定 row 0 在开局直接卡 2 格的简单关）
  let pairsAdded = 0;
  for (let r = 1; r < 5 && pairsAdded < maxPairs; r++) {
    for (let c = 0; c < columns.length - 1 && pairsAdded < maxPairs; c++) {
      const a = columns[c][r];
      const b = columns[c + 1][r];
      if (!a || !b || a.pairId || b.pairId || a.lockedById || b.lockedById) continue;
      if (a.special || b.special) continue;
      if (rng() < 0.55) {
        const pid = nextPairId++;
        a.pairId = pid;
        b.pairId = pid;
        pairsAdded++;
        c++; // 避免连成 3 颗串锁
      }
    }
  }

  // 斜向依赖锁（需先发射前排 (r-1, c±1) 才能解锁后排 (r, c)）
  let slantsAdded = 0;
  for (let r = 1; r < 5 && slantsAdded < maxSlants; r++) {
    for (let c = 0; c < columns.length && slantsAdded < maxSlants; c++) {
      const cur = columns[c][r];
      if (!cur || cur.pairId || cur.lockedById || cur.special) continue;
      const neighborCol = c + 1 < columns.length ? c + 1 : c - 1;
      const blocker = columns[neighborCol]?.[r - 1];
      if (!blocker || blocker.id === cur.id || blocker.pairId || blocker.lockedById) continue;
      if (rng() < 0.5) {
        cur.lockedById = blocker.id;
        slantsAdded++;
      }
    }
  }

  return { config, palette, rings, columns };
}
