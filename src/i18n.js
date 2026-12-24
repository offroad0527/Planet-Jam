// @ts-check
/**
 * 双语国际化模块（星控消消乐 · Planet Jam v5.0.0）
 * - 默认英文 ('en')，主界面右上角可一键切换中文 ('zh') 并自动保存
 */

const LANG_KEY = 'planet_jam_lang';

/** @typedef {'en' | 'zh'} Lang */

/** @type {Lang} */
let currentLang = 'en';
try {
  const saved = window.localStorage.getItem(LANG_KEY);
  if (saved === 'zh' || saved === 'en') currentLang = saved;
} catch {
  currentLang = 'en';
}

/** @returns {Lang} */
export function getLang() {
  return currentLang;
}

/** @param {Lang} lang */
export function setLang(lang) {
  currentLang = lang === 'zh' ? 'zh' : 'en';
  try {
    window.localStorage.setItem(LANG_KEY, currentLang);
  } catch {
    // ignore
  }
  document.documentElement.lang = currentLang === 'zh' ? 'zh-CN' : 'en';
}

/** @returns {Lang} */
export function toggleLang() {
  setLang(currentLang === 'en' ? 'zh' : 'en');
  return currentLang;
}

/**
 * 按当前语言选取文案
 * @param {string} zh
 * @param {string} en
 */
export function pickText(zh, en) {
  return currentLang === 'zh' ? zh : en;
}

