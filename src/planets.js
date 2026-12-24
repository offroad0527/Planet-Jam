// @ts-check
/**
 * 20 颗 3D 实景天体档案（太阳系 10 + 银河深空 10）+ 35 种大中小实体比例 3D 物件字典
 * 星控消消乐 · Planet Jam v5.0.0
 */

/**
 * @typedef {
 *   'earth' | 'mars' | 'saturn' | 'moon' | 'jupiter' | 'neptune' | 'uranus' | 'sun' | 'blackhole' | 'prism'
 *   | 'mercury' | 'venus' | 'pluto' | 'titan' | 'europa' | 'proxima' | 'kepler' | 'pulsar' | 'crab' | 'milkyway'
 * } PlanetId
 * @typedef {'mountain' | 'fireball' | 'bolt' | 'hourglass' | 'rocket'} SkillKind
 * @typedef {
 *   SkillKind
 *   | 'tree' | 'cloud' | 'whale' | 'house' | 'flower' | 'volcano' | 'crystal' | 'meteor' | 'ufo' | 'astronaut' | 'satellite' | 'star'
 *   | 'penguin' | 'snowman' | 'polarbear' | 'castle' | 'snowflake' | 'cocoa' | 'icecream' | 'reindeer' | 'ski'
 *   | 'robot' | 'gear' | 'cube' | 'telescope' | 'compass' | 'battery' | 'radar' | 'capsule' | 'egg'
 * } ItemId
 * @typedef {{
 *   id: PlanetId;
 *   tier: 'solar' | 'galaxy';
 *   name: string;
 *   enName: string;
 *   desc: string;
 *   descEn: string;
 *   image: string;
 *   glow: string;
 *   special?: 'blackhole' | 'prism';
 * }} PlanetDef
 * @typedef {{
 *   id: ItemId;
 *   name: string;
 *   enName: string;
 *   emoji: string;
 *   image: string;
 *   sizeMult: number;
 *   mass: number;
 *   bgTop: string;
 *   bgBot: string;
 *   rim: string;
 *   skill?: SkillKind;
 *   skillLabel?: string;
 * }} ItemDef
 * @typedef {{
 *   id: SkillKind;
 *   name: string;
 *   enName: string;
 *   shortLabel: string;
 *   enShortLabel: string;
 *   image: string;
 * }} SkillDef
 */

