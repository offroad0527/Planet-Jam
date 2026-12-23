// @ts-check
/**
 * 星控消消乐（Planet Jam）v4.0.0 入口
 * - 支持 4 套穿插星域玩法 + 新玩法教学弹窗（#intro-modal）
 * - 支持手机晃动体感（DeviceMotion）+ 电脑端 Space 空格键摇晃 + 鼠标旋转星球重力滑落
 * - 动态 3 格技能槽随星域套组切换，每关重置清零
 */

import * as audio from './audio.js?v=4.0.0';
import * as sdk from './sdk.js?v=4.0.0';
import { PlanetJamGame } from './game.js?v=4.0.0';
import { ITEM_MAP, PLANET_MAP, PLANETS, SKILL_DEFS } from './planets.js?v=4.0.0';
import { formatTime, renderRouteMap } from './mapView.js?v=4.0.0';

/** @typedef {import('./planets.js').PlanetId} PlanetId */
/** @typedef {import('./planets.js').SkillKind} SkillKind */
/** @typedef {import('./game.js').HudSnapshot} HudSnapshot */
/** @typedef {import('./levelGen.js').IntroModalInfo} IntroModalInfo */

const SAVE_KEY = 'planet_jam_save_v4';

/** @typedef {{ unlocked: number; bestTimes: Record<string, number>; discovered: PlanetId[] }} SaveData */

/** @returns {SaveData} */
function loadSave() {
  /** @type {SaveData} */
  const defaults = { unlocked: 1, bestTimes: {}, discovered: [] };
  try {
    const raw = window.localStorage.getItem(SAVE_KEY);
    if (!raw) return defaults;
    const p = JSON.parse(raw);
    return {
      unlocked: Math.max(1, Number(p?.unlocked) || 1),
      bestTimes: p?.bestTimes && typeof p.bestTimes === 'object' ? p.bestTimes : {},
      discovered: Array.isArray(p?.discovered) ? p.discovered : [],
    };
  } catch {
    return defaults;
  }
}

/** @param {SaveData} data */
function persistSave(data) {
  try { window.localStorage.setItem(SAVE_KEY, JSON.stringify(data)); } catch { /* 忽略 */ }
}

/** @param {string} id */
function mustEl(id) {
  const el = document.getElementById(id);
  if (!el) throw new Error(`Missing element: #${id}`);
  return el;
}

const homeView = mustEl('home-view');
const playView = mustEl('play-view');
const routeScroll = mustEl('route-scroll');
const routeCanvas = mustEl('route-canvas');
const btnStartCurrent = mustEl('btn-start-current');
const btnCodex = mustEl('btn-codex');
const codexCountEl = mustEl('codex-count');
const btnHomeSound = mustEl('btn-home-sound');

const btnBackHome = mustEl('btn-back-home');
const levelTitleEl = mustEl('level-title');
const progressTextEl = mustEl('progress-text');
const timerTextEl = mustEl('timer-text');
const btnMotion = mustEl('btn-motion');
const btnPause = mustEl('btn-pause');
const btnRestart = mustEl('btn-restart');
const btnSound = mustEl('btn-sound');
const canvas = /** @type {HTMLCanvasElement} */ (mustEl('game-canvas'));

const skillBtns = [mustEl('btn-skill-0'), mustEl('btn-skill-1'), mustEl('btn-skill-2')];
const skillImgs = [
  /** @type {HTMLImageElement} */ (mustEl('img-skill-0')),
  /** @type {HTMLImageElement} */ (mustEl('img-skill-1')),
  /** @type {HTMLImageElement} */ (mustEl('img-skill-2')),
];
const skillLbls = [mustEl('lbl-skill-0'), mustEl('lbl-skill-1'), mustEl('lbl-skill-2')];
const skillCnts = [mustEl('cnt-skill-0'), mustEl('cnt-skill-1'), mustEl('cnt-skill-2')];

const btnShake = /** @type {HTMLButtonElement} */ (mustEl('btn-shake'));
const tagShake = mustEl('tag-shake');
const btnUndo = /** @type {HTMLButtonElement} */ (mustEl('btn-undo'));
const tagUndo = mustEl('tag-undo');

