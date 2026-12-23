// @ts-check
/**
 * 真 3D 球面晶格 + 无数字 3 碎合成能量碎片队列生成器（星控消消乐 · Planet Jam v2.0.0）
 * - 生成 3D 球面经纬晶格甲片（按 3D 方向聚簇分色，呈现真实大陆/云带般连片色块）
 * - 队列彻底去掉数字方块！全部是发光彩色星球能量碎片（每种普通色数量恒为 3 的倍数，保证 100% 可合成）
 * - 注入：🌫️ 星云迷雾 `?`、干净的横向/斜向限制线、🌈 光体彩虹碎片、🟣 黑洞碎片、🌀 隐藏混沌碎片
 */

import { PLANET_MAP, PLANETS } from './planets.js?v=2.0.0';

/**
 * @typedef {import('./planets.js').PlanetId} PlanetId
 * @typedef {import('./planets.js').CrystalColorId} CrystalColorId
 * @typedef {'easy' | 'medium' | 'hard'} GameMode
 * @typedef {'prism' | 'blackhole' | 'chaos'} SpecialKind
 * @typedef {{
 *   id: number;
 *   latIdx: number;
 *   lonIdx: number;
 *   lat0: number;
 *   lat1: number;
 *   lon0: number;
 *   lon1: number;
 *   // 单位球面中心向量
 *   nx: number;
 *   ny: number;
 *   nz: number;
 *   color: CrystalColorId | 'dark';
 *   alive: boolean;
 *   scatter: number;   // 混沌重排时的炸散位移系数 0..1
 *   scatterVx: number;
 *   scatterVy: number;
 *   scatterVz: number;
 * }} SphereTile
 * @typedef {{
 *   id: number;
 *   color: CrystalColorId | SpecialKind;
 *   special?: SpecialKind;
 *   fog: boolean;
 *   pairId: number | null;     // 横向相邻双星绑定 ID
 *   lockedById: number | null; // 短斜向依赖锁（仅绑前一排相邻列）
 *   dropOffset: number;
 *   shakeTime: number;
 *   revealTimer: number;
 * }} EnergyShard
 * @typedef {{
 *   mode: GameMode;
 *   level: number;
 *   targetPlanetId: PlanetId;
 *   difficultyLabel: '简单' | '中等' | '困难';
 *   latCount: number;
 *   lonCount: number;
 *   colorCount: number;
 *   colCount: number;
 *   totalTiles: number;
 *   autoSpinSpeed: number;
 *   seed: number;
 * }} LevelConfig
 * @typedef {{
 *   config: LevelConfig;
 *   palette: CrystalColorId[];
 *   tiles: SphereTile[];
 *   columns: EnergyShard[][]; // columns[colIdx][rowIdx], rowIdx=0 为顶部高亮可点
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
    const latCount = 4;
    const lonCount = 9; // 36 块 3D 球面晶格甲片
    return {
      mode,
      level: safeLevel,
      targetPlanetId,
      difficultyLabel: '简单',
      latCount,
      lonCount,
      colorCount: safeLevel <= 2 ? 3 : 4,
      colCount: 5,
      totalTiles: latCount * lonCount,
      autoSpinSpeed: 0.34,
      seed,
    };
  }

  if (mode === 'medium') {
    const latCount = 5;
    const lonCount = 10; // 50 块 3D 球面晶格甲片
    return {
      mode,
      level: safeLevel,
      targetPlanetId,
      difficultyLabel: '中等',
      latCount,
      lonCount,
      colorCount: safeLevel % 2 === 1 ? 4 : 5,
      colCount: 5,
      totalTiles: latCount * lonCount,
      autoSpinSpeed: 0.42,
      seed,
    };
  }

  const latCount = 6;
  const lonCount = 12; // 72 块 3D 球面晶格甲片
  return {
    mode,
    level: safeLevel,
    targetPlanetId,
    difficultyLabel: '困难',
    latCount,
    lonCount,
    colorCount: safeLevel <= 2 ? 5 : 6,
    colCount: 5,
    totalTiles: latCount * lonCount,
    autoSpinSpeed: 0.48,
    seed,
  };
}

/**
 * 构建 3D 球面经纬晶格甲片，使用球面随机种子点 Voronoi 聚簇分配颜色，形成真实大陆/海洋般连片色块！
 * @param {number} latCount
 * @param {number} lonCount
 * @param {CrystalColorId[]} palette
 * @param {() => number} rng
 * @returns {SphereTile[]}
 */
