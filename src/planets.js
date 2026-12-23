// @ts-check
/**
 * 10 颗 3D 实景天体档案 + 35 种 3D 立体小物件与 5 种技能字典（星控消消乐 · Planet Jam v4.0.0）
 * - 3 套主题物品池：迷雾星云（12）/ 极寒冰封（9）/ 暗影盲盒（9）
 * - 5 种主动技能物品：大山（砸雾）/ 太阳火球（融冰）/ 电磁脉冲（破盲盒&锁链）/ 沙漏（+30s）/ 火箭（消一组）
 */

/**
 * @typedef {'earth' | 'mars' | 'saturn' | 'moon' | 'jupiter' | 'neptune' | 'uranus' | 'sun' | 'blackhole' | 'prism'} PlanetId
 * @typedef {'mountain' | 'fireball' | 'bolt' | 'hourglass' | 'rocket'} SkillKind
 * @typedef {
 *   SkillKind
 *   | 'tree' | 'cloud' | 'whale' | 'house' | 'flower' | 'volcano' | 'crystal' | 'meteor' | 'ufo' | 'astronaut' | 'satellite' | 'star'
 *   | 'penguin' | 'snowman' | 'polarbear' | 'castle' | 'snowflake' | 'cocoa' | 'icecream' | 'reindeer' | 'ski'
 *   | 'robot' | 'gear' | 'cube' | 'telescope' | 'compass' | 'battery' | 'radar' | 'capsule' | 'egg'
 * } ItemId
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
 *   skill?: SkillKind;
 *   skillLabel?: string;
 * }} ItemDef
 * @typedef {{
 *   id: SkillKind;
 *   name: string;
 *   shortLabel: string;
 *   desc: string;
 *   image: string;
 * }} SkillDef
 */

/** @type {PlanetDef[]} */
export const PLANETS = [
  { id: 'earth', name: '地球', enName: 'Earth', desc: '蔚蓝海洋、翠绿大陆与白色云带交织的生命家园。', image: './assets/planets/earth.jpg?v=4.0.0', glow: 'rgba(72, 178, 255, 0.72)' },
  { id: 'mars', name: '火星', enName: 'Mars', desc: '铁红峡谷与白色极冠覆盖的荒漠行星。', image: './assets/planets/mars.jpg?v=4.0.0', glow: 'rgba(235, 98, 56, 0.72)' },
  { id: 'saturn', name: '土星', enName: 'Saturn', desc: '身披暖金云带与璀璨冰岩光环的星海舞者。', image: './assets/planets/saturn.jpg?v=4.0.0', glow: 'rgba(242, 198, 112, 0.7)' },
  { id: 'moon', name: '月球', enName: 'Moon', desc: '遍布古老环形山与静谧月海的银灰卫士。', image: './assets/planets/moon.jpg?v=4.0.0', glow: 'rgba(206, 218, 240, 0.65)' },
  { id: 'jupiter', name: '木星', enName: 'Jupiter', desc: '条纹汹涌的巨无霸气态行星，大红斑永不平息。', image: './assets/planets/jupiter.jpg?v=4.0.0', glow: 'rgba(224, 146, 86, 0.7)' },
  { id: 'neptune', name: '海王星', enName: 'Neptune', desc: '太阳系最深邃的钴蓝风暴世界。', image: './assets/planets/neptune.jpg?v=4.0.0', glow: 'rgba(66, 116, 255, 0.74)' },
  { id: 'uranus', name: '天王星', enName: 'Uranus', desc: '冰青色的淡雅气态巨人，携着竖倾细环静静滑行。', image: './assets/planets/uranus.jpg?v=4.0.0', glow: 'rgba(116, 224, 232, 0.72)' },
  { id: 'sun', name: '太阳', enName: 'Sun', desc: '熊熊燃烧的炽金恒星，灼热日冕照亮整片星河。', image: './assets/planets/sun.jpg?v=4.0.0', glow: 'rgba(255, 192, 48, 0.82)' },
  { id: 'blackhole', name: '黑洞', enName: 'Black Hole', desc: '奇点吞噬光线的深空巨兽，紫金吸积盘缓缓旋转。', image: './assets/planets/blackhole.jpg?v=4.0.0', glow: 'rgba(182, 92, 255, 0.82)', special: 'blackhole' },
  { id: 'prism', name: '光体星球', enName: 'Prism Nova', desc: '七彩极光凝聚的传奇水晶星球，绽放璀璨棱镜光辉。', image: './assets/planets/prism.jpg?v=4.0.0', glow: 'rgba(255, 140, 232, 0.88)', special: 'prism' },
];

/** @type {Record<PlanetId, PlanetDef>} */
export const PLANET_MAP = /** @type {Record<PlanetId, PlanetDef>} */ (
  Object.fromEntries(PLANETS.map((p) => [p.id, p]))
);