const discoveryBannerEl = mustEl('discovery-banner');
const toastEl = mustEl('toast');

const discoveryModal = mustEl('discovery-modal');
const discImgEl = /** @type {HTMLImageElement} */ (mustEl('disc-img'));
const discTitleEl = mustEl('disc-title');
const discEnEl = mustEl('disc-en');
const discDescEl = mustEl('disc-desc');
const btnDiscOk = mustEl('btn-disc-ok');

const codexModal = mustEl('codex-modal');
const codexSubtitleEl = mustEl('codex-subtitle');
const codexGridEl = mustEl('codex-grid');
const btnCodexClose = mustEl('btn-codex-close');

const winModal = mustEl('win-modal');
const winPlanetImgEl = /** @type {HTMLImageElement} */ (mustEl('win-planet-img'));
const winSummaryEl = mustEl('win-summary');
const btnNextLevel = mustEl('btn-next-level');
const btnWinHome = mustEl('btn-win-home');
const btnWinReplay = mustEl('btn-win-replay');

const failModal = mustEl('fail-modal');
const failEmojiEl = mustEl('fail-emoji');
const failTitleEl = mustEl('fail-title');
const failDescEl = mustEl('fail-desc');
const btnReviveTray = mustEl('btn-revive-tray');
const btnReviveTime = mustEl('btn-revive-time');
const btnFailReplay = mustEl('btn-fail-replay');

const pauseModal = mustEl('pause-modal');
const btnPauseResume = mustEl('btn-pause-resume');
const btnPauseRestart = mustEl('btn-pause-restart');
const btnPauseHome = mustEl('btn-pause-home');

const introModal = mustEl('intro-modal');
const introBadgeEl = mustEl('intro-badge');
const introIconEl = /** @type {HTMLImageElement} */ (mustEl('intro-icon'));
const introTitleEl = mustEl('intro-title');
const introBulletsEl = mustEl('intro-bullets');
const btnIntroOk = mustEl('btn-intro-ok');

const save = loadSave();
/** @type {PlanetId | null} */
let pendingDiscovery = null;
/** @type {SkillKind[]} */
let activeSkillSlots = ['mountain', 'hourglass', 'rocket'];
/** @type {'idle' | 'active' | 'denied' | 'unsupported'} */
let motionState = 'idle';
let lastShakeEmit = 0;
/** @type {{ x: number; y: number; z: number } | null} */
let lastAcc = null;

/** @type {number | null} */
let toastTimer = null;
/** @param {string} msg */
function showToast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.add('show');
  if (toastTimer !== null) window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => { toastEl.classList.remove('show'); toastTimer = null; }, 1750);
}

/** @type {number | null} */
let bannerTimer = null;
/** @param {string} text */
function showBanner(text) {
  discoveryBannerEl.textContent = text;
  discoveryBannerEl.classList.add('show');
  if (bannerTimer !== null) window.clearTimeout(bannerTimer);
  bannerTimer = window.setTimeout(() => { discoveryBannerEl.classList.remove('show'); bannerTimer = null; }, 2400);
}

sdk.setSdkToastHandler(showToast);

function updateSoundIcons() {
  const g = audio.isMuted() ? '🔇' : '🔊';
  btnSound.textContent = g;
  btnHomeSound.textContent = g;
}

function updateCodexBadge() {
  codexCountEl.textContent = `${save.discovered.length}/${PLANETS.length}`;
}

function hideModals() {
  winModal.classList.add('hidden');
  failModal.classList.add('hidden');
  codexModal.classList.add('hidden');
  discoveryModal.classList.add('hidden');
  pauseModal.classList.add('hidden');
  introModal.classList.add('hidden');
}

/** @param {IntroModalInfo} intro */
function showIntroModal(intro) {
  introBadgeEl.textContent = intro.badge;
  introTitleEl.textContent = intro.title;
  const itemDef = ITEM_MAP[intro.iconItemId];
  introIconEl.src = itemDef?.image ?? './assets/items/mountain.png?v=4.0.0';
  introIconEl.alt = itemDef?.name ?? '新玩法';
  introBulletsEl.innerHTML = '';
  for (const text of intro.bullets) {
    const li = document.createElement('li');
    li.textContent = text;
    introBulletsEl.appendChild(li);
  }
  introModal.classList.remove('hidden');
}