function buildSphereTiles(latCount, lonCount, palette, rng) {
  // 留出微小极冠空隙避免极点三角形退化畸变
  const latMin = -1.24;
  const latMax = 1.24;
  const latStep = (latMax - latMin) / latCount;
  const lonStep = (Math.PI * 2) / lonCount;

  // 在单位球面生成色块聚类种子点（每种颜色至少 2 个种子点保证颜色均匀分布在前后左右）
  /** @type {Array<{ x: number; y: number; z: number; color: CrystalColorId }>} */
  const seeds = [];
  for (const color of palette) {
    for (let k = 0; k < 2; k++) {
      const lat = (rng() - 0.5) * 2.0;
      const lon = rng() * Math.PI * 2;
      const cl = Math.cos(lat);
      seeds.push({
        x: cl * Math.sin(lon),
        y: Math.sin(lat),
        z: cl * Math.cos(lon),
        color,
      });
    }
  }

  /** @type {SphereTile[]} */
  const tiles = [];
  let id = 1;
  for (let li = 0; li < latCount; li++) {
    const lat0 = latMin + li * latStep;
    const lat1 = lat0 + latStep;
    const latMid = (lat0 + lat1) / 2;
    const cl = Math.cos(latMid);
    for (let oi = 0; oi < lonCount; oi++) {
      const lon0 = oi * lonStep;
      const lon1 = lon0 + lonStep;
      const lonMid = (lon0 + lon1) / 2;
      const nx = cl * Math.sin(lonMid);
      const ny = Math.sin(latMid);
      const nz = cl * Math.cos(lonMid);

      // 选点积最大的最近球面种子点颜色
      let bestColor = palette[(li + oi) % palette.length];
      let bestDot = -2;
      for (const sd of seeds) {
        const dot = nx * sd.x + ny * sd.y + nz * sd.z;
        if (dot > bestDot) {
          bestDot = dot;
          bestColor = sd.color;
        }
      }

      tiles.push({
        id: id++,
        latIdx: li,
        lonIdx: oi,
        lat0,
        lat1,
        lon0,
        lon1,
        nx,
        ny,
        nz,
        color: bestColor,
        alive: true,
        scatter: 0,
        scatterVx: nx,
        scatterVy: ny,
        scatterVz: nz,
      });
    }
  }
  return tiles;
}

/**
 * 生成完整关卡：真 3D 球面晶格 + 严格 3 倍数守恒的无数字彩色碎片队列
 * @param {GameMode} mode
 * @param {number} level
 * @returns {GeneratedLevel}
 */