/** @type {Record<SkillKind, SkillDef>} */
export const SKILL_DEFS = {
  mountain: { id: 'mountain', name: '大山', shortLabel: '砸迷雾', desc: '从天而降震碎全部星云迷雾，并抖松活跃层', image: './assets/items/mountain.png?v=4.0.0' },
  fireball: { id: 'fireball', name: '火球', shortLabel: '融冰封', desc: '烈焰席卷星球，瞬间融化所有极寒冰封外壳', image: './assets/items/fireball.png?v=4.0.0' },
  bolt: { id: 'bolt', name: '电磁', shortLabel: '破盲/锁', desc: '震开全部星尘盲盒，并斩断全场引力双子锁链', image: './assets/items/bolt.png?v=4.0.0' },
  hourglass: { id: 'hourglass', name: '沙漏', shortLabel: '+30秒', desc: '时光倒流，立即为本关倒计时增加 30 秒', image: './assets/items/hourglass.png?v=4.0.0' },
  rocket: { id: 'rocket', name: '火箭', shortLabel: '消一组', desc: '自动清除 1 组 3 个相同物品（优先凑齐槽内）', image: './assets/items/rocket.png?v=4.0.0' },
};

/** @type {ItemDef[]} */
export const ITEMS = [
  // ---- 5 种主动技能物品 ----
  { id: 'mountain', name: '大山', emoji: '⛰️', image: './assets/items/mountain.png?v=4.0.0', bgTop: '#c4b8ab', bgBot: '#594f47', rim: '#ffe4a8', skill: 'mountain', skillLabel: '砸雾' },
  { id: 'fireball', name: '火球', emoji: '🔥', image: './assets/items/fireball.png?v=4.0.0', bgTop: '#ffb35c', bgBot: '#b83214', rim: '#ffe4a0', skill: 'fireball', skillLabel: '融冰' },
  { id: 'bolt', name: '电磁', emoji: '⚡', image: './assets/items/bolt.png?v=4.0.0', bgTop: '#8cf6ff', bgBot: '#1d6cc8', rim: '#e0ffff', skill: 'bolt', skillLabel: '破盲/锁' },
  { id: 'hourglass', name: '沙漏', emoji: '⏳', image: './assets/items/hourglass.png?v=4.0.0', bgTop: '#ffe694', bgBot: '#b5720c', rim: '#fff4b8', skill: 'hourglass', skillLabel: '+30s' },
  { id: 'rocket', name: '火箭', emoji: '🚀', image: './assets/items/rocket.png?v=4.0.0', bgTop: '#9be4ff', bgBot: '#2154b8', rim: '#d4f6ff', skill: 'rocket', skillLabel: '消一组' },

  // ---- 套组 A：迷雾星云（12） ----
  { id: 'tree', name: '松树', emoji: '🌲', image: './assets/items/tree.png?v=4.0.0', bgTop: '#7be8a2', bgBot: '#18633b', rim: '#c4ffd8' },
  { id: 'cloud', name: '白云', emoji: '☁️', image: './assets/items/cloud.png?v=4.0.0', bgTop: '#e8f4ff', bgBot: '#769cc4', rim: '#ffffff' },
  { id: 'whale', name: '蓝鲸', emoji: '🐳', image: './assets/items/whale.png?v=4.0.0', bgTop: '#74c4ff', bgBot: '#15448e', rim: '#cbeaff' },
  { id: 'house', name: '小屋', emoji: '🏠', image: './assets/items/house.png?v=4.0.0', bgTop: '#ffcaa4', bgBot: '#9e4228', rim: '#ffe4d0' },
  { id: 'flower', name: '星花', emoji: '🌸', image: './assets/items/flower.png?v=4.0.0', bgTop: '#ffc4e2', bgBot: '#a63872', rim: '#ffe6f2' },
  { id: 'volcano', name: '火山', emoji: '🌋', image: './assets/items/volcano.png?v=4.0.0', bgTop: '#ff9a74', bgBot: '#7a2018', rim: '#ffd0b8' },
  { id: 'crystal', name: '水晶', emoji: '💎', image: './assets/items/crystal.png?v=4.0.0', bgTop: '#9ef6ff', bgBot: '#1e6e9c', rim: '#e0fcff' },
  { id: 'meteor', name: '陨石', emoji: '☄️', image: './assets/items/meteor.png?v=4.0.0', bgTop: '#ffd08e', bgBot: '#7d3a10', rim: '#ffe8c4' },
  { id: 'ufo', name: '飞碟', emoji: '🛸', image: './assets/items/ufo.png?v=4.0.0', bgTop: '#c4f0a8', bgBot: '#2d684c', rim: '#e6ffd6' },
  { id: 'astronaut', name: '宇航员', emoji: '🧑‍🚀', image: './assets/items/astronaut.png?v=4.0.0', bgTop: '#f2e8ff', bgBot: '#56448e', rim: '#ffffff' },
  { id: 'satellite', name: '卫星', emoji: '🛰️', image: './assets/items/satellite.png?v=4.0.0', bgTop: '#d4dcff', bgBot: '#38467a', rim: '#eef2ff' },
  { id: 'star', name: '星星', emoji: '⭐', image: './assets/items/star.png?v=4.0.0', bgTop: '#fff2a4', bgBot: '#c47b0e', rim: '#fff9cc' },

  // ---- 套组 B：极寒冰封（9） ----
  { id: 'penguin', name: '企鹅', emoji: '🐧', image: './assets/items/penguin.png?v=4.0.0', bgTop: '#8cc4f0', bgBot: '#1d3658', rim: '#e6f4ff' },
  { id: 'snowman', name: '雪人', emoji: '⛄', image: './assets/items/snowman.png?v=4.0.0', bgTop: '#ffffff', bgBot: '#8db4dc', rim: '#e8f4ff' },
  { id: 'polarbear', name: '北极熊', emoji: '🐻‍❄️', image: './assets/items/polarbear.png?v=4.0.0', bgTop: '#f4f8ff', bgBot: '#8fa6c4', rim: '#ffffff' },
  { id: 'castle', name: '冰堡', emoji: '🏰', image: './assets/items/castle.png?v=4.0.0', bgTop: '#a8e6ff', bgBot: '#306ca8', rim: '#e0f8ff' },
  { id: 'snowflake', name: '雪花', emoji: '❄️', image: './assets/items/snowflake.png?v=4.0.0', bgTop: '#b4f4ff', bgBot: '#2e7eb8', rim: '#ffffff' },
  { id: 'cocoa', name: '热可可', emoji: '☕', image: './assets/items/cocoa.png?v=4.0.0', bgTop: '#d89b72', bgBot: '#6e341c', rim: '#ffe0c4' },
  { id: 'icecream', name: '冰淇淋', emoji: '🍦', image: './assets/items/icecream.png?v=4.0.0', bgTop: '#c4eeff', bgBot: '#c89258', rim: '#fff4e0' },
  { id: 'reindeer', name: '驯鹿', emoji: '🦌', image: './assets/items/reindeer.png?v=4.0.0', bgTop: '#d99e6e', bgBot: '#6e421e', rim: '#ffe4c4' },
  { id: 'ski', name: '滑雪板', emoji: '🎿', image: './assets/items/ski.png?v=4.0.0', bgTop: '#ff9696', bgBot: '#8e242c', rim: '#ffdcdc' },

  // ---- 套组 C：暗影盲盒 / 科幻工坊（9） ----
  { id: 'robot', name: '机器人', emoji: '🤖', image: './assets/items/robot.png?v=4.0.0', bgTop: '#9cd8ff', bgBot: '#2c5078', rim: '#e0f4ff' },
  { id: 'gear', name: '齿轮', emoji: '⚙️', image: './assets/items/gear.png?v=4.0.0', bgTop: '#f2ca78', bgBot: '#8c5c18', rim: '#ffefc4' },
  { id: 'cube', name: '魔方', emoji: '🧊', image: './assets/items/cube.png?v=4.0.0', bgTop: '#a8e2ff', bgBot: '#5644a8', rim: '#ffffff' },
  { id: 'telescope', name: '望远镜', emoji: '🔭', image: './assets/items/telescope.png?v=4.0.0', bgTop: '#94b4f0', bgBot: '#223664', rim: '#dce8ff' },
  { id: 'compass', name: '罗盘', emoji: '🧭', image: './assets/items/compass.png?v=4.0.0', bgTop: '#ffe088', bgBot: '#8c5812', rim: '#fff4cc' },
  { id: 'battery', name: '电池', emoji: '🔋', image: './assets/items/battery.png?v=4.0.0', bgTop: '#88f2a8', bgBot: '#1c7840', rim: '#d8ffe4' },
  { id: 'radar', name: '雷达', emoji: '📡', image: './assets/items/radar.png?v=4.0.0', bgTop: '#cce0ff', bgBot: '#384c78', rim: '#ffffff' },
  { id: 'capsule', name: '能量舱', emoji: '🧪', image: './assets/items/capsule.png?v=4.0.0', bgTop: '#7ef8f0', bgBot: '#146e78', rim: '#dcffff' },
  { id: 'egg', name: '外星蛋', emoji: '🥚', image: './assets/items/egg.png?v=4.0.0', bgTop: '#7ce4d8', bgBot: '#1e5868', rim: '#ffe6a8' },
];

/** @type {Record<ItemId, ItemDef>} */
export const ITEM_MAP = /** @type {Record<ItemId, ItemDef>} */ (
  Object.fromEntries(ITEMS.map((it) => [it.id, it]))
);

/** @type {{ nebula: ItemId[]; arctic: ItemId[]; scifi: ItemId[] }} */
export const SECTOR_ITEMS = {
  nebula: ['tree', 'cloud', 'whale', 'house', 'flower', 'volcano', 'crystal', 'meteor', 'ufo', 'astronaut', 'satellite', 'star'],
  arctic: ['penguin', 'snowman', 'polarbear', 'castle', 'snowflake', 'cocoa', 'icecream', 'reindeer', 'ski'],
  scifi: ['robot', 'gear', 'cube', 'telescope', 'compass', 'battery', 'radar', 'capsule', 'egg'],
};

/** @type {ItemId[]} */
export const NORMAL_ITEM_IDS = [...SECTOR_ITEMS.nebula, ...SECTOR_ITEMS.arctic, ...SECTOR_ITEMS.scifi];
