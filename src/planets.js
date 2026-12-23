// @ts-check
/**
 * 10 颗 3D 实景天体档案 + 生态抓取物品字典（星控消消乐 · Planet Jam v3.1.0）
 * - 3 种主动技能物品：⛰️ 大山（砸碎迷雾+震散）、⏳ 时光沙漏（+30s）、🚀 星际火箭（自动消 1 组 3 个）
 * - 12 种高辨识度立体徽章生态/宇宙物品
 */

/**
 * @typedef {'earth' | 'mars' | 'saturn' | 'moon' | 'jupiter' | 'neptune' | 'uranus' | 'sun' | 'blackhole' | 'prism'} PlanetId
 * @typedef {'mountain' | 'hourglass' | 'rocket' | 'tree' | 'cloud' | 'whale' | 'house' | 'flower' | 'volcano' | 'crystal' | 'meteor' | 'ufo' | 'astronaut' | 'satellite' | 'star'} ItemId
 * @typedef {{
 *   id: PlanetId;
 *   name: string;
 *   enName: string;
 *   desc: string;
 *   image: string;
 *   glow: string;
 *   special?: 'blackhole' | 'prism';
 * }} PlanetDef
 * @typedef {{
 *   id: ItemId;
 *   name: string;
 *   emoji: string;
 *   image: string;
 *   bgTop: string;
 *   bgBot: string;
 *   rim: string;
 *   skill?: 'mountain' | 'hourglass' | 'rocket';
 *   skillLabel?: string;
 * }} ItemDef
 */

/** @type {PlanetDef[]} */
export const PLANETS = [
  {
    id: 'earth',
    name: '地球',
    enName: 'Earth',
    desc: '蔚蓝海洋、翠绿大陆与白色云带交织的生命家园。',
    image: './assets/planets/earth.jpg?v=3.1.0',
    glow: 'rgba(72, 178, 255, 0.72)',
  },
  {
    id: 'mars',
    name: '火星',
    enName: 'Mars',
    desc: '铁红峡谷与白色极冠覆盖的荒漠行星。',
    image: './assets/planets/mars.jpg?v=3.1.0',
    glow: 'rgba(235, 98, 56, 0.72)',
  },
  {
    id: 'saturn',
    name: '土星',
    enName: 'Saturn',
    desc: '身披暖金云带与璀璨冰岩光环的星海舞者。',
    image: './assets/planets/saturn.jpg?v=3.1.0',
    glow: 'rgba(242, 198, 112, 0.7)',
  },
  {
    id: 'moon',
    name: '月球',
    enName: 'Moon',
    desc: '遍布古老环形山与静谧月海的银灰卫士。',
    image: './assets/planets/moon.jpg?v=3.1.0',
    glow: 'rgba(206, 218, 240, 0.65)',
  },
  {
    id: 'jupiter',
    name: '木星',
    enName: 'Jupiter',
    desc: '条纹汹涌的巨无霸气态行星，大红斑永不平息。',
    image: './assets/planets/jupiter.jpg?v=3.1.0',
    glow: 'rgba(224, 146, 86, 0.7)',
  },
  {
    id: 'neptune',
    name: '海王星',
    enName: 'Neptune',
    desc: '太阳系最深邃的钴蓝风暴世界。',
    image: './assets/planets/neptune.jpg?v=3.1.0',
    glow: 'rgba(66, 116, 255, 0.74)',
  },
  {
    id: 'uranus',
    name: '天王星',
    enName: 'Uranus',
    desc: '冰青色的淡雅气态巨人，携着竖倾细环静静滑行。',
    image: './assets/planets/uranus.jpg?v=3.1.0',
    glow: 'rgba(116, 224, 232, 0.72)',
  },
  {
    id: 'sun',
    name: '太阳',
    enName: 'Sun',
    desc: '熊熊燃烧的炽金恒星，灼热日冕照亮整片星河。',
    image: './assets/planets/sun.jpg?v=3.1.0',
    glow: 'rgba(255, 192, 48, 0.82)',
  },
  {
    id: 'blackhole',
    name: '黑洞',
    enName: 'Black Hole',
    desc: '奇点吞噬光线的深空巨兽，紫金吸积盘缓缓旋转。',
    image: './assets/planets/blackhole.jpg?v=3.1.0',
    glow: 'rgba(182, 92, 255, 0.82)',
    special: 'blackhole',
  },
  {
    id: 'prism',
    name: '光体星球',
    enName: 'Prism Nova',
    desc: '七彩极光凝聚的传奇水晶星球，绽放璀璨棱镜光辉。',
    image: './assets/planets/prism.jpg?v=3.1.0',
    glow: 'rgba(255, 140, 232, 0.88)',
    special: 'prism',
  },
];

