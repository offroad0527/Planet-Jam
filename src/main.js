// @ts-check
/**
 * 星控消消乐（Planet Jam）v1.0.0 入口与双视图状态管理
 * - 视图一：S 型通天星河航线（3D 天体节点）
 * - 视图二：旋转晶格大星球 + 3+1 自动连射发射轨 + 解谜队列（限次道具）
 * - 3D 实景天体图鉴（10 颗）、首次解锁特写卡、通关结算徽章
 */

import * as audio from './audio.js?v=2.0.0';
import * as sdk from './sdk.js?v=2.0.0';
import { PlanetJamGame } from './game.js?v=2.0.0';
import { PLANET_MAP, PLANETS } from './planets.js?v=2.0.0';
import { formatTime, renderRouteMap } from './mapView.js?v=2.0.0';

/** @typedef {import('./levelGen.js').GameMode} GameMode */
/** @typedef {import('./planets.js').PlanetId} PlanetId */
/** @typedef {import('./game.js').HudSnapshot} HudSnapshot */

const SAVE_KEY = 'planet_jam_save_v3';

/**
 * @typedef {{
 *   modes: Record<GameMode, { unlocked: number; bestTimes: Record<string, number> }>;
 *   discovered: PlanetId[];
 * }} SaveData
 */

/** @returns {SaveData} */
function loadSave() {
  /** @type {SaveData} */
  const defaults = {
    modes: {
      easy: { unlocked: 1, bestTimes: {} },
      medium: { unlocked: 1, bestTimes: {} },
      hard: { unlocked: 1, bestTimes: {} },
    },
    discovered: [],
  };
  try {
    const raw = window.localStorage.getItem(SAVE_KEY);
    if (!raw) return defaults;
    const p = JSON.parse(raw);
    /** @param {any} m */
    const normMode = (m) => ({
      unlocked: Math.max(1, Number(m?.unlocked) || 1),
      bestTimes: m?.bestTimes && typeof m.bestTimes === 'object' ? m.bestTimes : {},
    });
    return {
      modes: {
        easy: normMode(p?.modes?.easy),
        medium: normMode(p?.modes?.medium),
        hard: normMode(p?.modes?.hard),
      },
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
const routeDescEl = mustEl('route-desc');
const btnStartCurrent = mustEl('btn-start-current');
const btnCodex = mustEl('btn-codex');
const codexCountEl = mustEl('codex-count');
const btnHomeSound = mustEl('btn-home-sound');
const diffTabs = Array.from(document.querySelectorAll('.diff-tab'));

const btnBackHome = mustEl('btn-back-home');
const levelTitleEl = mustEl('level-title');
const progressTextEl = mustEl('progress-text');
const timerTextEl = mustEl('timer-text');
const btnRestart = mustEl('btn-restart');
const btnSound = mustEl('btn-sound');
const canvas = /** @type {HTMLCanvasElement} */ (mustEl('game-canvas'));

const btnLaser = /** @type {HTMLButtonElement} */ (mustEl('btn-laser'));
const tagLaser = mustEl('tag-laser');
const btnShuffle = /** @type {HTMLButtonElement} */ (mustEl('btn-shuffle'));
const tagShuffle = mustEl('tag-shuffle');
const btnEject = /** @type {HTMLButtonElement} */ (mustEl('btn-eject'));
const tagEject = mustEl('tag-eject');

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

const deadlockModal = mustEl('deadlock-modal');
const btnReviveRail = mustEl('btn-revive-rail');
const btnReviveLaser = mustEl('btn-revive-laser');
const btnReviveEject = mustEl('btn-revive-eject');
const btnReviveReplay = mustEl('btn-revive-replay');

const MODE_META = {
  easy: { label: '简单', desc: '3D 球面 36 格 · 3 碎成核轻松体验' },
  medium: { label: '中等', desc: '3D 球面 50 格 · 迷雾/限制线/混沌星核' },
  hard: { label: '困难', desc: '3D 球面 72 格 · 双核过载极限爆破' },
};

const save = loadSave();
/** @type {GameMode} */
let selectedMode = 'easy';
/** @type {PlanetId | null} */
let pendingDiscoveryAfterWin = null;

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
  }, 1500);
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
  }, 1900);
}

