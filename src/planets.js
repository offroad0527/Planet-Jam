// @ts-check
/**
 * 天体档案与晶格配色模块（星控消消乐 · Planet Jam v1.0.0）
 * - 10 种经典太阳系/传奇天体，图鉴与首次解锁弹窗采用 3D 实景图 ./assets/planets/<id>.jpg
 * - 6 种高对比度霓虹晶格配色 + 暗物质再生晶格 + 光体彩虹炮 / 黑洞干扰块样式
 */

/**
 * @typedef {'earth' | 'mars' | 'saturn' | 'moon' | 'jupiter' | 'neptune' | 'uranus' | 'sun' | 'blackhole' | 'prism'} PlanetId
 * @typedef {'blue' | 'green' | 'red' | 'gold' | 'purple' | 'cyan'} CrystalColorId
 * @typedef {{
 *   id: CrystalColorId | 'dark' | 'prism' | 'blackhole' | 'chaos';
 *   label: string;
 *   fill: string;
 *   hi: string;
 *   dark: string;
 *   glow: string;
 *   stroke: string;
 * }} CrystalStyle
 * @typedef {{
 *   id: PlanetId;
 *   name: string;
 *   enName: string;
 *   desc: string;
 *   image: string;
 *   base: string;
 *   mid: string;
 *   dark: string;
 *   glow: string;
 *   ringColor?: string;
 *   tilt?: number;
 *   crystalPalette: CrystalColorId[];
 *   special?: 'blackhole' | 'prism';
 * }} PlanetDef
 */

/** @type {Record<CrystalColorId | 'dark' | 'prism' | 'blackhole' | 'chaos', CrystalStyle>} */
export const CRYSTAL_COLORS = {
  blue: {
    id: 'blue',
    label: '海蓝',
    fill: '#3898ff',
    hi: '#a8dcff',
    dark: '#0f3f9c',
    glow: 'rgba(56, 152, 255, 0.72)',
    stroke: '#c8ecff',
  },
  green: {
    id: 'green',
    label: '翠绿',
    fill: '#2ed983',
    hi: '#b5ffda',
    dark: '#0c6638',
    glow: 'rgba(46, 217, 131, 0.7)',
    stroke: '#ccffe6',
  },
  red: {
    id: 'red',
    label: '赤红',
    fill: '#ff5a4d',
    hi: '#ffc2b8',
    dark: '#8f1b17',
    glow: 'rgba(255, 90, 77, 0.72)',
    stroke: '#ffd4cf',
  },
  gold: {
    id: 'gold',
    label: '曜金',
    fill: '#ffc938',
    hi: '#fff3ad',
    dark: '#9c5a06',
    glow: 'rgba(255, 201, 56, 0.75)',
    stroke: '#fff6c2',
  },
  purple: {
    id: 'purple',
    label: '星紫',
    fill: '#a65cff',
    hi: '#e4c7ff',
    dark: '#46158c',
    glow: 'rgba(166, 92, 255, 0.74)',
    stroke: '#ebd6ff',
  },
  cyan: {
    id: 'cyan',
    label: '冰青',
    fill: '#2de0dc',
    hi: '#c4fffe',
    dark: '#0a5e63',
    glow: 'rgba(45, 224, 220, 0.72)',
    stroke: '#d4fffe',
  },
  dark: {
    id: 'dark',
    label: '暗物质',
    fill: '#49256d',
    hi: '#c788ff',
    dark: '#140624',
    glow: 'rgba(182, 92, 255, 0.65)',
    stroke: '#d89eff',
  },
  prism: {
    id: 'prism',
    label: '彩虹',
    fill: '#ff70c8',
    hi: '#ffffff',
    dark: '#4a38d8',
    glow: 'rgba(255, 168, 240, 0.88)',
    stroke: '#ffffff',
  },
  blackhole: {
    id: 'blackhole',
    label: '黑洞',
    fill: '#7e36e8',
    hi: '#f2b8ff',
    dark: '#120321',
    glow: 'rgba(192, 96, 255, 0.85)',
    stroke: '#f0ccff',
  },
  chaos: {
    id: 'chaos',
    label: '混沌',
    fill: '#9aa4c9',
    hi: '#ffffff',
    dark: '#2b1e58',
    glow: 'rgba(182, 200, 255, 0.88)',
    stroke: '#e6d4ff',
  },
};

/** @type {CrystalColorId[]} */
export const ALL_CRYSTAL_COLOR_IDS = ['blue', 'green', 'red', 'gold', 'purple', 'cyan'];

/**
 * 10 颗经典太阳系与传奇天体（顺序对应闯关星球解锁序）
 * @type {PlanetDef[]}
 */
