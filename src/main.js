// @ts-check
/**
 * 星控消消乐（Planet Jam）入口与双视图状态管理
 * - 视图一：S 型通天星河航线（选关主页，简单/中等/困难 3 档主题 + 星球图鉴）
 * - 视图二：局内游玩页面（清爽顶栏 + 自适应高清 Canvas + 3 激励道具）
 * - 合成提示全套接入：飘字 + 不打断新发现横幅 + 生涯首次发现自转星球特写卡 + 通关星球徽章墙
 */

import * as audio from './audio.js?v=0.3.2';
import * as sdk from './sdk.js?v=0.3.2';
import { PlanetSortGame } from './game.js?v=0.3.2';
import { drawSpinningPlanet, PLANET_MAP, PLANETS } from './planets.js?v=0.3.2';
import { formatTime, renderRouteMap } from './mapView.js?v=0.3.2';

/** @typedef {import('./levelGen.js').GameMode} GameMode */
/** @typedef {import('./planets.js').PlanetId} PlanetId */
/** @typedef {import('./game.js').HudSnapshot} HudSnapshot */

const SAVE_KEY = 'planet_jam_save_v2';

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
    // 忽略存储受限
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
const btnMagnet = /** @type {HTMLButtonElement} */ (mustEl('btn-magnet'));
const btnShuffle = /** @type {HTMLButtonElement} */ (mustEl('btn-shuffle'));
const btnUndo = /** @type {HTMLButtonElement} */ (mustEl('btn-undo'));

const discoveryBannerEl = mustEl('discovery-banner');
const toastEl = mustEl('toast');

const discoveryModal = mustEl('discovery-modal');
const discoveryCanvas = /** @type {HTMLCanvasElement} */ (mustEl('discovery-canvas'));
const discTitleEl = mustEl('disc-title');
const discEnEl = mustEl('disc-en');
const discDescEl = mustEl('disc-desc');
const btnDiscOk = mustEl('btn-disc-ok');

const codexModal = mustEl('codex-modal');
const codexSubtitleEl = mustEl('codex-subtitle');
const codexGridEl = mustEl('codex-grid');
const btnCodexClose = mustEl('btn-codex-close');

const winModal = mustEl('win-modal');
const winSummaryEl = mustEl('win-summary');
const winPlanetsEl = mustEl('win-planets');
const btnNextLevel = mustEl('btn-next-level');
const btnWinHome = mustEl('btn-win-home');
const btnWinReplay = mustEl('btn-win-replay');

const deadlockModal = mustEl('deadlock-modal');
const btnReviveTray = mustEl('btn-revive-tray');
const btnReviveTarget = mustEl('btn-revive-target');
const btnReviveMagnet = mustEl('btn-revive-magnet');
const btnReviveReplay = mustEl('btn-revive-replay');

const MODE_META = {
  easy: { label: '简单', desc: '3~4 种星球 · 轻松解压入门' },
  medium: { label: '中等', desc: '5~6 种星球 · 善用临时格腾位' },
  hard: { label: '困难', desc: '7~9 种星球 · 深空烧脑规划' },
};

const save = loadSave();
/** @type {GameMode} */
let selectedMode = 'easy';
/** @type {Set<PlanetId>} */
let levelMergedSeen = new Set();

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
}

// ---------- 新星球首次发现特写弹窗队列 ----------
/** @type {PlanetId[]} */
const discoveryQueue = [];
/** @type {PlanetId | null} */
let activeDiscovery = null;
let discRaf = 0;

function startDiscoverySpin() {
  cancelAnimationFrame(discRaf);
  const ctx = discoveryCanvas.getContext('2d');
  if (!ctx) return;
  const start = performance.now();
  const loop = (/** @type {number} */ now) => {
    if (!activeDiscovery) return;
    const t = (now - start) / 1000;
    ctx.clearRect(0, 0, discoveryCanvas.width, discoveryCanvas.height);
    drawSpinningPlanet(ctx, activeDiscovery, 80, 80, 48, t, 1);
    discRaf = requestAnimationFrame(loop);
  };
  discRaf = requestAnimationFrame(loop);
}

