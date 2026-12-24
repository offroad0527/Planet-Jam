// @ts-check
/**
 * 星控消消乐（Planet Jam）v5.0.0 入口
 * - 默认英文 ('en')，主界面右上角一键切换中文 ('zh')
 * - 50 关银河深空远征 + 20 颗 3D 天体图鉴 + 实时倾斜重力 + Space 空格摇晃
 */

import * as audio from './audio.js?v=5.0.0';
import * as sdk from './sdk.js?v=5.0.0';
import { PlanetJamGame } from './game.js?v=5.0.0';
import { ITEM_MAP, PLANET_MAP, PLANETS, SKILL_DEFS } from './planets.js?v=5.0.0';
import { formatTime, renderRouteMap, scrollToCurrentNode } from './mapView.js?v=5.0.0';
import { getIntroContent, pickText, setLang, getLang, t, toggleLang } from './i18n.js?v=5.0.0';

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
  } catch { return defaults; }
}

/** @param {SaveData} data */
function persistSave(data) {
  try { window.localStorage.setItem(SAVE_KEY, JSON.stringify(data)); } catch { /* ignore */ }
}

/** @param {string} id */
function mustEl(id) {
  const el = document.getElementById(id);
  if (!el) throw new Error(`Missing element: #${id}`);
  return el;
}

const brandTitleEl = mustEl('brand-title');
const brandSubEl = mustEl('brand-sub');
const routeDescEl = mustEl('route-desc');
const btnLang = mustEl('btn-lang');
const btnJumpCurrent = mustEl('btn-jump-current');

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
const dockLabelEl = mustEl('dock-label');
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
const nameShakeEl = mustEl('name-shake');
const tagShake = mustEl('tag-shake');
const btnUndo = /** @type {HTMLButtonElement} */ (mustEl('btn-undo'));
const nameUndoEl = mustEl('name-undo');
const tagUndo = mustEl('tag-undo');

const discoveryBannerEl = mustEl('discovery-banner');
const toastEl = mustEl('toast');

const discoveryModal = mustEl('discovery-modal');
const discKickerEl = mustEl('disc-kicker');
const discImgEl = /** @type {HTMLImageElement} */ (mustEl('disc-img'));
const discTitleEl = mustEl('disc-title');
const discEnEl = mustEl('disc-en');
const discDescEl = mustEl('disc-desc');
const btnDiscOk = mustEl('btn-disc-ok');

const codexModal = mustEl('codex-modal');
const codexTitleEl = mustEl('codex-title');
const codexSubtitleEl = mustEl('codex-subtitle');
const codexGridEl = mustEl('codex-grid');
const btnCodexClose = mustEl('btn-codex-close');

const winModal = mustEl('win-modal');
const winTitleEl = mustEl('win-title');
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
const pauseTitleEl = mustEl('pause-title');
const pauseDescEl = mustEl('pause-desc');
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
  toastEl.textContent = msg; toastEl.classList.add('show');
  if (toastTimer !== null) window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => { toastEl.classList.remove('show'); toastTimer = null; }, 1750);
}

/** @type {number | null} */
let bannerTimer = null;
/** @param {string} text */
function showBanner(text) {
  discoveryBannerEl.textContent = text; discoveryBannerEl.classList.add('show');
  if (bannerTimer !== null) window.clearTimeout(bannerTimer);
  bannerTimer = window.setTimeout(() => { discoveryBannerEl.classList.remove('show'); bannerTimer = null; }, 2400);
}

sdk.setSdkToastHandler(showToast);

function applyStaticI18n() {
  document.title = getLang() === 'zh' ? '星控消消乐 · Planet Jam' : 'Planet Jam · 3D Match Voyage';
  brandTitleEl.textContent = t('brandTitle');
  brandSubEl.textContent = t('brandSub');
  btnLang.textContent = t('langToggle');
  routeDescEl.textContent = t('routeDesc');
  btnJumpCurrent.textContent = `📍 ${t('jumpCurrent')}`;
  btnBackHome.textContent = t('backHome');
  dockLabelEl.textContent = t('dockLabel');
  nameShakeEl.textContent = t('shakeName');
  nameUndoEl.textContent = t('undoName');
  discKickerEl.textContent = t('discKicker');
  btnDiscOk.textContent = t('discBtn');
  codexTitleEl.textContent = t('codexTitle');
  btnCodexClose.textContent = t('close');
  winTitleEl.textContent = t('winTitle');
  btnNextLevel.textContent = t('nextLevel');
  btnWinHome.textContent = t('returnMap');
  btnWinReplay.textContent = t('replay');
  btnReviveTray.textContent = t('reviveTray');
  btnReviveTime.textContent = t('reviveTime');
  btnFailReplay.textContent = t('restart');
  pauseTitleEl.textContent = t('pauseTitle');
  pauseDescEl.textContent = t('pauseDesc');
  btnPauseResume.textContent = t('resume');
  btnPauseRestart.textContent = t('restart');
  btnPauseHome.textContent = t('returnMap');
  btnIntroOk.textContent = t('introOk');
  updateCodexBadge();
  updateSkillButtons(activeSkillSlots, game.skillCounts, true);
}

