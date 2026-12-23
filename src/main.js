// @ts-check
/**
 * 星控消消乐（Planet Jam）v3.0.0 入口 — 旋转星球抓万物版
 */

import * as audio from './audio.js?v=3.0.1';
import * as sdk from './sdk.js?v=3.0.1';
import { PlanetJamGame } from './game.js?v=3.0.1';
import { PLANET_MAP, PLANETS } from './planets.js?v=3.0.1';
import { formatTime, renderRouteMap } from './mapView.js?v=3.0.1';

/** @typedef {import('./planets.js').PlanetId} PlanetId */
/** @typedef {import('./game.js').HudSnapshot} HudSnapshot */

const SAVE_KEY = 'planet_jam_save_v4';

/**
 * @typedef {{
 *   unlocked: number;
 *   bestTimes: Record<string, number>;
 *   discovered: PlanetId[];
 * }} SaveData
 */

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
  try {
    window.localStorage.setItem(SAVE_KEY, JSON.stringify(data));
  } catch {
    // 忽略
  }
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
const btnPause = mustEl('btn-pause');
const btnRestart = mustEl('btn-restart');
const btnSound = mustEl('btn-sound');
const canvas = /** @type {HTMLCanvasElement} */ (mustEl('game-canvas'));

const skillSlotsEl = mustEl('skill-slots');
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

const SKILL_META = {
  mountain: { emoji: '⛰️', label: '砸迷雾' },
  hourglass: { emoji: '⏳', label: '+30秒' },
  rocket: { emoji: '🚀', label: '消一组' },
};

const save = loadSave();
/** @type {PlanetId | null} */
let pendingDiscovery = null;
let lastSkillKey = '';

/** @type {number | null} */
let toastTimer = null;
/** @param {string} msg */
function showToast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.add('show');
  if (toastTimer !== null) window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => {
    toastEl.classList.remove('show');
    toastTimer = null;
  }, 1600);
}

/** @type {number | null} */
let bannerTimer = null;
/** @param {string} text */
function showBanner(text) {
  discoveryBannerEl.textContent = text;
  discoveryBannerEl.classList.add('show');
  if (bannerTimer !== null) window.clearTimeout(bannerTimer);
  bannerTimer = window.setTimeout(() => {
    discoveryBannerEl.classList.remove('show');
    bannerTimer = null;
  }, 2400);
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
}

/** @param {HudSnapshot['skills']} skills */
function renderSkillSlots(skills) {
  const key = skills.join(',');
  if (key === lastSkillKey) return;
  lastSkillKey = key;
  skillSlotsEl.innerHTML = '';
  for (let i = 0; i < 3; i++) {
    const sk = skills[i];
    const btn = document.createElement('button');
    btn.type = 'button';
    if (sk) {
      const m = SKILL_META[sk];
      btn.className = 'skill-slot ready';
      btn.innerHTML = `<span class="skill-emoji">${m.emoji}</span><span class="skill-tag">${m.label}</span>`;
      btn.addEventListener('click', () => game.useSkill(i));
    } else {
      btn.className = 'skill-slot';
      btn.disabled = true;
      btn.innerHTML = `<span class="skill-tag">空槽</span>`;
    }
    skillSlotsEl.appendChild(btn);
  }
}

/** @param {PlanetId} planetId */
function showDiscoveryCard(planetId) {
  const def = PLANET_MAP[planetId];
  if (!def) return;
  discImgEl.src = def.image;
  discImgEl.alt = def.name;
  discTitleEl.textContent = def.name;
  discEnEl.textContent = def.enName;
  discDescEl.textContent = def.desc;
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
      const img = document.createElement('img');
      img.className = 'codex-orb-img';
      img.src = p.image;
      img.alt = p.name;
      item.appendChild(img);
    } else {
      const orb = document.createElement('div');
      orb.className = 'codex-orb';
      orb.textContent = '?';
      item.appendChild(orb);
    }
    const name = document.createElement('div');
    name.className = 'codex-name';
    name.textContent = unlocked ? p.name : '未点亮';
    item.appendChild(name);
    codexGridEl.appendChild(item);
  }
  codexModal.classList.remove('hidden');
}

/** @param {HudSnapshot} hud */
function updateHud(hud) {
  const pDef = PLANET_MAP[hud.targetPlanetId];
  levelTitleEl.textContent = `${hud.isBoss ? '👑 ' : ''}第 ${hud.level} 关 · ${pDef?.name ?? ''}`;
  progressTextEl.textContent = `剩 ${hud.aliveItems}`;
  timerTextEl.textContent = `⏱ ${formatTime(hud.timeLeft)}`;
  timerTextEl.classList.toggle('urgent', hud.timeLeft <= 20 && hud.status === 'playing');

  renderSkillSlots(hud.skills);

  const b = hud.boosterUsed;
  btnShake.disabled = b.shake;
  btnShake.classList.toggle('used', b.shake);
  tagShake.textContent = b.shake ? '已用完' : 'AD×1';

  btnUndo.disabled = b.undo || !hud.canUndo;
  btnUndo.classList.toggle('used', b.undo);
  tagUndo.textContent = b.undo ? '已用完' : 'AD×1';
}