sdk.setSdkToastHandler(showToast);

function updateSoundIcons() {
  const glyph = audio.isMuted() ? '🔇' : '🔊';
  btnSound.textContent = glyph;
  btnHomeSound.textContent = glyph;
}

function updateCodexBadge() {
  codexCountEl.textContent = `${save.discovered.length}/${PLANETS.length}`;
}

function hideModals() {
  winModal.classList.add('hidden');
  deadlockModal.classList.add('hidden');
  codexModal.classList.add('hidden');
  discoveryModal.classList.add('hidden');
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
  codexSubtitleEl.textContent = `已点亮 ${save.discovered.length} / ${PLANETS.length} 颗 3D 天体（局内藏有 🌀 混沌星核）`;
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

    if (unlocked && p.special === 'prism') {
      const tag = document.createElement('span');
      tag.className = 'codex-badge prism';
      tag.textContent = '彩虹炮';
      item.appendChild(tag);
    } else if (unlocked && p.special === 'blackhole') {
      const tag = document.createElement('span');
      tag.className = 'codex-badge blackhole';
      tag.textContent = '暗物质';
      item.appendChild(tag);
    }
    codexGridEl.appendChild(item);
  }
  codexModal.classList.remove('hidden');
}

/**
 * 同步底部限次道具按钮与复活弹窗可用项（每关每项最多看广告 1 次）
 * @param {HudSnapshot} hud
 */
function syncBoosterState(hud) {
  const b = hud.boosterUsed;
  btnLaser.disabled = b.laser;
  btnLaser.classList.toggle('used', b.laser);
  tagLaser.textContent = b.laser ? '已用完' : 'AD×1';

  btnShuffle.disabled = b.shuffle;
  btnShuffle.classList.toggle('used', b.shuffle);
  tagShuffle.textContent = b.shuffle ? '已用完' : 'AD×1';

  btnEject.disabled = b.eject;
  btnEject.classList.toggle('used', b.eject);
  tagEject.textContent = b.eject ? '已用完' : 'AD×1';

  btnReviveRail.classList.toggle('hidden', b.unlockRail);
  btnReviveLaser.classList.toggle('hidden', b.laser);
  btnReviveEject.classList.toggle('hidden', b.eject);
}

/** @param {HudSnapshot} hud */
function updateHud(hud) {
  const label = MODE_META[hud.mode]?.label ?? '简单';
  levelTitleEl.textContent = `${label} · 第 ${hud.level} 关`;
  progressTextEl.textContent = `剩 ${hud.aliveTiles}`;
  timerTextEl.textContent = formatTime(hud.elapsedSeconds);
  syncBoosterState(hud);
}

const game = new PlanetJamGame(canvas, {
  onHudChange: updateHud,
  onToast: showToast,
  onSpecialEvent: (type, detail) => {
    const icon =
      type === 'overload'
        ? '🔥'
        : type === 'chaos'
          ? '🌀'
          : type === 'prism'
            ? '🌈'
            : type === 'blackhole'
              ? '🟣'
              : type === 'synth'
                ? '✨'
                : '⚡';
    showBanner(`${icon} ${detail}`);
  },
  onWin: (hud) => {
    const modeSave = save.modes[hud.mode];
    const key = String(hud.level);
    const prevBest = modeSave.bestTimes[key];
    if (!prevBest || hud.elapsedSeconds < prevBest) {
      modeSave.bestTimes[key] = Math.max(1, hud.elapsedSeconds);
    }
    modeSave.unlocked = Math.max(modeSave.unlocked, hud.level + 1);

    const pid = hud.targetPlanetId;
    const def = PLANET_MAP[pid] ?? PLANETS[0];
    const isFirstUnlock = !save.discovered.includes(pid);
    if (isFirstUnlock) {
      save.discovered.push(pid);
      pendingDiscoveryAfterWin = pid;
    } else {
      pendingDiscoveryAfterWin = null;
    }
    persistSave(save);
    updateCodexBadge();

    winPlanetImgEl.src = def.image;
    winPlanetImgEl.alt = def.name;
    winSummaryEl.textContent = `${def.name}已爆破 · 用时 ${formatTime(hud.elapsedSeconds)} · 最高连击 ×${hud.maxCombo}`;
    if (pendingDiscoveryAfterWin) {
      showDiscoveryCard(pendingDiscoveryAfterWin);
    } else {
      winModal.classList.remove('hidden');
    }
  },
  onDeadlock: () => {
    deadlockModal.classList.remove('hidden');
  },
});