function updateSoundIcons() {
  const g = audio.isMuted() ? '🔇' : '🔊';
  btnSound.textContent = g; btnHomeSound.textContent = g;
}

function updateCodexBadge() {
  codexCountEl.textContent = `${save.discovered.length}/${PLANETS.length}`;
}

function hideModals() {
  winModal.classList.add('hidden'); failModal.classList.add('hidden');
  codexModal.classList.add('hidden'); discoveryModal.classList.add('hidden');
  pauseModal.classList.add('hidden'); introModal.classList.add('hidden');
}

/** @param {IntroModalInfo} intro */
function showIntroModal(intro) {
  const content = getIntroContent(intro.introKey);
  introBadgeEl.textContent = content.badge;
  introTitleEl.textContent = content.title;
  if (intro.iconPlanetId) {
    const pDef = PLANET_MAP[intro.iconPlanetId];
    introIconEl.src = pDef?.image ?? './assets/planets/milkyway.jpg?v=5.0.0';
    introIconEl.style.borderRadius = '50%';
    introIconEl.style.objectFit = 'cover';
  } else {
    const iDef = intro.iconItemId ? ITEM_MAP[intro.iconItemId] : ITEM_MAP.mountain;
    introIconEl.src = iDef?.image ?? './assets/items/mountain.png?v=5.0.0';
    introIconEl.style.borderRadius = '0';
    introIconEl.style.objectFit = 'contain';
  }
  introBulletsEl.innerHTML = '';
  for (const text of content.bullets) {
    const li = document.createElement('li'); li.textContent = text;
    introBulletsEl.appendChild(li);
  }
  introModal.classList.remove('hidden');
}

/** @param {HudSnapshot['skillSlots']} slots @param {HudSnapshot['skillCounts']} counts @param {boolean} [forceLabel] */
function updateSkillButtons(slots, counts, forceLabel = false) {
  activeSkillSlots = slots.slice();
  for (let i = 0; i < 3; i++) {
    const kind = slots[i];
    const def = SKILL_DEFS[kind];
    const cnt = counts?.[kind] ?? 0;
    if (forceLabel || skillImgs[i].dataset.kind !== kind) {
      skillImgs[i].dataset.kind = kind;
      skillImgs[i].src = def.image;
      skillImgs[i].alt = pickText(def.name, def.enName);
      skillLbls[i].textContent = pickText(def.shortLabel, def.enShortLabel);
    }
    skillBtns[i].classList.toggle('ready', cnt > 0);
    skillCnts[i].textContent = `×${cnt}`;
    skillCnts[i].classList.toggle('hidden', cnt <= 0);
  }
}