const game = new PlanetJamGame(canvas, {
  onHudChange: updateHud,
  onBanner: showBanner,
  onToast: showToast,
  onWin: (hud) => {
    const key = String(hud.level);
    const prev = save.bestTimes[key];
    if (!prev || hud.elapsedSeconds < prev) {
      save.bestTimes[key] = Math.max(1, hud.elapsedSeconds);
    }
    save.unlocked = Math.max(save.unlocked, hud.level + 1);

    const pid = hud.targetPlanetId;
    const def = PLANET_MAP[pid] ?? PLANETS[0];
    if (!save.discovered.includes(pid)) {
      save.discovered.push(pid);
      pendingDiscovery = pid;
    } else {
      pendingDiscovery = null;
    }
    persistSave(save);
    updateCodexBadge();

    winPlanetImgEl.src = def.image;
    winPlanetImgEl.alt = def.name;
    winSummaryEl.textContent = `用时 ${formatTime(hud.elapsedSeconds)} · 最高连击 ×${hud.maxCombo}`;
    if (pendingDiscovery) showDiscoveryCard(pendingDiscovery);
    else winModal.classList.remove('hidden');
  },
  onFail: (hud) => {
    const isTime = hud.status === 'fail_time';
    failEmojiEl.textContent = isTime ? '⏰' : '🧺';
    failTitleEl.textContent = isTime ? '倒计时结束' : '抓取槽已满';
    failDescEl.textContent = isTime
      ? '差一点点就能清空啦！（每关限复活 1 次）'
      : '7 格槽位已满无法合成（每关限复活 1 次）';
    btnReviveTray.classList.toggle('hidden', isTime || hud.boosterUsed.reviveTray);
    btnReviveTime.classList.toggle('hidden', !isTime || hud.boosterUsed.reviveTime);
    failModal.classList.remove('hidden');
  },
});

function renderHome() {
  btnStartCurrent.textContent = `🚀 开始第 ${save.unlocked} 关`;
  updateCodexBadge();
  renderRouteMap(routeScroll, routeCanvas, {
    unlocked: save.unlocked,
    bestTimes: save.bestTimes,
    onSelectLevel: (lv) => startLevel(lv),
    onLockedLevel: (lv) => {
      audio.playBlocked();
      showToast(`请先通关第 ${save.unlocked} 关，再解锁第 ${lv} 关！`);
    },
  });
}

function showHome() {
  hideModals();
  game.setPaused(false);
  game.setActive(false);
  playView.classList.add('hidden');
  homeView.classList.remove('hidden');
  renderHome();
}

/** @param {number} level */
function startLevel(level) {
  audio.playTap();
  lastSkillKey = '';
  hideModals();
  homeView.classList.add('hidden');
  playView.classList.remove('hidden');
  game.loadLevel(level);
}

btnStartCurrent.addEventListener('click', () => startLevel(save.unlocked));
btnCodex.addEventListener('click', openCodex);
btnCodexClose.addEventListener('click', () => {
  audio.playTap();
  codexModal.classList.add('hidden');
});
btnDiscOk.addEventListener('click', () => {
  audio.playTap();
  discoveryModal.classList.add('hidden');
  if (pendingDiscovery) {
    pendingDiscovery = null;
    winModal.classList.remove('hidden');
  }
});
btnBackHome.addEventListener('click', () => {
  audio.playTap();
  showHome();
});
btnHomeSound.addEventListener('click', () => {
  audio.toggleMute();
  updateSoundIcons();
});
btnSound.addEventListener('click', () => {
  audio.toggleMute();
  updateSoundIcons();
});
btnPause.addEventListener('click', () => {
  if (game.status !== 'playing') return;
  audio.playTap();
  game.setPaused(true);
  pauseModal.classList.remove('hidden');
});
btnPauseResume.addEventListener('click', () => {
  audio.playTap();
  pauseModal.classList.add('hidden');
  game.setPaused(false);
});
btnPauseRestart.addEventListener('click', () => startLevel(game.level));
btnPauseHome.addEventListener('click', () => {
  audio.playTap();
  showHome();
});
btnRestart.addEventListener('click', () => startLevel(game.level));

btnShake.addEventListener('click', () => game.useShake());
btnUndo.addEventListener('click', () => game.useUndo());

btnNextLevel.addEventListener('click', () => startLevel(game.level + 1));
btnWinHome.addEventListener('click', () => {
  audio.playTap();
  showHome();
});
btnWinReplay.addEventListener('click', () => startLevel(game.level));

btnReviveTray.addEventListener('click', async () => {
  const ok = await game.reviveClearThree();
  if (ok) hideModals();
});
btnReviveTime.addEventListener('click', async () => {
  const ok = await game.reviveAddTime();
  if (ok) hideModals();
});
btnFailReplay.addEventListener('click', () => startLevel(game.level));

updateSoundIcons();
sdk.init().finally(() => {
  showHome();
});