/** @type {PlanetDef[]} */
export const PLANETS = [
  // ---- 第 1~25 关：太阳系巡航（10 颗） ----
  { id: 'earth', tier: 'solar', name: '地球', enName: 'Earth', desc: '蔚蓝海洋、翠绿大陆与白色云带交织的生命家园。', descEn: 'Blue oceans, green continents and drifting white clouds.', image: './assets/planets/earth.jpg?v=5.0.0', glow: 'rgba(72, 178, 255, 0.72)' },
  { id: 'mars', tier: 'solar', name: '火星', enName: 'Mars', desc: '铁红峡谷与白色极冠覆盖的荒漠行星。', descEn: 'Rust-red canyons capped by shimmering polar ice.', image: './assets/planets/mars.jpg?v=5.0.0', glow: 'rgba(235, 98, 56, 0.72)' },
  { id: 'saturn', tier: 'solar', name: '土星', enName: 'Saturn', desc: '身披暖金云带与璀璨冰岩光环的星海舞者。', descEn: 'Golden cloud bands encircled by dazzling icy rings.', image: './assets/planets/saturn.jpg?v=5.0.0', glow: 'rgba(242, 198, 112, 0.7)' },
  { id: 'moon', tier: 'solar', name: '月球', enName: 'Moon', desc: '遍布古老环形山与静谧月海的银灰卫士。', descEn: 'Silver sentinel etched with ancient craters.', image: './assets/planets/moon.jpg?v=5.0.0', glow: 'rgba(206, 218, 240, 0.65)' },
  { id: 'jupiter', tier: 'solar', name: '木星', enName: 'Jupiter', desc: '条纹汹涌的巨无霸气态行星，大红斑永不平息。', descEn: 'Colossal gas giant ruled by the Great Red Spot.', image: './assets/planets/jupiter.jpg?v=5.0.0', glow: 'rgba(224, 146, 86, 0.7)' },
  { id: 'neptune', tier: 'solar', name: '海王星', enName: 'Neptune', desc: '太阳系最深邃的钴蓝风暴世界。', descEn: 'Deep cobalt ice giant swept by supersonic winds.', image: './assets/planets/neptune.jpg?v=5.0.0', glow: 'rgba(66, 116, 255, 0.74)' },
  { id: 'uranus', tier: 'solar', name: '天王星', enName: 'Uranus', desc: '冰青色的淡雅气态巨人，携着竖倾细环静静滑行。', descEn: 'Pale cyan world gliding along a tilted delicate ring.', image: './assets/planets/uranus.jpg?v=5.0.0', glow: 'rgba(116, 224, 232, 0.72)' },
  { id: 'sun', tier: 'solar', name: '太阳', enName: 'Sun', desc: '熊熊燃烧的炽金恒星，灼热日冕照亮整片星河。', descEn: 'Blazing golden star illuminating the solar voyage.', image: './assets/planets/sun.jpg?v=5.0.0', glow: 'rgba(255, 192, 48, 0.82)' },
  { id: 'blackhole', tier: 'solar', name: '黑洞', enName: 'Black Hole', desc: '奇点吞噬光线的深空巨兽，紫金吸积盘缓缓旋转。', descEn: 'A cosmic singularity wrapped in a glowing accretion disk.', image: './assets/planets/blackhole.jpg?v=5.0.0', glow: 'rgba(182, 92, 255, 0.82)', special: 'blackhole' },
  { id: 'prism', tier: 'solar', name: '光体星球', enName: 'Prism Nova', desc: '七彩极光凝聚的传奇水晶星球，绽放璀璨棱镜光辉。', descEn: 'Legendary crystalline world radiating aurora light.', image: './assets/planets/prism.jpg?v=5.0.0', glow: 'rgba(255, 140, 232, 0.88)', special: 'prism' },

  // ---- 第 26~50 关：银河深空远征（10 颗新天体） ----
  { id: 'mercury', tier: 'galaxy', name: '水星', enName: 'Mercury', desc: '银灰陨石坑密布的疾速岩石行星。', descEn: 'Swift silver world scarred by countless craters.', image: './assets/planets/mercury.jpg?v=5.0.0', glow: 'rgba(196, 206, 224, 0.72)' },
  { id: 'venus', tier: 'galaxy', name: '金星', enName: 'Venus', desc: '金珀云层翻涌的炽热晨昏星。', descEn: 'Radiant golden-amber globe shrouded in thick clouds.', image: './assets/planets/venus.jpg?v=5.0.0', glow: 'rgba(255, 196, 92, 0.76)' },
  { id: 'pluto', tier: 'galaxy', name: '冥王星', enName: 'Pluto', desc: '携着冰原之心漂泊在太阳系边缘的矮行星。', descEn: 'Distant icy dwarf planet bearing a frozen heart plain.', image: './assets/planets/pluto.jpg?v=5.0.0', glow: 'rgba(218, 204, 192, 0.68)' },
  { id: 'titan', tier: 'galaxy', name: '泰坦星', enName: 'Titan', desc: '被琥珀色浓雾包裹的神秘土卫六。', descEn: 'Saturn’s mysterious moon cloaked in amber haze.', image: './assets/planets/titan.jpg?v=5.0.0', glow: 'rgba(246, 158, 72, 0.76)' },
  { id: 'europa', tier: 'galaxy', name: '木卫二', enName: 'Europa', desc: '冰壳裂缝下暗藏广袤海洋的珍珠卫星。', descEn: 'Cracked icy shell hiding a vast subsurface ocean.', image: './assets/planets/europa.jpg?v=5.0.0', glow: 'rgba(182, 228, 255, 0.75)' },
  { id: 'proxima', tier: 'galaxy', name: '比邻星 b', enName: 'Proxima b', desc: '沐浴暗红暮光的近邻系外岩石行星。', descEn: 'Crimson twilight exoplanet orbiting our nearest star.', image: './assets/planets/proxima.jpg?v=5.0.0', glow: 'rgba(222, 86, 72, 0.78)' },
  { id: 'kepler', tier: 'galaxy', name: '开普勒-22b', enName: 'Kepler-22b', desc: '蓝宝石般璀璨的深空海洋超级地球。', descEn: 'Sapphire ocean super-Earth wrapped in gentle clouds.', image: './assets/planets/kepler.jpg?v=5.0.0', glow: 'rgba(72, 168, 255, 0.82)' },
  { id: 'pulsar', tier: 'galaxy', name: '脉冲星', enName: 'Pulsar', desc: '双极喷射电青光束的高速中子灯塔。', descEn: 'Spinning neutron lighthouse beaming electric twin jets.', image: './assets/planets/pulsar.jpg?v=5.0.0', glow: 'rgba(92, 236, 255, 0.88)' },
  { id: 'crab', tier: 'galaxy', name: '蟹状星云', enName: 'Crab Nebula', desc: '超新星遗留的蓝橙交织绚丽星云网。', descEn: 'Supernova filament web glowing turquoise and crimson.', image: './assets/planets/crab.jpg?v=5.0.0', glow: 'rgba(255, 118, 86, 0.84)' },
  { id: 'milkyway', tier: 'galaxy', name: '银河核心', enName: 'Milky Way Core', desc: '第 50 关终极圣殿！亿万星辰凝聚的璀璨银心。', descEn: 'Level 50 finale: dazzling luminous heart of our galaxy.', image: './assets/planets/milkyway.jpg?v=5.0.0', glow: 'rgba(255, 222, 148, 0.92)', special: 'prism' },
];