/** @param {DeviceMotionEvent} e */
function handleDeviceMotion(e) {
  if (!game.active || game.paused || game.status !== 'playing') return;

  // 实时手机倾斜重力：歪手机时活跃层 3D 物件顺势滑落滚开！
  const grav = e.accelerationIncludingGravity;
  if (grav && typeof grav.x === 'number' && typeof grav.y === 'number') {
    game.setTiltGravity((grav.x || 0) / 9.8, -(grav.y || 0) / 9.8);
  }

  let ax = 0; let ay = 0; let mag = 0;
  const lin = e.acceleration;
  if (lin && typeof lin.x === 'number' && typeof lin.y === 'number') {
    const lm = Math.hypot(lin.x || 0, lin.y || 0, lin.z || 0);
    if (lm > 0.1) { ax = lin.x || 0; ay = lin.y || 0; mag = lm; }
  }
  if (mag === 0 && grav && typeof grav.x === 'number' && typeof grav.y === 'number') {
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
  const jiggle = () => game.applyPhoneShake((Math.random() - 0.5) * 5, -2.0 + (Math.random() - 0.5) * 2.5, 1.3);
  if (motionState === 'active') {
    if (manualTap) { jiggle(); showToast(t('toastMotionActive')); }
    return true;
  }
  if (typeof window.DeviceMotionEvent === 'undefined') {
    motionState = 'unsupported';
    if (manualTap) { jiggle(); showToast(t('toastMotionDesktop')); }
    return false;
  }
  const DM = /** @type {any} */ (window.DeviceMotionEvent);
  if (typeof DM.requestPermission === 'function') {
    try {
      const res = await DM.requestPermission();
      if (res === 'granted') {
        window.addEventListener('devicemotion', handleDeviceMotion);
        motionState = 'active'; btnMotion.classList.add('active');
        if (manualTap) showToast(t('toastMotionOn'));
        return true;
      }
      motionState = 'denied';
      if (manualTap) { jiggle(); showToast(t('toastMotionDenied')); }
      return false;
    } catch {
      if (manualTap) { jiggle(); showToast(t('toastMotionDesktop')); }
      return false;
    }
  }
  window.addEventListener('devicemotion', handleDeviceMotion);
  motionState = 'active'; btnMotion.classList.add('active');
  if (manualTap) { jiggle(); showToast(t('toastMotionOn')); }
  return true;
}

/** @param {PlanetId} planetId */
function showDiscoveryCard(planetId) {
  const def = PLANET_MAP[planetId];
  if (!def) return;
  discImgEl.src = def.image; discImgEl.alt = pickText(def.name, def.enName);
  discTitleEl.textContent = pickText(def.name, def.enName);
  discEnEl.textContent = pickText(def.enName, def.name);
  discDescEl.textContent = pickText(def.desc, def.descEn);
  discoveryModal.classList.remove('hidden');
}

function openCodex() {
  audio.playTap();
  codexSubtitleEl.textContent = t('codexSub', { cur: save.discovered.length, total: PLANETS.length });
  codexGridEl.innerHTML = '';
  for (const p of PLANETS) {
    const unlocked = save.discovered.includes(p.id);
    const item = document.createElement('div');
    item.className = unlocked ? 'codex-item' : 'codex-item locked';
    item.style.setProperty('--orb-glow', p.glow);
    if (unlocked) {
      const img = document.createElement('img'); img.className = 'codex-orb-img'; img.src = p.image; img.alt = pickText(p.name, p.enName);
      item.appendChild(img);
    } else {
      const orb = document.createElement('div'); orb.className = 'codex-orb'; orb.textContent = '?';
      item.appendChild(orb);
    }
    const name = document.createElement('div'); name.className = 'codex-name';
    name.textContent = unlocked ? pickText(p.name, p.enName) : t('undiscovered');
    item.appendChild(name); codexGridEl.appendChild(item);
  }
  codexModal.classList.remove('hidden');
}

/** @param {HudSnapshot} hud */
function updateHud(hud) {
  const pDef = PLANET_MAP[hud.targetPlanetId];
  const pName = pDef ? pickText(pDef.name, pDef.enName) : '';
  levelTitleEl.textContent = t('levelTitle', {
    boss: hud.isBoss ? '👑 ' : '', lv: hud.level, planet: pName, sector: t(`sector_${hud.sectorKey}`),
  });
  progressTextEl.textContent = t('leftCount', { n: hud.aliveItems });
  timerTextEl.textContent = `⏱ ${formatTime(hud.timeLeft)}`;
  timerTextEl.classList.toggle('urgent', hud.timeLeft <= 20 && hud.status === 'playing');
  updateSkillButtons(hud.skillSlots, hud.skillCounts);

  const b = hud.boosterUsed;
  btnShake.disabled = b.shake; btnShake.classList.toggle('used', b.shake); tagShake.textContent = b.shake ? t('usedUp') : t('adTag');
  btnUndo.disabled = b.undo || !hud.canUndo; btnUndo.classList.toggle('used', b.undo); tagUndo.textContent = b.undo ? t('usedUp') : t('adTag');
}

const game = new PlanetJamGame(canvas, {
  onHudChange: updateHud, onBanner: showBanner, onToast: showToast, onIntro: showIntroModal,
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
    winPlanetImgEl.src = def.image; winPlanetImgEl.alt = pickText(def.name, def.enName);
    winSummaryEl.textContent = t('winSummary', { time: formatTime(hud.elapsedSeconds), combo: hud.maxCombo });
    if (pendingDiscovery) showDiscoveryCard(pendingDiscovery);
    else winModal.classList.remove('hidden');
  },
  onFail: (hud) => {
    const isTime = hud.status === 'fail_time';
    failEmojiEl.textContent = isTime ? '⏰' : '🧺';
    failTitleEl.textContent = isTime ? t('failTimeTitle') : t('failFullTitle');
    failDescEl.textContent = isTime ? t('failTimeDesc') : t('failFullDesc');
    btnReviveTray.classList.toggle('hidden', isTime || hud.boosterUsed.reviveTray);
    btnReviveTime.classList.toggle('hidden', !isTime || hud.boosterUsed.reviveTime);
    failModal.classList.remove('hidden');
  },
});