btnDiscOk.addEventListener('click', () => {
  audio.playTap();
  discoveryModal.classList.add('hidden');
  if (pendingDiscoveryAfterWin) {
    pendingDiscoveryAfterWin = null;
    winModal.classList.remove('hidden');
  }
});

function renderHome() {
  document.body.setAttribute('data-theme', selectedMode);
  diffTabs.forEach((tab) => {
    tab.classList.toggle('active', tab.getAttribute('data-mode') === selectedMode);
  });
  routeDescEl.textContent = MODE_META[selectedMode].desc;
  const modeSave = save.modes[selectedMode];
  btnStartCurrent.textContent = `🚀 开始第 ${modeSave.unlocked} 关`;
  updateCodexBadge();
  renderRouteMap(routeScroll, routeCanvas, {
    mode: selectedMode,
    unlocked: modeSave.unlocked,
    bestTimes: modeSave.bestTimes,
    onSelectLevel: (lv) => startLevel(selectedMode, lv),
  });
}

function showHome() {
  hideModals();
  game.setActive(false);
  playView.classList.add('hidden');
  homeView.classList.remove('hidden');
  renderHome();
}

/**
 * @param {GameMode} mode
 * @param {number} level
 */
function startLevel(mode, level) {
  audio.playTap();
  selectedMode = mode;
  document.body.setAttribute('data-theme', mode);
  hideModals();
  homeView.classList.add('hidden');
  playView.classList.remove('hidden');
  game.loadLevel(mode, level);
}

diffTabs.forEach((tab) => {
  tab.addEventListener('click', () => {
    audio.playTap();
    selectedMode = /** @type {GameMode} */ (tab.getAttribute('data-mode') || 'easy');
    renderHome();
  });
});

btnStartCurrent.addEventListener('click', () => startLevel(selectedMode, save.modes[selectedMode].unlocked));
btnCodex.addEventListener('click', openCodex);
btnCodexClose.addEventListener('click', () => {
  audio.playTap();
  codexModal.classList.add('hidden');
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
btnRestart.addEventListener('click', () => startLevel(game.mode, game.level));

btnLaser.addEventListener('click', () => game.useLaser());
btnShuffle.addEventListener('click', () => game.useShuffle());
btnEject.addEventListener('click', () => game.useEject());

btnNextLevel.addEventListener('click', () => startLevel(game.mode, game.level + 1));
btnWinHome.addEventListener('click', () => {
  audio.playTap();
  showHome();
});
btnWinReplay.addEventListener('click', () => startLevel(game.mode, game.level));

btnReviveRail.addEventListener('click', async () => {
  const ok = await game.unlockRailSlot();
  if (ok) hideModals();
});
btnReviveLaser.addEventListener('click', async () => {
  const ok = await game.useLaser();
  if (ok) hideModals();
});
btnReviveEject.addEventListener('click', async () => {
  const ok = await game.useEject();
  if (ok) hideModals();
});
btnReviveReplay.addEventListener('click', () => startLevel(game.mode, game.level));

updateSoundIcons();
sdk.init().finally(() => {
  showHome();
});