/** @type {Record<PlanetId, PlanetDef>} */
export const PLANET_MAP = /** @type {Record<PlanetId, PlanetDef>} */ (
  Object.fromEntries(PLANETS.map((p) => [p.id, p]))
);

/** @type {ItemDef[]} */
export const ITEMS = [
  // ---- 3 种主动技能物品 ----
  {
    id: 'mountain',
    name: '大山',
    emoji: '⛰️',
    image: './assets/items/mountain.png?v=3.1.0',
    bgTop: '#c4b8ab',
    bgBot: '#594f47',
    rim: '#ffe4a8',
    skill: 'mountain',
    skillLabel: '砸雾',
  },
  {
    id: 'hourglass',
    name: '沙漏',
    emoji: '⏳',
    image: './assets/items/hourglass.png?v=3.1.0',
    bgTop: '#ffe694',
    bgBot: '#b5720c',
    rim: '#fff4b8',
    skill: 'hourglass',
    skillLabel: '+30s',
  },
  {
    id: 'rocket',
    name: '火箭',
    emoji: '🚀',
    image: './assets/items/rocket.png?v=3.1.0',
    bgTop: '#9be4ff',
    bgBot: '#2154b8',
    rim: '#d4f6ff',
    skill: 'rocket',
    skillLabel: '消一组',
  },
  // ---- 12 种高辨识度生态/宇宙物品 ----
  { id: 'tree', name: '松树', emoji: '🌲', image: './assets/items/tree.png?v=3.1.0', bgTop: '#7be8a2', bgBot: '#18633b', rim: '#c4ffd8' },
  { id: 'cloud', name: '白云', emoji: '☁️', image: './assets/items/cloud.png?v=3.1.0', bgTop: '#e8f4ff', bgBot: '#769cc4', rim: '#ffffff' },
  { id: 'whale', name: '蓝鲸', emoji: '🐳', image: './assets/items/whale.png?v=3.1.0', bgTop: '#74c4ff', bgBot: '#15448e', rim: '#cbeaff' },
  { id: 'house', name: '小屋', emoji: '🏠', image: './assets/items/house.png?v=3.1.0', bgTop: '#ffcaa4', bgBot: '#9e4228', rim: '#ffe4d0' },
  { id: 'flower', name: '星花', emoji: '🌸', image: './assets/items/flower.png?v=3.1.0', bgTop: '#ffc4e2', bgBot: '#a63872', rim: '#ffe6f2' },
  { id: 'volcano', name: '火山', emoji: '🌋', image: './assets/items/volcano.png?v=3.1.0', bgTop: '#ff9a74', bgBot: '#7a2018', rim: '#ffd0b8' },
  { id: 'crystal', name: '水晶', emoji: '💎', image: './assets/items/crystal.png?v=3.1.0', bgTop: '#9ef6ff', bgBot: '#1e6e9c', rim: '#e0fcff' },
  { id: 'meteor', name: '陨石', emoji: '☄️', image: './assets/items/meteor.png?v=3.1.0', bgTop: '#ffd08e', bgBot: '#7d3a10', rim: '#ffe8c4' },
  { id: 'ufo', name: '飞碟', emoji: '🛸', image: './assets/items/ufo.png?v=3.1.0', bgTop: '#c4f0a8', bgBot: '#2d684c', rim: '#e6ffd6' },
  { id: 'astronaut', name: '宇航员', emoji: '🧑‍🚀', image: './assets/items/astronaut.png?v=3.1.0', bgTop: '#f2e8ff', bgBot: '#56448e', rim: '#ffffff' },
  { id: 'satellite', name: '卫星', emoji: '🛰️', image: './assets/items/satellite.png?v=3.1.0', bgTop: '#d4dcff', bgBot: '#38467a', rim: '#eef2ff' },
  { id: 'star', name: '星星', emoji: '⭐', image: './assets/items/star.png?v=3.1.0', bgTop: '#fff2a4', bgBot: '#c47b0e', rim: '#fff9cc' },
];

/** @type {Record<ItemId, ItemDef>} */
export const ITEM_MAP = /** @type {Record<ItemId, ItemDef>} */ (
  Object.fromEntries(ITEMS.map((it) => [it.id, it]))
);

/** @type {ItemId[]} */
export const NORMAL_ITEM_IDS = ITEMS.filter((it) => !it.skill).map((it) => it.id);