/** @param {HudSnapshot['skillSlots']} slots @param {HudSnapshot['skillCounts']} counts */
function updateSkillButtons(slots, counts) {
  activeSkillSlots = slots.slice();
  for (let i = 0; i < 3; i++) {
    const kind = slots[i];
    const def = SKILL_DEFS[kind];
    const cnt = counts?.[kind] ?? 0;
    if (skillImgs[i].dataset.kind !== kind) {
      skillImgs[i].dataset.kind = kind;
      skillImgs[i].src = def.image;
      skillImgs[i].alt = def.name;
      skillLbls[i].textContent = def.shortLabel;
    }
    skillBtns[i].classList.toggle('ready', cnt > 0);
    skillCnts[i].textContent = `×${cnt}`;
    skillCnts[i].classList.toggle('hidden', cnt <= 0);
  }
}

/** @param {DeviceMotionEvent} e */
function handleDeviceMotion(e) {
  if (!game.active || game.paused || game.status !== 'playing') return;
  let ax = 0; let ay = 0; let mag = 0;
  const lin = e.acceleration;
  if (lin && typeof lin.x === 'number' && typeof lin.y === 'number') {
    const lm = Math.hypot(lin.x || 0, lin.y || 0, lin.z || 0);
    if (lm > 0.1) { ax = lin.x || 0; ay = lin.y || 0; mag = lm; }
  }
  if (mag === 0) {
    const grav = e.accelerationIncludingGravity;
    if (!grav || typeof grav.x !== 'number' || typeof grav.y !== 'number') return;
    if (lastAcc) {
      ax = (grav.x || 0) - lastAcc.x; ay = (grav.y || 0) - lastAcc.y;
      mag = Math.hypot(ax, ay, (grav.z || 0) - lastAcc.z);
    }
    lastAcc = { x: grav.x || 0, y: grav.y || 0, z: grav.z || 0 };
  }
  const now = performance.now();
  if (mag > 2.4 && now - lastShakeEmit > 95) {
    lastShakeEmit = now;
    game.applyPhoneShake(ax, -ay, Math.min(2.2, mag / 5.8));
  }
}

/** @param {boolean} manualTap */
async function requestMotionPermission(manualTap = false) {
  const triggerManualJiggle = () => {
    game.applyPhoneShake((Math.random() - 0.5) * 5, -2.0 + (Math.random() - 0.5) * 2.5, 1.3);
  };
  if (motionState === 'active') {
    if (manualTap) { triggerManualJiggle(); showToast('已摇晃活跃层！（手机可摇动 / 电脑可按空格键）'); }
    return true;
  }
  if (typeof window.DeviceMotionEvent === 'undefined') {
    motionState = 'unsupported';
    if (manualTap) { triggerManualJiggle(); showToast('已手动晃动！电脑端按空格键或拖动旋转星球均可'); }
    return false;
  }
  const DM = /** @type {any} */ (window.DeviceMotionEvent);
  if (typeof DM.requestPermission === 'function') {
    try {
      const res = await DM.requestPermission();
      if (res === 'granted') {
        window.addEventListener('devicemotion', handleDeviceMotion);
        motionState = 'active'; btnMotion.classList.add('active');
        if (manualTap) showToast('📱 手机摇晃体感已开启！使劲晃晃试试吧');
        return true;
      }
      motionState = 'denied';
      if (manualTap) { triggerManualJiggle(); showToast('未开启体感权限，点此按钮也可晃动'); }
      return false;
    } catch {
      if (manualTap) { triggerManualJiggle(); showToast('已手动晃动活跃层！'); }
      return false;
    }
  }
  window.addEventListener('devicemotion', handleDeviceMotion);
  motionState = 'active'; btnMotion.classList.add('active');
  if (manualTap) { triggerManualJiggle(); showToast('📱 晃动手机 / 按空格键 / 鼠标旋转即可抖散！'); }
  return true;
}