export const PLANETS = [
  {
    id: 'earth',
    name: '地球',
    enName: 'Earth',
    desc: '蔚蓝海洋、翠绿大陆与白色云带交织的生命家园。',
    image: './assets/planets/earth.jpg?v=2.0.0',
    base: '#6bc4ff',
    mid: '#1f78e8',
    dark: '#082962',
    glow: 'rgba(72, 178, 255, 0.72)',
    crystalPalette: ['blue', 'green', 'cyan', 'gold', 'purple', 'red'],
  },
  {
    id: 'mars',
    name: '火星',
    enName: 'Mars',
    desc: '铁红峡谷与白色极冠覆盖的荒漠行星，夜空中最耀眼的锈红星辰。',
    image: './assets/planets/mars.jpg?v=2.0.0',
    base: '#f08956',
    mid: '#c94c2c',
    dark: '#5e1a0f',
    glow: 'rgba(235, 98, 56, 0.72)',
    crystalPalette: ['red', 'gold', 'purple', 'cyan', 'blue', 'green'],
  },
  {
    id: 'saturn',
    name: '土星',
    enName: 'Saturn',
    desc: '身披暖金云带与璀璨冰岩光环的星海舞者。',
    image: './assets/planets/saturn.jpg?v=2.0.0',
    base: '#f8dfa6',
    mid: '#cfa155',
    dark: '#634315',
    glow: 'rgba(242, 198, 112, 0.7)',
    ringColor: 'rgba(255, 224, 152, 0.58)',
    tilt: -0.28,
    crystalPalette: ['gold', 'cyan', 'red', 'purple', 'blue', 'green'],
  },
  {
    id: 'moon',
    name: '月球',
    enName: 'Moon',
    desc: '遍布古老环形山与静谧月海的银灰卫士。',
    image: './assets/planets/moon.jpg?v=2.0.0',
    base: '#e2e6f0',
    mid: '#a6aec2',
    dark: '#464d61',
    glow: 'rgba(206, 218, 240, 0.65)',
    crystalPalette: ['cyan', 'blue', 'purple', 'gold', 'green', 'red'],
  },
  {
    id: 'jupiter',
    name: '木星',
    enName: 'Jupiter',
    desc: '条纹汹涌的巨无霸气态行星，标志性的大红斑永不平息。',
    image: './assets/planets/jupiter.jpg?v=2.0.0',
    base: '#f2ccb0',
    mid: '#c97e4a',
    dark: '#5b2e16',
    glow: 'rgba(224, 146, 86, 0.7)',
    crystalPalette: ['gold', 'red', 'blue', 'purple', 'cyan', 'green'],
  },
  {
    id: 'neptune',
    name: '海王星',
    enName: 'Neptune',
    desc: '太阳系最深邃的钴蓝风暴世界，常年刮起超音速冰雾。',
    image: './assets/planets/neptune.jpg?v=2.0.0',
    base: '#6da5ff',
    mid: '#2852e0',
    dark: '#0a1659',
    glow: 'rgba(66, 116, 255, 0.74)',
    crystalPalette: ['blue', 'cyan', 'purple', 'green', 'gold', 'red'],
  },
  {
    id: 'uranus',
    name: '天王星',
    enName: 'Uranus',
    desc: '冰青色的淡雅气态巨人，携着竖倾细环静静滑行。',
    image: './assets/planets/uranus.jpg?v=2.0.0',
    base: '#d4fbff',
    mid: '#6ad9e0',
    dark: '#1c6b78',
    glow: 'rgba(116, 224, 232, 0.72)',
    ringColor: 'rgba(196, 250, 255, 0.5)',
    tilt: 0.36,
    crystalPalette: ['cyan', 'green', 'blue', 'gold', 'purple', 'red'],
  },
  {
    id: 'sun',
    name: '太阳',
    enName: 'Sun',
    desc: '熊熊燃烧的炽金恒星，灼热日冕照亮整片星河。',
    image: './assets/planets/sun.jpg?v=2.0.0',
    base: '#fff4a8',
    mid: '#ffaa1d',
    dark: '#9b3d00',
    glow: 'rgba(255, 192, 48, 0.82)',
    crystalPalette: ['gold', 'red', 'purple', 'cyan', 'blue', 'green'],
  },
  {
    id: 'blackhole',
    name: '黑洞',
    enName: 'Black Hole',
    desc: '奇点吞噬光线的深空巨兽，黑洞干扰块会在大星球再生暗物质晶格！',
    image: './assets/planets/blackhole.jpg?v=2.0.0',
    base: '#c78cff',
    mid: '#6a26c9',
    dark: '#070210',
    glow: 'rgba(182, 92, 255, 0.82)',
    ringColor: 'rgba(255, 152, 240, 0.62)',
    tilt: -0.22,
    crystalPalette: ['purple', 'red', 'blue', 'cyan', 'gold', 'green'],
    special: 'blackhole',
  },
  {
    id: 'prism',
    name: '光体星球',
    enName: 'Prism Nova',
    desc: '七彩极光凝聚的传奇水晶星球，彩虹炮可无视颜色轰碎任意外层晶格！',
    image: './assets/planets/prism.jpg?v=2.0.0',
    base: '#fff8d6',
    mid: '#5ce6ff',
    dark: '#6c3bff',
    glow: 'rgba(255, 140, 232, 0.88)',
    ringColor: 'rgba(255, 214, 102, 0.6)',
    tilt: 0.25,
    crystalPalette: ['purple', 'cyan', 'gold', 'red', 'green', 'blue'],
    special: 'prism',
  },
];

/** @type {Record<PlanetId, PlanetDef>} */
export const PLANET_MAP = /** @type {Record<PlanetId, PlanetDef>} */ (
  Object.fromEntries(PLANETS.map((p) => [p.id, p]))
);

/**
 * 绘制简化发光球体（供航线节点回退或内核发光使用）
 * @param {CanvasRenderingContext2D} ctx
 * @param {PlanetId} planetId
 * @param {number} cx
 * @param {number} cy
 * @param {number} r
 */
export function drawPlanetOrb(ctx, planetId, cx, cy, r) {
  const def = PLANET_MAP[planetId] ?? PLANETS[0];
  ctx.save();
  const halo = ctx.createRadialGradient(cx, cy, r * 0.4, cx, cy, r * 1.45);
  halo.addColorStop(0, def.glow);
  halo.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 1.45, 0, Math.PI * 2);
  ctx.fill();

  const body = ctx.createRadialGradient(cx - r * 0.3, cy - r * 0.3, r * 0.08, cx, cy, r);
  body.addColorStop(0, def.base);
  body.addColorStop(0.55, def.mid);
  body.addColorStop(1, def.dark);
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}