export const SOLAR_PLANETS = PLANETS.filter((p) => p.tier === 'solar');
export const GALAXY_PLANETS = PLANETS.filter((p) => p.tier === 'galaxy');

/** @type {Record<PlanetId, PlanetDef>} */
export const PLANET_MAP = /** @type {Record<PlanetId, PlanetDef>} */ (
  Object.fromEntries(PLANETS.map((p) => [p.id, p]))
);

/** @type {Record<SkillKind, SkillDef>} */
export const SKILL_DEFS = {
  mountain: { id: 'mountain', name: '大山', enName: 'Mountain', shortLabel: '砸迷雾', enShortLabel: 'Fog', image: './assets/items/mountain.png?v=5.0.0' },
  fireball: { id: 'fireball', name: '火球', enName: 'Fireball', shortLabel: '融冰封', enShortLabel: 'Melt', image: './assets/items/fireball.png?v=5.0.0' },
  bolt: { id: 'bolt', name: '电磁', enName: 'EMP Bolt', shortLabel: '破盲/锁', enShortLabel: 'Break', image: './assets/items/bolt.png?v=5.0.0' },
  hourglass: { id: 'hourglass', name: '沙漏', enName: 'Hourglass', shortLabel: '+30秒', enShortLabel: '+30s', image: './assets/items/hourglass.png?v=5.0.0' },
  rocket: { id: 'rocket', name: '火箭', enName: 'Rocket', shortLabel: '消一组', enShortLabel: 'Clear', image: './assets/items/rocket.png?v=5.0.0' },
};