function showNextDiscovery() {
  if (activeDiscovery || discoveryQueue.length === 0) return;
  const pid = /** @type {PlanetId} */ (discoveryQueue.shift());
  const def = PLANET_MAP[pid];
  if (!def) return;
  activeDiscovery = pid;
  discTitleEl.textContent = def.name;
  discEnEl.textContent = def.enName;
  discDescEl.textContent = def.desc;
  discoveryModal.classList.remove('hidden');
  game.setPaused(true);
  startDiscoverySpin();
}

btnDiscOk.addEventListener('click', () => {
  audio.playTap();
  activeDiscovery = null;
  cancelAnimationFrame(discRaf);
  discoveryModal.classList.add('hidden');
  if (discoveryQueue.length > 0) {
    showNextDiscovery();
  } else {
    game.setPaused(false);
  }
});

// ---------- 星球图鉴弹窗 ----------
function openCodex() {
  audio.playTap();
  codexSubtitleEl.textContent = `已点亮 ${save.discovered.length} / ${PLANETS.length} 颗经典天体`;
  codexGridEl.innerHTML = '';
  for (const p of PLANETS) {
    const unlocked = save.discovered.includes(p.id);
    const item = document.createElement('div');
    item.className = unlocked ? 'codex-item' : 'codex-item locked';
    item.style.setProperty('--orb-base', p.base);
    item.style.setProperty('--orb-mid', p.mid);
    item.style.setProperty('--orb-dark', p.dark);
    item.style.setProperty('--orb-glow', p.glow);

    const orb = document.createElement('div');
    orb.className = 'codex-orb';
    if (!unlocked) orb.textContent = '?';
    const name = document.createElement('div');
    name.className = 'codex-name';
    name.textContent = unlocked ? p.name : '未发现';

    item.appendChild(orb);
    item.appendChild(name);
    if (unlocked && p.special === 'prism') {
      const tag = document.createElement('span');
      tag.className = 'codex-badge prism';
      tag.textContent = '彩虹大招';
      item.appendChild(tag);
    } else if (unlocked && p.special === 'blackhole') {
      const tag = document.createElement('span');
      tag.className = 'codex-badge blackhole';
      tag.textContent = '时空裂隙';
      item.appendChild(tag);
    }
    codexGridEl.appendChild(item);
  }
  codexModal.classList.remove('hidden');
}

// ---------- 核心游戏实例 ----------
/** @param {HudSnapshot} hud */
function updateHud(hud) {
  const label = MODE_META[hud.mode]?.label ?? '简单';
  levelTitleEl.textContent = `${label} · 第 ${hud.level} 关`;
  progressTextEl.textContent = `${hud.completedPlanets}/${hud.totalPlanets}`;
  timerTextEl.textContent = formatTime(hud.elapsedSeconds);
  btnUndo.disabled = !hud.canUndo;
  btnReviveTray.classList.toggle('hidden', hud.lockedTrayCount <= 0);
  btnReviveTarget.classList.toggle('hidden', hud.lockedTargetCount <= 0);
}