/** @param {PlanetId} planetId */
function showDiscoveryCard(planetId) {
  const def = PLANET_MAP[planetId];
  if (!def) return;
  discImgEl.src = def.image; discImgEl.alt = def.name;
  discTitleEl.textContent = def.name; discEnEl.textContent = def.enName; discDescEl.textContent = def.desc;
  discoveryModal.classList.remove('hidden');
}

function openCodex() {
  audio.playTap();
  codexSubtitleEl.textContent = `已点亮 ${save.discovered.length} / ${PLANETS.length} 颗 3D 立体天体`;
  codexGridEl.innerHTML = '';
  for (const p of PLANETS) {
    const unlocked = save.discovered.includes(p.id);
    const item = document.createElement('div');
    item.className = unlocked ? 'codex-item' : 'codex-item locked';
    item.style.setProperty('--orb-glow', p.glow);
    if (unlocked) {
      const img = document.createElement('img'); img.className = 'codex-orb-img'; img.src = p.image; img.alt = p.name;
      item.appendChild(img);
    } else {
      const orb = document.createElement('div'); orb.className = 'codex-orb'; orb.textContent = '?';
      item.appendChild(orb);
    }
    const name = document.createElement('div'); name.className = 'codex-name'; name.textContent = unlocked ? p.name : '未点亮';
    item.appendChild(name); codexGridEl.appendChild(item);
  }
  codexModal.classList.remove('hidden');
}

/** @param {HudSnapshot} hud */
function updateHud(hud) {
  const pDef = PLANET_MAP[hud.targetPlanetId];
  levelTitleEl.textContent = `${hud.isBoss ? '👑 ' : ''}第 ${hud.level} 关 · ${pDef?.name ?? ''}（${hud.sectorName}）`;
  progressTextEl.textContent = `剩 ${hud.aliveItems} 件`;
  timerTextEl.textContent = `⏱ ${formatTime(hud.timeLeft)}`;
  timerTextEl.classList.toggle('urgent', hud.timeLeft <= 20 && hud.status === 'playing');
  updateSkillButtons(hud.skillSlots, hud.skillCounts);

  const b = hud.boosterUsed;
  btnShake.disabled = b.shake; btnShake.classList.toggle('used', b.shake); tagShake.textContent = b.shake ? '已用完' : 'AD×1';
  btnUndo.disabled = b.undo || !hud.canUndo; btnUndo.classList.toggle('used', b.undo); tagUndo.textContent = b.undo ? '已用完' : 'AD×1';
}

const game = new PlanetJamGame(canvas, {
  onHudChange: updateHud,
  onBanner: showBanner,
  onToast: showToast,
  onIntro: showIntroModal,
  onWin: (hud) => {
    const key = String(hud.level);
    const prev = save.bestTimes[key];
    if (!prev || hud.elapsedSeconds < prev) save.bestTimes[key] = Math.max(1, hud.elapsedSeconds);
    save.unlocked = Math.max(save.unlocked, hud.level + 1);
    const pid = hud.targetPlanetId;
    const def = PLANET_MAP[pid] ?? PLANETS[0];
    if (!save.discovered.includes(pid)) { save.discovered.push(pid); pendingDiscovery = pid; }
    else pendingDiscovery = null;
    persistSave(save); updateCodexBadge();
    winPlanetImgEl.src = def.image; winPlanetImgEl.alt = def.name;
    winSummaryEl.textContent = `用时 ${formatTime(hud.elapsedSeconds)} · 最高连击 ×${hud.maxCombo}`;
    if (pendingDiscovery) showDiscoveryCard(pendingDiscovery);
    else winModal.classList.remove('hidden');
  },
  onFail: (hud) => {
    const isTime = hud.status === 'fail_time';
    failEmojiEl.textContent = isTime ? '⏰' : '🧺';
    failTitleEl.textContent = isTime ? '倒计时结束' : '抓取槽已满';
    failDescEl.textContent = isTime ? '差一点点就能清空啦！（每关限复活 1 次）' : '7 格槽位已满无法合成（每关限复活 1 次）';
    btnReviveTray.classList.toggle('hidden', isTime || hud.boosterUsed.reviveTray);
    btnReviveTime.classList.toggle('hidden', !isTime || hud.boosterUsed.reviveTime);
    failModal.classList.remove('hidden');
  },
});