function renderHome() {
  btnStartCurrent.textContent = t('startCta', { lv: save.unlocked });
  updateCodexBadge();
  renderRouteMap(routeScroll, routeCanvas, {
    unlocked: save.unlocked, bestTimes: save.bestTimes,
    onSelectLevel: (lv) => startLevel(lv),
    onLockedLevel: (lv) => { audio.playBlocked(); showToast(t('lockedToast', { cur: save.unlocked, target: lv })); },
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

window.addEventListener('keydown', (e) => {
  if (e.code !== 'Space' && e.key !== ' ') return;
  if (!game.active || game.paused || game.status !== 'playing') return;
  e.preventDefault();
  game.applyPhoneShake((Math.random() - 0.5) * 5.5, -2.5 + (Math.random() - 0.5) * 3, 1.35);
});

btnLang.addEventListener('click', () => { audio.playTap(); toggleLang(); applyStaticI18n(); renderHome(); });
btnJumpCurrent.addEventListener('click', () => { audio.playTap(); scrollToCurrentNode(routeScroll, routeCanvas); });
btnStartCurrent.addEventListener('click', () => startLevel(save.unlocked));
btnCodex.addEventListener('click', openCodex);
btnCodexClose.addEventListener('click', () => { audio.playTap(); codexModal.classList.add('hidden'); });
btnDiscOk.addEventListener('click', () => {
  audio.playTap(); discoveryModal.classList.add('hidden');
  if (pendingDiscovery) { pendingDiscovery = null; winModal.classList.remove('hidden'); }
});
btnIntroOk.addEventListener('click', () => { audio.playTap(); introModal.classList.add('hidden'); game.setPaused(false); });
btnBackHome.addEventListener('click', () => { audio.playTap(); showHome(); });
btnHomeSound.addEventListener('click', () => { audio.toggleMute(); updateSoundIcons(); });
btnSound.addEventListener('click', () => { audio.toggleMute(); updateSoundIcons(); });
btnMotion.addEventListener('click', () => { audio.playTap(); requestMotionPermission(true); });
btnPause.addEventListener('click', () => { if (game.status !== 'playing') return; audio.playTap(); game.setPaused(true); pauseModal.classList.remove('hidden'); });
btnPauseResume.addEventListener('click', () => { audio.playTap(); pauseModal.classList.add('hidden'); game.setPaused(false); });
btnPauseRestart.addEventListener('click', () => startLevel(game.level));
btnPauseHome.addEventListener('click', () => { audio.playTap(); showHome(); });
btnRestart.addEventListener('click', () => startLevel(game.level));

for (let i = 0; i < 3; i++) skillBtns[i].addEventListener('click', () => game.useSkill(activeSkillSlots[i]));

btnShake.addEventListener('click', () => game.useShake());
btnUndo.addEventListener('click', () => game.useUndo());
btnNextLevel.addEventListener('click', () => startLevel(game.level + 1));
btnWinHome.addEventListener('click', () => { audio.playTap(); showHome(); });
btnWinReplay.addEventListener('click', () => startLevel(game.level));
btnReviveTray.addEventListener('click', async () => { if (await game.reviveClearThree()) hideModals(); });
btnReviveTime.addEventListener('click', async () => { if (await game.reviveAddTime()) hideModals(); });
btnFailReplay.addEventListener('click', () => startLevel(game.level));

setLang(getLang());
applyStaticI18n();
updateSoundIcons();
sdk.init().finally(() => { showHome(); });