const game = new PlanetSortGame(canvas, {
  onHudChange: updateHud,
  onToast: showToast,
  onSpecialEvent: (type, detail) => {
    const icon =
      type === 'prism' ? '🌈' : type === 'blackhole' ? '🟣' : type === 'trayFuse' ? '💥' : '⚡';
    showBanner(`${icon} ${detail}`);
  },
  onPlanetMerged: (planetId, chain, source) => {
    const def = PLANET_MAP[planetId];
    if (!def) return;
    const isCareerFirst = !save.discovered.includes(planetId);
    if (isCareerFirst) {
      save.discovered.push(planetId);
      persistSave(save);
      updateCodexBadge();
      showBanner(`✨ 新发现星球：${def.name} (${def.enName})`);
      discoveryQueue.push(planetId);
      window.setTimeout(() => showNextDiscovery(), 460);
    } else if (source === 'trayFuse') {
      showBanner(`💥 隐藏熔炼！${def.name} 提前归位`);
    } else if (!levelMergedSeen.has(planetId)) {
      levelMergedSeen.add(planetId);
      showBanner(`🪐 已合成 ${def.name}！`);
    } else if (chain >= 2) {
      showBanner(`⚡ 连锁 ×${chain}！${def.name} 归位`);
    }
  },
  onWin: (hud) => {
    const modeSave = save.modes[hud.mode];
    const key = String(hud.level);
    const prevBest = modeSave.bestTimes[key];
    if (!prevBest || hud.elapsedSeconds < prevBest) {
      modeSave.bestTimes[key] = Math.max(1, hud.elapsedSeconds);
    }
    modeSave.unlocked = Math.max(modeSave.unlocked, hud.level + 1);
    persistSave(save);

    winSummaryEl.textContent = `用时 ${formatTime(hud.elapsedSeconds)} · 共点击 ${hud.moves} 次`;
    winPlanetsEl.innerHTML = '';
    for (const [pid, count] of Object.entries(hud.mergedCounts)) {
      const def = PLANET_MAP[/** @type {PlanetId} */ (pid)];
      if (!def) continue;
      const chip = document.createElement('div');
      chip.className = 'win-planet-chip';
      const dot = document.createElement('span');
      dot.className = 'win-dot';
      dot.style.background = `radial-gradient(circle at 30% 30%, ${def.base}, ${def.mid}, ${def.dark})`;
      const txt = document.createElement('span');
      txt.textContent = `${def.name} ×${count}`;
      chip.appendChild(dot);
      chip.appendChild(txt);
      winPlanetsEl.appendChild(chip);
    }
    winModal.classList.remove('hidden');
  },
  onDeadlock: () => {
    deadlockModal.classList.remove('hidden');
  },
});

// ---------- 双视图切换与通天航线渲染 ----------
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
  activeDiscovery = null;
  discoveryQueue.length = 0;
  cancelAnimationFrame(discRaf);
  discoveryModal.classList.add('hidden');
  game.setPaused(false);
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
  levelMergedSeen = new Set();
  hideModals();
  homeView.classList.add('hidden');
  playView.classList.remove('hidden');
  game.loadLevel(mode, level);
}

// ---------- 事件绑定 ----------
diffTabs.forEach((tab) => {
  tab.addEventListener('click', () => {
    audio.playTap();
    selectedMode = /** @type {GameMode} */ (tab.getAttribute('data-mode') || 'easy');
    renderHome();
  });
});

btnStartCurrent.addEventListener('click', () => {
  startLevel(selectedMode, save.modes[selectedMode].unlocked);
});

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

btnRestart.addEventListener('click', () => {
  startLevel(game.mode, game.level);
});

btnMagnet.addEventListener('click', () => game.useMagnet());
btnShuffle.addEventListener('click', () => game.useShuffle());
btnUndo.addEventListener('click', () => game.useUndo());

btnNextLevel.addEventListener('click', () => startLevel(game.mode, game.level + 1));
btnWinHome.addEventListener('click', () => {
  audio.playTap();
  showHome();
});
btnWinReplay.addEventListener('click', () => startLevel(game.mode, game.level));

btnReviveTray.addEventListener('click', async () => {
  const ok = await game.unlockTraySlot();
  if (ok) hideModals();
});
btnReviveTarget.addEventListener('click', async () => {
  const ok = await game.unlockTargetSlot();
  if (ok) hideModals();
});
btnReviveMagnet.addEventListener('click', async () => {
  const ok = await game.useMagnet();
  if (ok) hideModals();
});
btnReviveReplay.addEventListener('click', () => startLevel(game.mode, game.level));

// 初始化启动：默认进入「通天星河航线」选关主页
updateSoundIcons();
sdk.init().finally(() => {
  showHome();
});