/** @type {Record<Lang, Record<string, string>>} */
const DICT = {
  en: {
    brandTitle: 'Planet Jam',
    brandSub: 'v5.0.0 · 50 Levels',
    langToggle: '中文',
    routeDesc: '50-level galaxy voyage · Real scale & tilt gravity · Match 3!',
    startCta: '🚀 Play Level {lv}',
    jumpCurrent: 'Current',
    backHome: '← Map',
    leftCount: '{n} left',
    levelTitle: '{boss}Lv {lv} · {planet} ({sector})',
    dockLabel: 'Level Skills (reset each level)',
    shakeName: 'Shake',
    undoName: 'Undo',
    usedUp: 'Used',
    adTag: 'AD×1',
    fogLabel: 'Nebula Fog',
    trayHeader: 'Tray ({cur}/{cap}) · Match 3',
    pauseTitle: 'Paused',
    pauseDesc: 'Timer and planet spin are frozen.',
    resume: 'Resume',
    restart: 'Restart',
    returnMap: 'Back to Map',
    codexTitle: '🪐 3D Celestial Codex',
    codexSub: 'Discovered {cur} / {total} 3D worlds',
    undiscovered: 'Locked',
    close: 'Close',
    discKicker: '✨ NEW 3D WORLD UNLOCKED ✨',
    discBtn: 'Collect & Continue',
    winTitle: 'Planet Cleared!',
    winSummary: 'Time {time} · Best Combo ×{combo}',
    nextLevel: 'Next Level',
    replay: 'Play Again',
    failTimeTitle: "Time's Up!",
    failFullTitle: 'Tray Full!',
    failTimeDesc: 'So close! (1 revive per level)',
    failFullDesc: 'All 7 tray slots are full. (1 revive per level)',
    reviveTray: 'Watch Ad: Return 3 Items (1×)',
    reviveTime: 'Watch Ad: +30 Seconds (1×)',
    introOk: 'Got it! Start Level',
    lockedToast: 'Clear Level {cur} first to unlock Level {target}!',
    routePeak: '👑 Lv 50 Milky Way Finale · Deep Space opens at Lv 26',
    galaxyPortal: '🌌 Milky Way Deep-Space Portal · Lv 26–50',
    tagBoss: 'Boss',
    tagFinalBoss: 'Finale',
    tagFog: 'Fog + Peak',
    tagIce: 'Ice + Fire',
    tagMystery: 'Box + EMP',
    tagChain: 'Twin Chains',
    tagGalaxy: 'Galaxy!',
    tagMixed: 'Mixed',
    tagCurrent: 'Now · {planet}',
    sec_0: 'Sector 1 · Low Orbit',
    sec_1: 'Sector 2 · Asteroid Belt',
    sec_2: 'Sector 3 · Frost Rings',
    sec_3: 'Sector 4 · Dark Nebula',
    sec_4: 'Sector 5 · Gravity Chain',
    sec_5: 'Sector 6 · Inner Galaxy',
    sec_6: 'Sector 7 · Frozen Moons',
    sec_7: 'Sector 8 · Exoplanet Rim',
    sec_8: 'Sector 9 · Pulsar Rift',
    sec_9: 'Sector 10 · Galactic Core',
    sector_nebula: 'Nebula',
    sector_arctic: 'Arctic',
    sector_scifi: 'Sci-Fi',
    sector_chain: 'Chains',
    sector_mixed: 'Mixed',
    tipLv1: 'Drag planet to spin, Space/shake to tumble, match 3!',
    toastDeepLocked: 'Clear upper items to unlock this deeper layer!',
    toastFogBlock: 'Hidden in nebula fog! Match 3 Mountains to smash it.',
    toastBoxBlock: 'Mystery Box! Shake / press Space 2× or use EMP Bolt.',
    toastIceBlock: 'Frozen! Match 3 nearby to crack, or use Fireball.',
    toastCoverBlock: 'Clear the item on top first!',
    toastChainFull: 'Twin Chains need 2 free slots in the tray!',
    toastChainBlock: 'Both chained items must be uncovered first!',
    toastBoxPop: 'Cracked open {n} mystery box(es)!',
    toastNeedSkill: 'Match 3 {name} items on the planet first!',
    toastShakeUsed: 'Shake booster used on this level',
    toastShakeDone: 'Shuffled active layer & cracked boxes!',
    toastUndoUsed: 'Undo booster used on this level',
    toastUndoNone: 'Nothing to undo right now',
    toastUndoDone: 'Returned 1 item to the planet',
    toastReviveTray: 'Returned {n} items! Keep going!',
    toastReviveTime: '+30 seconds added! Go!',
    toastMotionOn: 'Motion tilt enabled! Tilt or shake your phone.',
    toastMotionActive: 'Shook active layer! (Tilt phone / Space key)',
    toastMotionDesktop: 'Jiggled! Press Space or drag planet on desktop.',
    toastMotionDenied: 'Motion denied — tap here anytime to shake.',
    bannerSkillGot: '✨ {name} ready (×{cnt})! Tap skill dock to fire.',
    bannerFogBack: '✨ Another nebula fog drifted in!',
    bannerFogSmash: '⛰️ Smashed all nebula fog!',
    bannerFogJolt: '⛰️ Shockwave loosened the active pile!',
    bannerIceMelt: '🔥 Fireball melted {n} frozen item(s)!',
    bannerIceNone: '🔥 Fireball unleashed!',
    bannerTimePlus: '⏳ Hourglass: +30 seconds!',
    bannerBoltMix: '⚡ {msg}',
    floatMatch: '{name} ×{combo}!',
    floatMatchOne: '{name} Clear!',
    floatFogClear: 'Smashed {n} fog!',
    floatFogJolt: 'Pile loosened!',
    floatIceMelt: 'Melted {n} ice!',
    floatIceNone: 'Solar blast!',
    floatTimePlus: '+30s!',
    floatRocket: 'Cleared 3 {name}!',
    boltReveal: 'opened {n} boxes',
    boltCut: 'cut {n} chains',
    boltEmpty: 'EMP pulse fired!',
  },
  zh: {
    brandTitle: '星控消消乐',
    brandSub: 'Planet Jam · v5.0.0',
    langToggle: 'EN',
    routeDesc: '50 关银河远征 · 真实比例与倾斜重力 · 3 个相同消除',
    startCta: '🚀 开始第 {lv} 关',
    jumpCurrent: '当前关',
    backHome: '← 航线',
    leftCount: '剩 {n} 件',
    levelTitle: '{boss}第 {lv} 关 · {planet}（{sector}）',
    dockLabel: '本关技能槽（随星域切换，下关清零）',
    shakeName: '摇散',
    undoName: '撤回',
    usedUp: '已用完',
    adTag: 'AD×1',
    fogLabel: '星云迷雾',
    trayHeader: '抓取槽 ({cur}/{cap}) · 3 个相同自动合成',
    pauseTitle: '已暂停',
    pauseDesc: '倒计时与星球旋转已冻结，随时继续挑战',
    resume: '继续游玩',
    restart: '重玩本关',
    returnMap: '返回通天航线',
    codexTitle: '🪐 3D 天体图鉴',
    codexSub: '已点亮 {cur} / {total} 颗 3D 立体天体',
    undiscovered: '未点亮',
    close: '关闭',
    discKicker: '✨ 解锁 3D 天体档案 ✨',
    discBtn: '收入图鉴并继续',
    winTitle: '星球已清空！',
    winSummary: '用时 {time} · 最高连击 ×{combo}',
    nextLevel: '前往下一关',
    replay: '再玩一次',
    failTimeTitle: '倒计时结束',
    failFullTitle: '抓取槽已满',
    failTimeDesc: '差一点点就能清空啦！（每关限复活 1 次）',
    failFullDesc: '7 格槽位已满无法合成（每关限复活 1 次）',
    reviveTray: '看广告退回 3 件物品（限1次）',
    reviveTime: '看广告加时 +30 秒（限1次）',
    introOk: '我知道了，开始挑战',
    lockedToast: '请先通关第 {cur} 关，再解锁第 {target} 关！',
    routePeak: '👑 第 50 关银河核心终章 · 26 关开启深空星体',
    galaxyPortal: '🌌 银河深空光门 · 第 26~50 关',
    tagBoss: '超难 Boss',
    tagFinalBoss: '终极核心',
    tagFog: '迷雾+大山',
    tagIce: '冰封+火球',
    tagMystery: '盲盒+电磁',
    tagChain: '双子锁链',
    tagGalaxy: '深空启程',
    tagMixed: '混合挑战',
    tagCurrent: '当前 · {planet}',
    sec_0: '第 1 星域 · 近地轨道',
    sec_1: '第 2 星域 · 小行星带',
    sec_2: '第 3 星域 · 极寒冰环',
    sec_3: '第 4 星域 · 暗影星云',
    sec_4: '第 5 星域 · 引力锁链',
    sec_5: '第 6 星域 · 银河内环',
    sec_6: '第 7 星域 · 冰封卫星',
    sec_7: '第 8 星域 · 系外边境',
    sec_8: '第 9 星域 · 脉冲裂隙',
    sec_9: '第 10 星域 · 银河核心',
    sector_nebula: '迷雾星云',
    sector_arctic: '极寒冰封',
    sector_scifi: '暗影盲盒',
    sector_chain: '引力锁链',
    sector_mixed: '混合星域',
    tipLv1: '拖动旋转星球或按空格摇晃，3 个相同自动消除！',
    toastDeepLocked: '先抓走上面一层物品，解锁底层！',
    toastFogBlock: '被星云迷雾遮住了！合成 3 座大山砸碎它',
    toastBoxBlock: '星尘盲盒！晃动手机/按空格 2 下震开，或用电磁脉冲',
    toastIceBlock: '被极寒冰封了！消除震裂冰壳，或合成火球融化',
    toastCoverBlock: '先抓走压在上面的物品哦',
    toastChainFull: '锁链物品需同时抓 2 个，抓取槽至少留 2 个空位！',
    toastChainBlock: '引力锁链绑定！另一端也要露出来才能一起抓起',
    toastBoxPop: '震开了 {n} 个星尘盲盒！',
    toastNeedSkill: '先在星球上集齐 3 个{name}即可合成！',
    toastShakeUsed: '本关摇散已用完',
    toastShakeDone: '已打散活跃层并震开盲盒！',
    toastUndoUsed: '本关撤回已用完',
    toastUndoNone: '当前没有可撤回的物品',
    toastUndoDone: '已将 1 件物品弹回星球',
    toastReviveTray: '已退回 {n} 件物品，继续冲刺！',
    toastReviveTime: '已续命 +30 秒，加油！',
    toastMotionOn: '📱 手机倾斜重力+摇晃体感已开启！歪歪手机试试吧',
    toastMotionActive: '已摇晃活跃层！（支持歪手机滑落 / 空格键）',
    toastMotionDesktop: '已手动晃动！电脑端按空格键或拖动旋转星球均可',
    toastMotionDenied: '未开启体感权限，点此按钮也可晃动',
    bannerSkillGot: '✨ 已合成 {name}（×{cnt}）！点下方技能栏释放',
    bannerFogBack: '✨ 边缘又飘来了一团星云迷雾！',
    bannerFogSmash: '⛰️ 迷雾已被大山震碎！',
    bannerFogJolt: '⛰️ 大山冲击抖松了活跃层物品！',
    bannerIceMelt: '🔥 太阳火球融化了 {n} 处冰封！',
    bannerIceNone: '🔥 太阳火球已激活（当前无冰封物品）',
    bannerTimePlus: '⏳ 时光沙漏生效：倒计时 +30 秒！',
    bannerBoltMix: '⚡ {msg}',
    floatMatch: '{name}消除 ×{combo}!',
    floatMatchOne: '{name}消除!',
    floatFogClear: '震碎 {n} 团星云迷雾！',
    floatFogJolt: '大山震松活跃层！',
    floatIceMelt: '融化 {n} 处极寒冰封！',
    floatIceNone: '烈焰席卷星球！',
    floatTimePlus: '时间 +30s!',
    floatRocket: '清除 3 个{name}!',
    boltReveal: '震开 {n} 个盲盒',
    boltCut: '斩断 {n} 组锁链',
    boltEmpty: '电磁脉冲释放！',
  },
};