export function generateLevel(mode, level) {
  const config = getLevelConfig(mode, level);
  const rng = createRng(config.seed);
  const planetDef = PLANET_MAP[config.targetPlanetId] ?? PLANETS[0];
  const palette = planetDef.crystalPalette.slice(0, config.colorCount);
  const tiles = buildSphereTiles(config.latCount, config.lonCount, palette, rng);

  // 统计每种颜色的 3D 晶格数量
  /** @type {Map<CrystalColorId, number>} */
  const counts = new Map();
  for (const t of tiles) {
    if (t.color === 'dark') continue;
    counts.set(t.color, (counts.get(t.color) ?? 0) + 1);
  }

  let nextId = 1;
  /** @type {EnergyShard[]} */
  const pool = [];

  // 每颗普通 Lv.1 晶核携带 6 发连射能量；保证每种颜色恰好产出 3 × N 块碎片，100% 可凑齐无落单！
  for (const [color, cnt] of counts.entries()) {
    const coresNeeded = Math.max(1, Math.ceil(cnt / 6));
    for (let k = 0; k < coresNeeded * 3; k++) {
      pool.push({
        id: nextId++,
        color,
        fog: false,
        pairId: null,
        lockedById: null,
        dropOffset: 0,
        shakeTime: 0,
        revealTimer: 0,
      });
    }
  }

  // 分批混洗，避免同色碎片全部扎堆在最末尾
  shuffle(pool, rng);

  // 投放四大特色星核碎片（每种恰好 3 块，均匀散布在前中段，确保一定能凑齐合成！）
  /** @type {SpecialKind[]} */
  const specials = [];
  if (mode === 'easy') {
    if (config.level >= 2) specials.push('prism');
    if (config.level >= 3) specials.push('chaos');
  } else if (mode === 'medium') {
    specials.push('prism', 'chaos', 'blackhole');
  } else {
    specials.push('prism', 'chaos', 'blackhole');
    if (config.level >= 2) specials.push('prism');
  }

  for (const sp of specials) {
    for (let k = 0; k < 3; k++) {
      // 3 块分别落在前 25% / 45% / 65% 位置附近，既有期待感又很快能合出来
      const ratio = Math.min(0.86, 0.14 + k * 0.22 + rng() * 0.12);
      const pos = Math.min(pool.length, Math.max(0, Math.floor(pool.length * ratio)));
      pool.splice(pos, 0, {
        id: nextId++,
        color: sp,
        special: sp,
        fog: false,
        pairId: null,
        lockedById: null,
        dropOffset: 0,
        shakeTime: 0,
        revealTimer: 0,
      });
    }
  }

  // 均匀分配到 5 串竖列队列（row 0 在最上方紧贴发射轨）
  /** @type {EnergyShard[][]} */
  const columns = Array.from({ length: config.colCount }, () => []);
  pool.forEach((sh, i) => {
    const ci = i % config.colCount;
    sh.dropOffset = Math.min(1.5, 0.2 + columns[ci].length * 0.12);
    columns[ci].push(sh);
  });

  // 注入 🌫️ 星云迷雾 `?`（仅在 row >= 1 非首排上；升至 row 0 自动散雾显形）
  const fogRate = mode === 'easy' ? (config.level <= 1 ? 0 : 0.18) : mode === 'medium' ? 0.3 : 0.4;
  if (fogRate > 0) {
    for (const col of columns) {
      for (let r = 1; r < col.length; r++) {
        // 隐藏混沌碎片放在迷雾里特别惊喜，普通碎片按概率覆盖
        if (rng() < fogRate || (col[r].special === 'chaos' && rng() < 0.55)) {
          col[r].fog = true;
        }
      }
    }
  }

  // 注入干净的 ⚡ 引力限制线：
  // - 横向双星绑定：仅同一排相邻列（最多 1~2 组），避免满屏乱线
  let nextPairId = 1;
  const maxPairs = mode === 'easy' ? (config.level <= 2 ? 0 : 1) : mode === 'medium' ? 1 : 2;
  let pairsAdded = 0;
  for (let r = 1; r < 5 && pairsAdded < maxPairs; r++) {
    for (let c = 0; c < columns.length - 1 && pairsAdded < maxPairs; c++) {
      const a = columns[c][r];
      const b = columns[c + 1][r];
      if (!a || !b || a.pairId || b.pairId || a.lockedById || b.lockedById || a.special || b.special) {
        continue;
      }
      if (rng() < 0.55) {
        const pid = nextPairId++;
        a.pairId = pid;
        b.pairId = pid;
        pairsAdded++;
        c++;
      }
    }
  }

  // - 短斜向依赖锁：仅绑前一排相邻列 `(c±1, r-1)`，确保连线始终短洁
  const maxSlants = mode === 'easy' ? 0 : mode === 'medium' ? 1 : 2;
  let slantsAdded = 0;
  for (let r = 1; r < 4 && slantsAdded < maxSlants; r++) {
    for (let c = 0; c < columns.length && slantsAdded < maxSlants; c++) {
      const cur = columns[c][r];
      if (!cur || cur.pairId || cur.lockedById || cur.special) continue;
      const nbCol = c + 1 < columns.length ? c + 1 : c - 1;
      const blocker = columns[nbCol]?.[r - 1];
      if (!blocker || blocker.pairId || blocker.lockedById) continue;
      if (rng() < 0.45) {
        cur.lockedById = blocker.id;
        slantsAdded++;
      }
    }
  }

  return { config, palette, tiles, columns };
}