// 实体比例三档：大件(1.28, m=1.6) / 中件(1.02, m=1.0) / 小件(0.78, m=0.58)
/** @type {ItemDef[]} */
export const ITEMS = [
  // ---- 5 种技能 ----
  { id: 'mountain', name: '大山', enName: 'Mountain', emoji: '⛰️', image: './assets/items/mountain.png?v=5.0.0', sizeMult: 1.28, mass: 1.6, bgTop: '#c4b8ab', bgBot: '#594f47', rim: '#ffe4a8', skill: 'mountain', skillLabel: '砸雾' },
  { id: 'fireball', name: '火球', enName: 'Fireball', emoji: '🔥', image: './assets/items/fireball.png?v=5.0.0', sizeMult: 1.02, mass: 1.0, bgTop: '#ffb35c', bgBot: '#b83214', rim: '#ffe4a0', skill: 'fireball', skillLabel: '融冰' },
  { id: 'bolt', name: '电磁', enName: 'EMP Bolt', emoji: '⚡', image: './assets/items/bolt.png?v=5.0.0', sizeMult: 0.78, mass: 0.58, bgTop: '#8cf6ff', bgBot: '#1d6cc8', rim: '#e0ffff', skill: 'bolt', skillLabel: '破盲/锁' },
  { id: 'hourglass', name: '沙漏', enName: 'Hourglass', emoji: '⏳', image: './assets/items/hourglass.png?v=5.0.0', sizeMult: 1.02, mass: 1.0, bgTop: '#ffe694', bgBot: '#b5720c', rim: '#fff4b8', skill: 'hourglass', skillLabel: '+30s' },
  { id: 'rocket', name: '火箭', enName: 'Rocket', emoji: '🚀', image: './assets/items/rocket.png?v=5.0.0', sizeMult: 1.02, mass: 1.0, bgTop: '#9be4ff', bgBot: '#2154b8', rim: '#d4f6ff', skill: 'rocket', skillLabel: '消一组' },

  // ---- 套组 A：迷雾星云（12） ----
  { id: 'tree', name: '松树', enName: 'Pine Tree', emoji: '🌲', image: './assets/items/tree.png?v=5.0.0', sizeMult: 1.28, mass: 1.6, bgTop: '#7be8a2', bgBot: '#18633b', rim: '#c4ffd8' },
  { id: 'cloud', name: '白云', enName: 'Cloud', emoji: '☁️', image: './assets/items/cloud.png?v=5.0.0', sizeMult: 1.02, mass: 1.0, bgTop: '#e8f4ff', bgBot: '#769cc4', rim: '#ffffff' },
  { id: 'whale', name: '蓝鲸', enName: 'Whale', emoji: '🐳', image: './assets/items/whale.png?v=5.0.0', sizeMult: 1.28, mass: 1.6, bgTop: '#74c4ff', bgBot: '#15448e', rim: '#cbeaff' },
  { id: 'house', name: '小屋', enName: 'Cottage', emoji: '🏠', image: './assets/items/house.png?v=5.0.0', sizeMult: 1.28, mass: 1.6, bgTop: '#ffcaa4', bgBot: '#9e4228', rim: '#ffe4d0' },
  { id: 'flower', name: '星花', enName: 'Blossom', emoji: '🌸', image: './assets/items/flower.png?v=5.0.0', sizeMult: 0.78, mass: 0.58, bgTop: '#ffc4e2', bgBot: '#a63872', rim: '#ffe6f2' },
  { id: 'volcano', name: '火山', enName: 'Volcano', emoji: '🌋', image: './assets/items/volcano.png?v=5.0.0', sizeMult: 1.28, mass: 1.6, bgTop: '#ff9a74', bgBot: '#7a2018', rim: '#ffd0b8' },
  { id: 'crystal', name: '水晶', enName: 'Crystal', emoji: '💎', image: './assets/items/crystal.png?v=5.0.0', sizeMult: 0.78, mass: 0.58, bgTop: '#9ef6ff', bgBot: '#1e6e9c', rim: '#e0fcff' },
  { id: 'meteor', name: '陨石', enName: 'Meteor', emoji: '☄️', image: './assets/items/meteor.png?v=5.0.0', sizeMult: 1.02, mass: 1.0, bgTop: '#ffd08e', bgBot: '#7d3a10', rim: '#ffe8c4' },
  { id: 'ufo', name: '飞碟', enName: 'UFO', emoji: '🛸', image: './assets/items/ufo.png?v=5.0.0', sizeMult: 1.28, mass: 1.6, bgTop: '#c4f0a8', bgBot: '#2d684c', rim: '#e6ffd6' },
  { id: 'astronaut', name: '宇航员', enName: 'Astronaut', emoji: '🧑‍🚀', image: './assets/items/astronaut.png?v=5.0.0', sizeMult: 1.02, mass: 1.0, bgTop: '#f2e8ff', bgBot: '#56448e', rim: '#ffffff' },
  { id: 'satellite', name: '卫星', enName: 'Satellite', emoji: '🛰️', image: './assets/items/satellite.png?v=5.0.0', sizeMult: 1.02, mass: 1.0, bgTop: '#d4dcff', bgBot: '#38467a', rim: '#eef2ff' },
  { id: 'star', name: '星星', enName: 'Star', emoji: '⭐', image: './assets/items/star.png?v=5.0.0', sizeMult: 0.78, mass: 0.58, bgTop: '#fff2a4', bgBot: '#c47b0e', rim: '#fff9cc' },

  // ---- 套组 B：极寒冰封（9） ----
  { id: 'penguin', name: '企鹅', enName: 'Penguin', emoji: '🐧', image: './assets/items/penguin.png?v=5.0.0', sizeMult: 1.28, mass: 1.6, bgTop: '#8cc4f0', bgBot: '#1d3658', rim: '#e6f4ff' },
  { id: 'snowman', name: '雪人', enName: 'Snowman', emoji: '⛄', image: './assets/items/snowman.png?v=5.0.0', sizeMult: 1.28, mass: 1.6, bgTop: '#ffffff', bgBot: '#8db4dc', rim: '#e8f4ff' },
  { id: 'polarbear', name: '北极熊', enName: 'Polar Bear', emoji: '🐻‍❄️', image: './assets/items/polarbear.png?v=5.0.0', sizeMult: 1.28, mass: 1.6, bgTop: '#f4f8ff', bgBot: '#8fa6c4', rim: '#ffffff' },
  { id: 'castle', name: '冰堡', enName: 'Ice Castle', emoji: '🏰', image: './assets/items/castle.png?v=5.0.0', sizeMult: 1.28, mass: 1.6, bgTop: '#a8e6ff', bgBot: '#306ca8', rim: '#e0f8ff' },
  { id: 'snowflake', name: '雪花', enName: 'Snowflake', emoji: '❄️', image: './assets/items/snowflake.png?v=5.0.0', sizeMult: 0.78, mass: 0.58, bgTop: '#b4f4ff', bgBot: '#2e7eb8', rim: '#ffffff' },
  { id: 'cocoa', name: '热可可', enName: 'Hot Cocoa', emoji: '☕', image: './assets/items/cocoa.png?v=5.0.0', sizeMult: 1.02, mass: 1.0, bgTop: '#d89b72', bgBot: '#6e341c', rim: '#ffe0c4' },
  { id: 'icecream', name: '冰淇淋', enName: 'Ice Cream', emoji: '🍦', image: './assets/items/icecream.png?v=5.0.0', sizeMult: 1.02, mass: 1.0, bgTop: '#c4eeff', bgBot: '#c89258', rim: '#fff4e0' },
  { id: 'reindeer', name: '驯鹿', enName: 'Reindeer', emoji: '🦌', image: './assets/items/reindeer.png?v=5.0.0', sizeMult: 1.02, mass: 1.0, bgTop: '#d99e6e', bgBot: '#6e421e', rim: '#ffe4c4' },
  { id: 'ski', name: '滑雪板', enName: 'Skis', emoji: '🎿', image: './assets/items/ski.png?v=5.0.0', sizeMult: 1.02, mass: 1.0, bgTop: '#ff9696', bgBot: '#8e242c', rim: '#ffdcdc' },

  // ---- 套组 C：暗影盲盒（9） ----
  { id: 'robot', name: '机器人', enName: 'Robot', emoji: '🤖', image: './assets/items/robot.png?v=5.0.0', sizeMult: 1.02, mass: 1.0, bgTop: '#9cd8ff', bgBot: '#2c5078', rim: '#e0f4ff' },
  { id: 'gear', name: '齿轮', enName: 'Gear', emoji: '⚙️', image: './assets/items/gear.png?v=5.0.0', sizeMult: 0.78, mass: 0.58, bgTop: '#f2ca78', bgBot: '#8c5c18', rim: '#ffefc4' },
  { id: 'cube', name: '魔方', enName: 'Cube', emoji: '🧊', image: './assets/items/cube.png?v=5.0.0', sizeMult: 1.02, mass: 1.0, bgTop: '#a8e2ff', bgBot: '#5644a8', rim: '#ffffff' },
  { id: 'telescope', name: '望远镜', enName: 'Telescope', emoji: '🔭', image: './assets/items/telescope.png?v=5.0.0', sizeMult: 1.28, mass: 1.6, bgTop: '#94b4f0', bgBot: '#223664', rim: '#dce8ff' },
  { id: 'compass', name: '罗盘', enName: 'Compass', emoji: '🧭', image: './assets/items/compass.png?v=5.0.0', sizeMult: 0.78, mass: 0.58, bgTop: '#ffe088', bgBot: '#8c5812', rim: '#fff4cc' },
  { id: 'battery', name: '电池', enName: 'Battery', emoji: '🔋', image: './assets/items/battery.png?v=5.0.0', sizeMult: 0.78, mass: 0.58, bgTop: '#88f2a8', bgBot: '#1c7840', rim: '#d8ffe4' },
  { id: 'radar', name: '雷达', enName: 'Radar', emoji: '📡', image: './assets/items/radar.png?v=5.0.0', sizeMult: 1.28, mass: 1.6, bgTop: '#cce0ff', bgBot: '#384c78', rim: '#ffffff' },
  { id: 'capsule', name: '能量舱', enName: 'Capsule', emoji: '🧪', image: './assets/items/capsule.png?v=5.0.0', sizeMult: 0.78, mass: 0.58, bgTop: '#7ef8f0', bgBot: '#146e78', rim: '#dcffff' },
  { id: 'egg', name: '外星蛋', enName: 'Alien Egg', emoji: '🥚', image: './assets/items/egg.png?v=5.0.0', sizeMult: 1.02, mass: 1.0, bgTop: '#7ce4d8', bgBot: '#1e5868', rim: '#ffe6a8' },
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