function renderHome() {
  btnStartCurrent.textContent = `🚀 开始第 ${save.unlocked} 关`;
  updateCodexBadge();
  renderRouteMap(routeScroll, routeCanvas, {
    unlocked: save.unlocked, bestTimes: save.bestTimes,
    onSelectLevel: (lv) => startLevel(lv),
    onLockedLevel: (lv) => { audio.playBlocked(); showToast(`请先通关第 ${save.unlocked} 关，再解锁第 ${lv} 关！`); },
  });
}

function showHome() {
  hideModals(); game.setPaused(false); game.setActive(false);
  playView.classList.add('hidden'); homeView.classList.remove('hidden');
  renderHome();
}

/** @param {number} level */
function startLevel(level) {
  audio.playTap();
  if (motionState === 'idle') requestMotionPermission(false);
  hideModals(); homeView.classList.add('hidden'); playView.classList.remove('hidden');
  game.loadLevel(level);
}

// 电脑网页版：按空格键摇晃活跃层物品（类似晃动手机）
window.addEventListener('keydown', (e) => {
  if (e.code !== 'Space' && e.key !== ' ') return;
  if (!game.active || game.paused || game.status !== 'playing') return;
  e.preventDefault();
  game.applyPhoneShake((Math.random() - 0.5) * 5.5, -2.5 + (Math.random() - 0.5) * 3, 1.35);
});

btnStartCurrent.addEventListener('click', () => startLevel(save.unlocked));
btnCodex.addEventListener('click', openCodex);
btnCodexClose.addEventListener('click', () => { audio.playTap(); codexModal.classList.add('hidden'); });
btnDiscOk.addEventListener('click', () => {
  audio.playTap(); discoveryModal.classList.add('hidden');
  if (pendingDiscovery) { pendingDiscovery = null; winModal.classList.remove('hidden'); }
});
btnIntroOk.addEventListener('click', () => {
  audio.playTap(); introModal.classList.add('hidden'); game.setPaused(false);
});
btnBackHome.addEventListener('click', () => { audio.playTap(); showHome(); });
btnHomeSound.addEventListener('click', () => { audio.toggleMute(); updateSoundIcons(); });
btnSound.addEventListener('click', () => { audio.toggleMute(); updateSoundIcons(); });
btnMotion.addEventListener('click', () => { audio.playTap(); requestMotionPermission(true); });
btnPause.addEventListener('click', () => {
  if (game.status !== 'playing') return;
  audio.playTap(); game.setPaused(true); pauseModal.classList.remove('hidden');
});
btnPauseResume.addEventListener('click', () => { audio.playTap(); pauseModal.classList.add('hidden'); game.setPaused(false); });
btnPauseRestart.addEventListener('click', () => startLevel(game.level));
btnPauseHome.addEventListener('click', () => { audio.playTap(); showHome(); });
btnRestart.addEventListener('click', () => startLevel(game.level));

for (let i = 0; i < 3; i++) {
  skillBtns[i].addEventListener('click', () => game.useSkill(activeSkillSlots[i]));
}

btnShake.addEventListener('click', () => game.useShake());
btnUndo.addEventListener('click', () => game.useUndo());
btnNextLevel.addEventListener('click', () => startLevel(game.level + 1));
btnWinHome.addEventListener('click', () => { audio.playTap(); showHome(); });
btnWinReplay.addEventListener('click', () => startLevel(game.level));
btnReviveTray.addEventListener('click', async () => { if (await game.reviveClearThree()) hideModals(); });
btnReviveTime.addEventListener('click', async () => { if (await game.reviveAddTime()) hideModals(); });
btnFailReplay.addEventListener('click', () => startLevel(game.level));

updateSoundIcons();
sdk.init().finally(() => { showHome(); });