/**
 * 读取翻译文本并插值 `{var}`
 * @param {string} key
 * @param {Record<string, string | number>} [vars]
 * @returns {string}
 */
export function t(key, vars) {
  let str = DICT[currentLang][key] ?? DICT.en[key] ?? key;
  if (vars) {
    for (const [k, v] of Object.entries(vars)) {
      str = str.replaceAll(`{${k}}`, String(v));
    }
  }
  return str;
}

/** @type {Record<string, { en: { badge: string; title: string; bullets: string[] }; zh: { badge: string; title: string; bullets: string[] } }>} */
const INTROS = {
  lv5: {
    en: { badge: '✨ NEW · Level 5', title: 'Nebula Fog & Mountain', bullets: ['Purple nebula fog blocks tapping underneath.', 'Match 3 Mountains to smash all fog at once!', 'Fog slowly regrows after a while, so stay sharp.'] },
    zh: { badge: '✨ 新玩法解锁 · 第 5 关', title: '星云迷雾 & ⛰️ 大山砸雾', bullets: ['紫雾会遮住下方物品，无法直接抓取。', '集齐 3 座「大山」获得技能卡，点击释放即可震碎全场迷雾！', '迷雾砸碎后过一会儿还会缓慢再生，记得留好大山哦。'] },
  },
  lv6: {
    en: { badge: '🧊 NEW · Level 6', title: 'Arctic Ice & Fireball', bullets: ['9 cute Arctic 3D toys join the pile!', 'Icy shells lock items until cracked.', 'Every match cracks 1 shell; Fireball melts ALL ice!'] },
    zh: { badge: '🧊 新星域解锁 · 第 6 关', title: '极寒冰封 & 🔥 太阳火球', bullets: ['全新极地萌物套组登场（企鹅、雪人、北极熊、冰堡等）！', '带蓝色冰壳的物品暂时无法直接抓取。', '每次消除 3 连都会震裂 1 块冰壳；合成「火球」更能一口气融化全场冰封！'] },
  },
  lv10: {
    en: { badge: '👑 BOSS · Level 10', title: '6-Layer Dual Hazard Pile', bullets: ['138 items across 6 deep layers — peel layer by layer!', 'Nebula Fog + Arctic Ice appear together.', 'Grab Hourglasses to add +30s when needed!'] },
    zh: { badge: '👑 超难 Boss 关 · 第 10 关', title: '6 层满盘厚堆 + 双障碍来袭', bullets: ['本关高达 138 件物品、6 层深埋堆叠，请逐层剥开解锁底层！', '星云迷雾 + 极寒冰封同时登场，建议优先合成「大山」「火球」破局。', '限时 03:15，记得抢抓「沙漏」续命 +30 秒！'] },
  },
  lv11: {
    en: { badge: '❓ NEW · Level 11', title: 'Mystery Box & EMP Bolt', bullets: ['9 new Sci-Fi 3D toys arrive!', 'Shake phone / press Space twice to crack open "?" boxes.', 'EMP Bolt opens ALL boxes (and cuts chains later)!'] },
    zh: { badge: '❓ 新星域解锁 · 第 11 关', title: '星尘盲盒 & ⚡ 电磁脉冲', bullets: ['全新科幻工坊套组登场（机器人、齿轮、魔方、望远镜等）！', '紫色「?」盲盒藏着随机物品，晃动手机 / 按空格键 2 下即可震开显形！', '合成「电磁脉冲」能瞬间震开全场盲盒，后续还能斩断锁链！'] },
  },
  lv20: {
    en: { badge: '⛓️ FINAL HAZARD · Level 20', title: 'Gravity Twin Chains', bullets: ['Neon-chained pairs MUST be grabbed together!', 'Keep both ends uncovered and 2 tray slots open.', 'EMP Bolt slices every chain on the planet!'] },
    zh: { badge: '⛓️ 终极新玩法 · 第 20 关', title: '引力双子锁链登场！', bullets: ['被霓虹锁链绑住的一对物品必须「两个一起抓起」！', '需确保两端都已露出且无遮挡，并且底部抓取槽至少有 2 个空位。', '合成「电磁脉冲」可以直接斩断全场锁链，解放被绑物品！'] },
  },
  lv26: {
    en: { badge: '🌌 MILESTONE · Level 26', title: 'Milky Way Deep Space', bullets: ['Solar System conquered! 10 new galactic 3D worlds await.', 'Explore Mercury, Venus, Europa, Pulsar, Crab Nebula & more!', 'Push to the Level 50 Milky Way Core finale!'] },
    zh: { badge: '🌌 里程碑 · 第 26 关', title: '踏入银河深空星域！', bullets: ['恭喜穿越太阳系！全新 10 颗深空 3D 天体图鉴已解锁。', '水星、金星、木卫二、脉冲星、蟹状星云等你点亮！', '向第 50 关终极「银河核心」发起冲刺吧！'] },
  },
  lv50: {
    en: { badge: '👑 FINALE · Level 50', title: 'Milky Way Core', bullets: ['198 real-scale 3D items across 7 deep layers!', 'All 4 hazards combined: Fog, Ice, Mystery Boxes & Chains.', 'Clear the Galactic Core to become a true Planet Master!'] },
    zh: { badge: '👑 终极里程碑 · 第 50 关', title: '银河核心终章！', bullets: ['198 件真实比例 3D 物件、7 层深空堆叠终极挑战！', '迷雾、冰封、盲盒、双子锁链四大玩法齐聚一堂。', '清空银河核心，点亮全部 20 颗 3D 天体图鉴！'] },
  },
};

/** @param {string} introKey */
export function getIntroContent(introKey) {
  const entry = INTROS[introKey] ?? INTROS.lv5;
  return entry[currentLang];
}
