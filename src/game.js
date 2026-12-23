// @ts-check
/**
 * 星控消消乐（Planet Jam）v1.0.0 核心引擎
 * 排版 A（统一高清 DPR Canvas）：
 *   1. 上方舞台：可自动缓慢旋转 + 手指左右拖动拨转的「多层彩色晶格巨型星球」（底部高亮射界瞄准弧区）
 *   2. 中部发射轨：初始 3 槽 + 广告解锁第 4 槽（每关限 1 次），自动连射瞄准弧区内同色最外层晶格
 *   3. 下方解谜队列：5~6 串竖列（Row 0 在最上方紧邻发射轨），含 ⚡ 引力限制线、🌫️ 星云迷雾 `?`、
 *      🌈 光体彩虹炮、🟣 黑洞干扰块（发射完再生 3 格暗物质晶格）
 *   - 彻底移除临时收纳格 3 连熔炼
 *   - 广告道具严格每关限用 1 次（laser / shuffle / eject / unlockRail）
 */

import * as audio from './audio.js?v=1.0.0';
import * as sdk from './sdk.js?v=1.0.0';
import { CRYSTAL_COLORS, PLANET_MAP } from './planets.js?v=1.0.0';
import { generateLevel } from './levelGen.js?v=1.0.0';

/**
 * @typedef {import('./planets.js').PlanetId} PlanetId
 * @typedef {import('./planets.js').CrystalColorId} CrystalColorId
 * @typedef {import('./levelGen.js').GameMode} GameMode
 * @typedef {import('./levelGen.js').LevelConfig} LevelConfig
 * @typedef {import('./levelGen.js').CrystalCell} CrystalCell
 * @typedef {import('./levelGen.js').EnergyCore} EnergyCore
 * @typedef {{
 *   locked: boolean;
 *   core: EnergyCore | null;
 *   fireCd: number;
 *   recoil: number;
 * }} RailSlot
 * @typedef {{
 *   x: number; y: number;
 *   targetRing: number; targetSector: number;
 *   color: string;
 *   coreId: number;
 *   progress: number;
 *   duration: number;
 *   startX: number; startY: number;
 *   special?: 'prism' | 'blackhole';
 * }} Projectile
 * @typedef {{
 *   x1: number; y1: number; x2: number; y2: number;
 *   color: string; life: number; maxLife: number; width: number;
 * }} BeamFx
 * @typedef {{
 *   x: number; y: number; vx: number; vy: number;
 *   size: number; color: string; life: number; maxLife: number;
 * }} Particle
 * @typedef {{
 *   x: number; y: number; text: string; color: string; life: number; maxLife: number;
 * }} FloatingText
 * @typedef {{
 *   laser: boolean;
 *   shuffle: boolean;
 *   eject: boolean;
 *   unlockRail: boolean;
 * }} BoosterUsedState
 * @typedef {{
 *   mode: GameMode;
 *   level: number;
 *   targetPlanetId: PlanetId;
 *   difficultyLabel: string;
 *   aliveCrystals: number;
 *   totalCrystals: number;
 *   combo: number;
 *   maxCombo: number;
 *   elapsedSeconds: number;
 *   status: 'playing' | 'won' | 'deadlock';
 *   boosterUsed: BoosterUsedState;
 * }} HudSnapshot
 * @typedef {{
 *   onHudChange?: (hud: HudSnapshot) => void;
 *   onWin?: (hud: HudSnapshot) => void;
 *   onDeadlock?: (hud: HudSnapshot) => void;
 *   onSpecialEvent?: (type: 'prism' | 'blackhole' | 'unlink', detail: string) => void;
 *   onToast?: (msg: string) => void;
 * }} GameCallbacks
 */

const VISIBLE_ROWS = 4;
const AIM_CENTER = Math.PI / 2; // 正下方炮口方向
const AIM_HALF_ARC = 0.62; // 射界瞄准弧半宽（约 ±35°）
const FIRE_INTERVAL = 0.115;

/** @param {number} a 归一化到 [-PI, PI] */
function normAngle(a) {
  let x = a;
  while (x > Math.PI) x -= Math.PI * 2;
  while (x < -Math.PI) x += Math.PI * 2;
  return x;
}

/** @param {number} t */
function easeOutCubic(t) {
  return 1 - Math.pow(1 - t, 3);
}

/**
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} x
 * @param {number} y
 * @param {number} w
 * @param {number} h
 * @param {number} r
 */
function roundRectPath(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

/**
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} cx
 * @param {number} cy
 * @param {number} size
 * @param {string} color
 */
function drawLockIcon(ctx, cx, cy, size, color) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = Math.max(1.8, size * 0.14);
  const bw = size * 0.72;
  const bh = size * 0.52;
  const bx = cx - bw / 2;
  const by = cy - bh * 0.25;
  ctx.beginPath();
  ctx.arc(cx, by, size * 0.23, Math.PI, 0, false);
  ctx.stroke();
  roundRectPath(ctx, bx, by, bw, bh, size * 0.12);
  ctx.fill();
  ctx.fillStyle = 'rgba(12, 16, 38, 0.9)';
  ctx.beginPath();
  ctx.arc(cx, by + bh * 0.48, size * 0.08, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export class PlanetJamGame {
  /**
   * @param {HTMLCanvasElement} canvas
   * @param {GameCallbacks} callbacks
   */
  constructor(canvas, callbacks = {}) {
    this.canvas = canvas;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Canvas 2D context unavailable');
    this.ctx = context;
    this.callbacks = callbacks;

    this.width = 420;
    this.height = 680;
    this.dpr = 1;

    /** @type {GameMode} */
    this.mode = 'easy';
    this.level = 1;
    /** @type {LevelConfig | null} */
    this.config = null;

    /** @type {CrystalCell[][]} */
    this.rings = [];
    /** @type {EnergyCore[][]} */
    this.columns = [];
    /** @type {RailSlot[]} */
    this.rails = [];

    /** @type {Projectile[]} */
    this.projectiles = [];
    /** @type {BeamFx[]} */
    this.beams = [];
    /** @type {Particle[]} */
    this.particles = [];
    /** @type {FloatingText[]} */
    this.floatingTexts = [];

    // 旋转与手势拖动控制
    this.planetAngle = 0;
    this.spinVelocity = 0;
    this.draggingPlanet = false;
    this.dragLastAngle = 0;
    this.dragPointerId = -1;

    /** @type {'playing' | 'won' | 'deadlock'} */
    this.status = 'playing';
    this.active = false;
    this.busyAd = false;
    this.time = 0;
    this.elapsedSeconds = 0;
    this.lastDisplayedSec = -1;
    this.combo = 0;
    this.maxCombo = 0;
    this.comboDecayTimer = 0;
    this.shakeMag = 0;
    this.coreExplodeTimer = 0;
    this.totalCrystals = 0;
    this.aliveCrystals = 0;
    this.deadlockTimer = 0;
    this.fireworkTimer = 0;

    /** @type {BoosterUsedState} */
    this.boosterUsed = { laser: false, shuffle: false, eject: false, unlockRail: false };

    /** @type {Array<{ x: number; y: number; r: number; a: number; sp: number }>} */
    this.stars = Array.from({ length: 82 }, () => ({
      x: Math.random(),
      y: Math.random(),
      r: 0.6 + Math.random() * 1.5,
      a: 0.2 + Math.random() * 0.72,
      sp: 0.7 + Math.random() * 1.8,
    }));

    this.rafId = 0;
    this.lastFrameTime = 0;
    this.bindEvents();
    this.resize();
    this.startLoop();
  }

  /** @param {boolean} flag */
  setActive(flag) {
    this.active = flag;
    if (flag) this.resize();
    else sdk.gameplayStop();
  }

  /**
   * 排版 A 统一几何布局：上=旋转晶格大星球，中=3+1发射轨，下=5~6串解谜队列
   */
  getLayout() {
    const w = this.width;
    const h = this.height;
    const colCount = Math.max(5, this.columns.length || 5);
    const padX = Math.max(10, Math.min(22, w * 0.03));
    const innerW = w - padX * 2;

    // 1. 上方旋转大星球舞台（占高 ~47%）
    const planetZoneTop = 6;
    const planetZoneH = Math.max(210, Math.min(340, h * 0.465));
    const planetCx = w / 2;
    const planetCy = planetZoneTop + planetZoneH * 0.49;
    const outerR = Math.max(76, Math.min(innerW * 0.41, planetZoneH * 0.445));
    const coreR = outerR * 0.31;

    // 2. 中部 3+1 发射轨（占高 ~14%）
    const railZoneY = planetZoneTop + planetZoneH + 4;
    const railZoneH = Math.max(72, Math.min(88, h * 0.135));
    const railGap = Math.max(8, innerW * 0.025);
    const railW = Math.min(84, (innerW - railGap * 3) / 4);
    const railTotalW = railW * 4 + railGap * 3;
    const railStartX = (w - railTotalW) / 2;
    const railSlotH = Math.min(68, railZoneH - 12);
    const railSlotY = railZoneY + (railZoneH - railSlotH) / 2 + 2;

    const railRects = [0, 1, 2, 3].map((i) => ({
      x: railStartX + i * (railW + railGap),
      y: railSlotY,
      w: railW,
      h: railSlotH,
      cx: railStartX + i * (railW + railGap) + railW / 2,
      cy: railSlotY + railSlotH / 2,
    }));

    // 3. 下方解谜队列（占高 ~39%，row=0 在最上方高亮可点）
    const queueTop = railZoneY + railZoneH + 8;
    const queueBottom = h - 6;
    const queueH = Math.max(150, queueBottom - queueTop);
    const colGap = Math.max(6, Math.min(12, innerW * 0.018));
    const cellW = Math.min(76, (innerW - colGap * (colCount - 1)) / colCount);
    const rowStepY = Math.min(62, Math.max(44, queueH / VISIBLE_ROWS));
    const cellH = rowStepY - 7;
    const queueTotalW = cellW * colCount + colGap * (colCount - 1);
    const queueStartX = (w - queueTotalW) / 2;
    const row0CenterY = queueTop + rowStepY * 0.52;

    const getQueueCenter = (/** @type {number} */ col, /** @type {number} */ row) => ({
      x: queueStartX + col * (cellW + colGap) + cellW / 2,
      y: row0CenterY + row * rowStepY,
    });

    return {
      planet: { cx: planetCx, cy: planetCy, outerR, coreR, zoneTop: planetZoneTop, zoneH: planetZoneH },
      railPanel: { x: railStartX - 8, y: railZoneY, w: railTotalW + 16, h: railZoneH },
      railRects,
      queue: {
        x: queueStartX - 6,
        y: queueTop,
        w: queueTotalW + 12,
        h: queueH,
        startX: queueStartX,
        colW: cellW,
        colGap,
        cellH,
        rowStepY,
        row0CenterY,
      },
      getQueueCenter,
    };
  }

  bindEvents() {
    this._onResize = () => this.resize();
    this._onPointerDown = (/** @type {PointerEvent} */ e) => this.handlePointerDown(e);
    this._onPointerMove = (/** @type {PointerEvent} */ e) => this.handlePointerMove(e);
    this._onPointerUp = (/** @type {PointerEvent} */ e) => this.handlePointerUp(e);

    window.addEventListener('resize', this._onResize);
    this.canvas.addEventListener('pointerdown', this._onPointerDown);
    window.addEventListener('pointermove', this._onPointerMove);
    window.addEventListener('pointerup', this._onPointerUp);
    window.addEventListener('pointercancel', this._onPointerUp);
  }

  destroy() {
    cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this._onResize);
    this.canvas.removeEventListener('pointerdown', this._onPointerDown);
    window.removeEventListener('pointermove', this._onPointerMove);
    window.removeEventListener('pointerup', this._onPointerUp);
    window.removeEventListener('pointercancel', this._onPointerUp);
  }

  resize() {
    const parent = this.canvas.parentElement;
    if (!parent) return;
    const rect = parent.getBoundingClientRect();
    if (rect.width < 10 || rect.height < 10) return;
    const w = Math.max(280, Math.floor(rect.width));
    const h = Math.max(440, Math.floor(rect.height));
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    this.width = w;
    this.height = h;
    this.dpr = dpr;
    this.canvas.width = Math.floor(w * dpr);
    this.canvas.height = Math.floor(h * dpr);
    this.canvas.style.width = `${w}px`;
    this.canvas.style.height = `${h}px`;
  }

  /**
   * @param {GameMode} mode
   * @param {number} level
   */
  loadLevel(mode, level) {
    this.mode = mode;
    this.level = Math.max(1, Math.floor(level));
    const gen = generateLevel(this.mode, this.level);
    this.config = gen.config;
    this.rings = gen.rings;
    this.columns = gen.columns;
    this.rails = [0, 1, 2, 3].map((i) => ({
      locked: i === 3,
      core: null,
      fireCd: 0,
      recoil: 0,
    }));

    this.projectiles = [];
    this.beams = [];
    this.particles = [];
    this.floatingTexts = [];
    this.planetAngle = 0;
    this.spinVelocity = gen.config.autoSpinSpeed;
    this.draggingPlanet = false;
    this.status = 'playing';
    this.active = true;
    this.busyAd = false;
    this.elapsedSeconds = 0;
    this.lastDisplayedSec = 0;
    this.combo = 0;
    this.maxCombo = 0;
    this.comboDecayTimer = 0;
    this.shakeMag = 0;
    this.coreExplodeTimer = 0;
    this.deadlockTimer = 0;
    this.fireworkTimer = 0;
    this.boosterUsed = { laser: false, shuffle: false, eject: false, unlockRail: false };
    this.recountCrystals();
    this.resize();
    this.emitHud();
    sdk.gameplayStart();
  }

  recountCrystals() {
    let total = 0;
    let alive = 0;
    for (const ring of this.rings) {
      for (const c of ring) {
        total++;
        if (c.alive) alive++;
      }
    }
    this.totalCrystals = total;
    this.aliveCrystals = alive;
  }

  /** @returns {HudSnapshot} */
  getHud() {
    return {
      mode: this.mode,
      level: this.level,
      targetPlanetId: this.config?.targetPlanetId ?? 'earth',
      difficultyLabel: this.config?.difficultyLabel ?? '简单',
      aliveCrystals: this.aliveCrystals,
      totalCrystals: this.totalCrystals,
      combo: this.combo,
      maxCombo: this.maxCombo,
      elapsedSeconds: Math.floor(this.elapsedSeconds),
      status: this.status,
      boosterUsed: { ...this.boosterUsed },
    };
  }

  emitHud() {
    this.callbacks.onHudChange?.(this.getHud());
  }

  /** @param {PointerEvent} e */
  getCanvasPoint(e) {
    const rect = this.canvas.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  }

  /** @param {number} id */
  coreExistsInColumns(id) {
    return this.columns.some((col) => col.some((c) => c.id === id));
  }

  /** @param {EnergyCore} core */
  isCoreUnlocked(core) {
    if (!core.lockedById) return true;
    return !this.coreExistsInColumns(core.lockedById);
  }

  /** @param {number} pairId */
  findPairMate(pairId) {
    for (let c = 0; c < this.columns.length; c++) {
      for (let r = 0; r < this.columns[c].length; r++) {
        if (this.columns[c][r].pairId === pairId) return { c, r, core: this.columns[c][r] };
      }
    }
    return null;
  }

  /** @param {PointerEvent} e */
  handlePointerDown(e) {
    if (!this.active || this.status !== 'playing' || this.busyAd) return;
    const { x, y } = this.getCanvasPoint(e);
    const layout = this.getLayout();

    // 1. 按在大星球区域 → 启动手动拨转（模式 1：自动慢转 + 可拖动拨转）
    const p = layout.planet;
    if (Math.hypot(x - p.cx, y - p.cy) <= p.outerR * 1.18) {
      this.draggingPlanet = true;
      this.dragPointerId = e.pointerId;
      this.dragLastAngle = Math.atan2(y - p.cy, x - p.cx);
      return;
    }

    // 2. 点击锁定的第 4 发射轨 → 限 1 次广告解锁
    const lockedRail = layout.railRects[3];
    if (
      this.rails[3]?.locked &&
      x >= lockedRail.x &&
      x <= lockedRail.x + lockedRail.w &&
      y >= lockedRail.y &&
      y <= lockedRail.y + lockedRail.h
    ) {
      this.unlockRailSlot();
      return;
    }

    // 3. 点击下方队列球核
    const q = layout.queue;
    for (let c = 0; c < this.columns.length; c++) {
      const col = this.columns[c];
      const maxR = Math.min(VISIBLE_ROWS, col.length);
      for (let r = 0; r < maxR; r++) {
        const pos = layout.getQueueCenter(c, r);
        if (
          Math.abs(x - pos.x) <= q.colW * 0.5 &&
          Math.abs(y - pos.y) <= q.cellH * 0.54
        ) {
          if (r === 0) {
            this.tryDispatchColumn(c);
          } else {
            col[r].shakeTime = 0.25;
            audio.playBlocked();
            this.callbacks.onToast?.('请先派出最上方的球核');
          }
          return;
        }
      }
    }
  }

  /** @param {PointerEvent} e */
  handlePointerMove(e) {
    if (!this.draggingPlanet || e.pointerId !== this.dragPointerId) return;
    const { x, y } = this.getCanvasPoint(e);
    const p = this.getLayout().planet;
    const ang = Math.atan2(y - p.cy, x - p.cx);
    const delta = normAngle(ang - this.dragLastAngle);
    this.planetAngle += delta;
    this.spinVelocity = delta * 28;
    this.dragLastAngle = ang;
  }

  /** @param {PointerEvent} e */
  handlePointerUp(e) {
    if (this.draggingPlanet && e.pointerId === this.dragPointerId) {
      this.draggingPlanet = false;
      this.dragPointerId = -1;
    }
  }

  /**
   * 尝试派出第 colIndex 列顶部的球核进入发射轨
   * @param {number} colIndex
   */
  tryDispatchColumn(colIndex) {
    const col = this.columns[colIndex];
    if (!col || col.length === 0) return;
    const core = col[0];

    // 检查斜向依赖锁
    if (!this.isCoreUnlocked(core)) {
      core.shakeTime = 0.28;
      audio.playBlocked();
      this.callbacks.onToast?.('被限制线锁定，请先派出连线前端球核');
      return;
    }

    const freeRails = this.rails
      .map((s, idx) => ({ s, idx }))
      .filter(({ s }) => !s.locked && s.core === null);

    // 横向双星绑定：必须两颗都在 Row 0 且至少有 2 个空发射轨
    if (core.pairId !== null) {
      let mateCol = -1;
      for (let c = 0; c < this.columns.length; c++) {
        if (c === colIndex || this.columns[c].length === 0) continue;
        if (this.columns[c][0].pairId === core.pairId) {
          mateCol = c;
          break;
        }
      }
      if (mateCol === -1) {
        core.shakeTime = 0.28;
        audio.playBlocked();
        this.callbacks.onToast?.('双星绑定：请先把另一颗相连球核移到最上方！');
        return;
      }
      if (!this.isCoreUnlocked(this.columns[mateCol][0])) {
        core.shakeTime = 0.28;
        audio.playBlocked();
        this.callbacks.onToast?.('相连球核仍被锁定');
        return;
      }
      if (freeRails.length < 2) {
        core.shakeTime = 0.28;
        audio.playBlocked();
        this.callbacks.onToast?.('双星同时入轨需要至少 2 个空发射轨！');
        return;
      }

      const mateCore = this.columns[mateCol][0];
      col.shift();
      this.columns[mateCol].shift();
      this.shiftColumnUp(colIndex);
      this.shiftColumnUp(mateCol);
      core.pairId = null;
      mateCore.pairId = null;
      freeRails[0].s.core = core;
      freeRails[0].s.fireCd = 0.05;
      freeRails[1].s.core = mateCore;
      freeRails[1].s.fireCd = 0.09;
      audio.playUnlink();
      this.callbacks.onSpecialEvent?.('unlink', '双星连线解开，两颗球核同时入轨！');
      this.deadlockTimer = 0.25;
      this.emitHud();
      return;
    }

    if (freeRails.length < 1) {
      core.shakeTime = 0.26;
      audio.playBlocked();
      this.callbacks.onToast?.('发射轨已满，等待晶格消完或使用道具');
      return;
    }

    col.shift();
    this.shiftColumnUp(colIndex);
    freeRails[0].s.core = core;
    freeRails[0].s.fireCd = 0.04;
    audio.playLoadRail();

    if (core.special === 'prism') {
      this.callbacks.onSpecialEvent?.('prism', '🌈 光体彩虹炮就位，无视颜色横扫外层！');
    } else if (core.special === 'blackhole') {
      this.callbacks.onSpecialEvent?.('blackhole', '🟣 黑洞干扰块就位，打空后将再生暗物质！');
    }

    this.deadlockTimer = 0.25;
    this.emitHud();
  }

  /**
   * 移除顶部球核后，下方整串向上平滑递进，并揭晓新升至 Row 0 的星云迷雾 `?`
   * @param {number} colIndex
   */
  shiftColumnUp(colIndex) {
    const col = this.columns[colIndex];
    for (let r = 0; r < col.length; r++) {
      col[r].dropOffset += 1;
    }
    if (col[0] && col[0].fog) {
      col[0].fog = false;
      col[0].revealTimer = 0.45;
      const pos = this.getLayout().getQueueCenter(colIndex, 0);
      this.spawnBurst(pos.x, pos.y, '#d6b2ff', 14, 120);
      audio.playUnlink();
    }
  }

  /**
   * 判断某晶格在当前扇区是否处于最外层（未被更外环同扇区活着晶格挡住）
   * @param {number} ringIdx
   * @param {number} sectorIdx
   */
  isCrystalExposed(ringIdx, sectorIdx) {
    for (let r = ringIdx + 1; r < this.rings.length; r++) {
      const cell = this.rings[r]?.[sectorIdx];
      if (cell && cell.alive) return false;
    }
    return true;
  }

  /**
   * 计算某晶格当前的世界中心坐标与角度
   * @param {number} ringIdx
   * @param {number} sectorIdx
   */
  getCrystalWorldPos(ringIdx, sectorIdx) {
    const p = this.getLayout().planet;
    const ringCount = this.rings.length;
    const sectorCount = this.rings[0]?.length || 16;
    const ringThick = (p.outerR - p.coreR) / Math.max(1, ringCount);
    const rMid = p.coreR + (ringIdx + 0.5) * ringThick;
    const step = (Math.PI * 2) / sectorCount;
    const angle = this.planetAngle + (sectorIdx + 0.5) * step;
    return {
      x: p.cx + Math.cos(angle) * rMid,
      y: p.cy + Math.sin(angle) * rMid,
      angle,
      rInner: p.coreR + ringIdx * ringThick,
      rOuter: p.coreR + (ringIdx + 1) * ringThick,
      a0: this.planetAngle + sectorIdx * step,
      a1: this.planetAngle + (sectorIdx + 1) * step,
    };
  }

  /**
   * 判断球核能否击打指定晶格
   * @param {EnergyCore} core
   * @param {CrystalCell} cell
   */
  canCoreHit(core, cell) {
    if (!cell.alive) return false;
    if (core.special === 'prism' || core.special === 'blackhole') return true;
    if (cell.color === 'dark') return true;
    return cell.color === core.color;
  }

  /**
   * 在当前射界瞄准弧区内寻找最外层可击晶格（过滤已被飞行子弹锁定的晶格防过杀）
   * @param {EnergyCore} core
   * @returns {CrystalCell | null}
   */
  findAimedTarget(core) {
    const sectorCount = this.rings[0]?.length || 16;
    /** @type {CrystalCell | null} */
    let best = null;
    let bestDist = Infinity;

    for (let s = 0; s < sectorCount; s++) {
      // 只检查该扇区最外层的活晶格
      let exposed = null;
      for (let r = this.rings.length - 1; r >= 0; r--) {
        if (this.rings[r][s]?.alive) {
          exposed = this.rings[r][s];
          break;
        }
      }
      if (!exposed || !this.canCoreHit(core, exposed)) continue;
      // 跳过已被飞行子弹锁定的晶格
      if (this.projectiles.some((pr) => pr.targetRing === exposed.ring && pr.targetSector === exposed.sector)) {
        continue;
      }
      const pos = this.getCrystalWorldPos(exposed.ring, exposed.sector);
      const diff = Math.abs(normAngle(pos.angle - AIM_CENTER));
      if (diff <= AIM_HALF_ARC && diff < bestDist) {
        bestDist = diff;
        best = exposed;
      }
    }
    return best;
  }

  /**
   * 检查整颗星球 360° 任意位置是否还存在该球核可击中的最外层晶格（防软锁 & 精准卡死判定）
   * @param {EnergyCore} core
   */
  hasAnyTargetAnywhere(core) {
    for (let r = this.rings.length - 1; r >= 0; r--) {
      for (const cell of this.rings[r]) {
        if (cell.alive && this.isCrystalExposed(cell.ring, cell.sector) && this.canCoreHit(core, cell)) {
          return true;
        }
      }
    }
    return false;
  }

  /**
   * 检查整颗星球是否还有该颜色晶格（含被埋在内层的）
   * @param {EnergyCore} core
   */
  hasColorAnywhereInPlanet(core) {
    if (core.special) return this.aliveCrystals > 0;
    for (const ring of this.rings) {
      for (const c of ring) {
        if (c.alive && (c.color === core.color || c.color === 'dark')) return true;
      }
    }
    return false;
  }

  /**
   * 黑洞干扰块耗尽弹药时：在外围再生 3 格暗物质晶格（暗物质可被任意颜色炮击碎）
   * @param {number} originX
   * @param {number} originY
   */
  triggerBlackHoleRegen(originX, originY) {
    const p = this.getLayout().planet;
    const outerIdx = this.rings.length - 1;
    /** @type {number[]} */
    const emptySectors = [];
    for (let s = 0; s < this.rings[outerIdx].length; s++) {
      if (!this.rings[outerIdx][s].alive) emptySectors.push(s);
    }
    // 打乱挑最多 3 格复活成暗物质
    emptySectors.sort(() => Math.random() - 0.5);
    let spawned = 0;
    for (const s of emptySectors) {
      if (spawned >= 3) break;
      this.rings[outerIdx][s] = { ring: outerIdx, sector: s, color: 'dark', alive: true, flash: 1 };
      const pos = this.getCrystalWorldPos(outerIdx, s);
      this.beams.push({ x1: originX, y1: originY, x2: pos.x, y2: pos.y, color: '#c87aff', life: 0, maxLife: 0.45, width: 4.5 });
      this.spawnBurst(pos.x, pos.y, '#c87aff', 10, 110);
      spawned++;
    }
    if (spawned > 0) {
      this.recountCrystals();
      audio.playBlackHoleRift();
      this.floatingTexts.push({
        x: p.cx,
        y: p.cy - p.outerR * 0.2,
        text: `🟣 黑洞再生 ${spawned} 格暗物质！`,
        color: '#e5b8ff',
        life: 0,
        maxLife: 1.25,
      });
      this.callbacks.onSpecialEvent?.('blackhole', `暗物质晶格已再生 +${spawned}（任意颜色可击碎）`);
      this.emitHud();
    }
  }

  /**
   * 限 1 次道具：解锁第 4 发射轨
   */
  async unlockRailSlot() {
    if (this.boosterUsed.unlockRail || !this.rails[3]?.locked || this.busyAd) {
      this.callbacks.onToast?.('本关第 4 发射轨已解锁');
      return false;
    }
    this.busyAd = true;
    const ok = await sdk.requestAd('rewarded', '解锁第 4 发射轨');
    this.busyAd = false;
    if (!ok) return false;
    this.boosterUsed.unlockRail = true;
    this.rails[3].locked = false;
    audio.playUnlock();
    const r = this.getLayout().railRects[3];
    this.spawnBurst(r.cx, r.cy, '#ffe066', 18, 130);
    this.callbacks.onToast?.('已解锁第 4 发射轨（本关有效）');
    if (this.status === 'deadlock') {
      this.status = 'playing';
      sdk.gameplayStart();
    }
    this.emitHud();
    return true;
  }

  /**
   * 限 1 次道具：🌈 彩虹激光（轰碎最多 10 块最外层晶格）
   */
  async useLaser() {
    if (this.boosterUsed.laser) {
      this.callbacks.onToast?.('本关彩虹激光已用完');
      return false;
    }
    if (this.busyAd || this.aliveCrystals <= 0) return false;
    this.busyAd = true;
    const ok = await sdk.requestAd('rewarded', '彩虹激光轰炸');
    this.busyAd = false;
    if (!ok) return false;

    this.boosterUsed.laser = true;
    if (this.status === 'deadlock') {
      this.status = 'playing';
      sdk.gameplayStart();
    }

    const p = this.getLayout().planet;
    const rainbow = ['#ff5ea8', '#ffb84d', '#fff066', '#59ffa4', '#4fd8ff', '#a26bff'];
    let hits = 0;
    for (let pass = 0; pass < 3 && hits < 10; pass++) {
      for (let r = this.rings.length - 1; r >= 0 && hits < 10; r--) {
        for (const cell of this.rings[r]) {
          if (hits >= 10) break;
          if (!cell.alive || !this.isCrystalExposed(cell.ring, cell.sector)) continue;
          cell.alive = false;
          const pos = this.getCrystalWorldPos(cell.ring, cell.sector);
          const col = rainbow[hits % rainbow.length];
          this.beams.push({ x1: this.width / 2, y1: this.height - 60, x2: pos.x, y2: pos.y, color: col, life: 0, maxLife: 0.45, width: 5.5 });
          this.spawnBurst(pos.x, pos.y, col, 10, 140);
          hits++;
          this.combo++;
          if (this.combo > this.maxCombo) this.maxCombo = this.combo;
        }
      }
    }
    this.recountCrystals();
    this.shakeMag = 7;
    audio.playPrismNova();
    this.floatingTexts.push({ x: p.cx, y: p.cy, text: `🌈 彩虹激光！轰碎 ${hits} 格！`, color: '#fff4a8', life: 0, maxLife: 1.2 });
    this.deadlockTimer = 0.2;
    this.emitHud();
    return true;
  }

  /**
   * 限 1 次道具：🔀 重排队列（把大星球外层可见色提到 Row 0）
   */
  async useShuffle() {
    if (this.boosterUsed.shuffle) {
      this.callbacks.onToast?.('本关重排已用完');
      return false;
    }
    if (this.status !== 'playing' || this.busyAd) return false;
    const total = this.columns.reduce((a, c) => a + c.length, 0);
    if (total <= 1) return false;

    this.busyAd = true;
    const ok = await sdk.requestAd('rewarded', '重排球核队列');
    this.busyAd = false;
    if (!ok) return false;

    this.boosterUsed.shuffle = true;
    const exposedColors = new Set();
    for (let r = this.rings.length - 1; r >= 0; r--) {
      for (const c of this.rings[r]) {
        if (c.alive && this.isCrystalExposed(c.ring, c.sector) && c.color !== 'dark') {
          exposedColors.add(c.color);
        }
      }
    }

    /** @type {EnergyCore[]} */
    const flat = this.columns.flat().map((c) => ({ ...c, pairId: null, lockedById: null, fog: false }));
    flat.sort(() => Math.random() - 0.5);
    // 优先把外层可见颜色放到最前面
    flat.sort((a, b) => {
      const am = a.special || exposedColors.has(a.color) ? 0 : 1;
      const bm = b.special || exposedColors.has(b.color) ? 0 : 1;
      return am - bm;
    });

    const colCount = this.columns.length;
    this.columns = Array.from({ length: colCount }, () => []);
    flat.forEach((c, i) => {
      const ci = i % colCount;
      c.dropOffset = 0.6;
      this.columns[ci].push(c);
    });
    audio.playBooster();
    this.callbacks.onToast?.('队列已重排，外层颜色已置顶！');
    this.emitHud();
    return true;
  }

  /**
   * 限 1 次道具：⚡ 清空轨位（超载清空 1 颗堵塞球核并顺带轰碎 4 块晶格）
   */
  async useEject() {
    if (this.boosterUsed.eject) {
      this.callbacks.onToast?.('本关清空轨位已用完');
      return false;
    }
    const occupied = this.rails.find((r) => !r.locked && r.core !== null);
    if (!occupied || this.busyAd) {
      this.callbacks.onToast?.('当前发射轨没有可清空的球核');
      return false;
    }

    this.busyAd = true;
    const ok = await sdk.requestAd('rewarded', '清空发射轨');
    this.busyAd = false;
    if (!ok) return false;

    this.boosterUsed.eject = true;
    if (this.status === 'deadlock') {
      this.status = 'playing';
      sdk.gameplayStart();
    }

    occupied.core = null;
    // 顺带轰碎 4 块任意外层晶格
    let hits = 0;
    for (let r = this.rings.length - 1; r >= 0 && hits < 4; r--) {
      for (const cell of this.rings[r]) {
        if (hits >= 4) break;
        if (!cell.alive || !this.isCrystalExposed(cell.ring, cell.sector)) continue;
        cell.alive = false;
        const pos = this.getCrystalWorldPos(cell.ring, cell.sector);
        this.spawnBurst(pos.x, pos.y, '#ffe066', 12, 130);
        hits++;
      }
    }
    this.recountCrystals();
    audio.playBooster();
    this.callbacks.onToast?.(`已清空 1 个轨位并轰碎 ${hits} 格！`);
    this.deadlockTimer = 0.2;
    this.emitHud();
    return true;
  }

  /**
   * @param {number} x
   * @param {number} y
   * @param {string} color
   * @param {number} count
   * @param {number} speed
   */
  spawnBurst(x, y, color, count, speed) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = speed * (0.35 + Math.random() * 0.75);
      this.particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, size: 2 + Math.random() * 3.4, color, life: 0, maxLife: 0.34 + Math.random() * 0.3 });
    }
  }

  startLoop() {
    this.lastFrameTime = performance.now();
    const tick = (/** @type {number} */ now) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - this.lastFrameTime) / 1000));
      this.lastFrameTime = now;
      if (this.active) {
        this.update(dt);
        this.render();
      }
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  /** @param {number} dt */
  update(dt) {
    this.time += dt;
    if (this.status === 'playing') {
      this.elapsedSeconds += dt;
      const curSec = Math.floor(this.elapsedSeconds);
      if (curSec !== this.lastDisplayedSec) {
        this.lastDisplayedSec = curSec;
        this.emitHud();
      }
    }

    // 1. 大星球旋转（平时自动慢转，松手后平滑回到默认角速度）
    const baseSpin = this.config?.autoSpinSpeed ?? 0.45;
    if (!this.draggingPlanet) {
      this.spinVelocity += (baseSpin - this.spinVelocity) * Math.min(1, dt * 2.5);
      this.planetAngle += this.spinVelocity * dt;
    }

    if (this.shakeMag > 0.1) this.shakeMag *= Math.pow(0.001, dt);
    else this.shakeMag = 0;

    if (this.comboDecayTimer > 0) {
      this.comboDecayTimer -= dt;
      if (this.comboDecayTimer <= 0) this.combo = 0;
    }

    // 2. 晶格高光衰减
    for (const ring of this.rings) {
      for (const c of ring) {
        if (c.flash > 0) c.flash = Math.max(0, c.flash - dt * 2.5);
      }
    }

    // 3. 队列平滑推进
    for (const col of this.columns) {
      for (const c of col) {
        if (c.dropOffset > 0.004) c.dropOffset *= Math.pow(0.0004, dt);
        else c.dropOffset = 0;
        if (c.shakeTime > 0) c.shakeTime = Math.max(0, c.shakeTime - dt);
        if (c.revealTimer > 0) c.revealTimer = Math.max(0, c.revealTimer - dt);
      }
    }

    // 4. 发射轨自动扫描并连射瞄准区内的最外层同色晶格
    const layout = this.getLayout();
    if (this.status === 'playing') {
      for (let i = 0; i < this.rails.length; i++) {
        const slot = this.rails[i];
        if (slot.recoil > 0) slot.recoil = Math.max(0, slot.recoil - dt * 8);
        if (slot.locked || !slot.core) continue;

        const core = slot.core;
        if (core.ammo <= 0) {
          // 球核打空离轨
          if (core.special === 'blackhole') {
            this.triggerBlackHoleRegen(layout.railRects[i].cx, layout.railRects[i].cy);
          }
          slot.core = null;
          this.deadlockTimer = 0.25;
          continue;
        }

        // 若该普通球核对应的颜色在整颗星球已彻底绝迹（且无暗物质），自动超载撤离腾槽防软锁
        if (!this.hasColorAnywhereInPlanet(core)) {
          this.spawnBurst(layout.railRects[i].cx, layout.railRects[i].cy, '#ffffff', 10, 90);
          slot.core = null;
          this.deadlockTimer = 0.2;
          continue;
        }

        if (slot.fireCd > 0) {
          slot.fireCd -= dt;
          continue;
        }

        const target = this.findAimedTarget(core);
        if (!target) continue;

        const src = layout.railRects[i];
        const style = CRYSTAL_COLORS[core.color] ?? CRYSTAL_COLORS.blue;
        core.ammo--;
        slot.fireCd = FIRE_INTERVAL;
        slot.recoil = 1;

        this.projectiles.push({
          x: src.cx,
          y: src.cy - 18,
          startX: src.cx,
          startY: src.cy - 18,
          targetRing: target.ring,
          targetSector: target.sector,
          color: core.special === 'prism' ? `hsl(${(this.time * 360) % 360},100%,70%)` : style.fill,
          coreId: core.id,
          progress: 0,
          duration: 0.13,
          special: core.special,
        });
        audio.playLaserShot(this.combo);
      }
    }

    // 5. 子弹推进与击碎结算
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const pr = this.projectiles[i];
      pr.progress += dt / pr.duration;
      const tPos = this.getCrystalWorldPos(pr.targetRing, pr.targetSector);
      const p = Math.min(1, pr.progress);
      pr.x = pr.startX + (tPos.x - pr.startX) * p;
      pr.y = pr.startY + (tPos.y - pr.startY) * p;

      if (pr.progress >= 1) {
        this.projectiles.splice(i, 1);
        const cell = this.rings[pr.targetRing]?.[pr.targetSector];
        if (cell && cell.alive) {
          cell.alive = false;
          this.aliveCrystals = Math.max(0, this.aliveCrystals - 1);
          const colStyle = CRYSTAL_COLORS[cell.color] ?? CRYSTAL_COLORS.blue;
          this.spawnBurst(tPos.x, tPos.y, colStyle.fill, 8, 120);
          this.combo++;
          if (this.combo > this.maxCombo) this.maxCombo = this.combo;
          this.comboDecayTimer = 1.65;
          this.shakeMag = Math.min(4.5, this.shakeMag + 1.2);
          audio.playCrystalPop(this.combo);
          this.emitHud();
        }
      }
    }

    // 6. 胜负判定
    if (this.status === 'playing' && this.aliveCrystals === 0 && this.projectiles.length === 0) {
      this.status = 'won';
      this.coreExplodeTimer = 0.05;
      this.fireworkTimer = 0.05;
      const p = layout.planet;
      this.spawnBurst(p.cx, p.cy, '#ffe066', 36, 220);
      this.spawnBurst(p.cx, p.cy, '#58e2ff', 28, 185);
      audio.playWin();
      sdk.happytime();
      sdk.gameplayStop();
      const hud = this.getHud();
      this.callbacks.onHudChange?.(hud);
      this.callbacks.onWin?.(hud);
    }

    // 精准卡死判定：所有解锁轨全满 + 无飞行子弹 + 所有轨上球核在整圈 360° 均无可击目标
    if (this.status === 'playing' && this.projectiles.length === 0 && this.aliveCrystals > 0) {
      if (this.deadlockTimer > 0) {
        this.deadlockTimer -= dt;
      } else {
        const unlockedRails = this.rails.filter((s) => !s.locked);
        const allFull = unlockedRails.every((s) => s.core !== null);
        if (allFull && unlockedRails.every((s) => s.core && !this.hasAnyTargetAnywhere(s.core))) {
          this.status = 'deadlock';
          audio.playFail();
          sdk.gameplayStop();
          const hud = this.getHud();
          this.callbacks.onHudChange?.(hud);
          this.callbacks.onDeadlock?.(hud);
        }
      }
    }

    // 7. 特效衰减
    for (let i = this.beams.length - 1; i >= 0; i--) {
      this.beams[i].life += dt;
      if (this.beams[i].life >= this.beams[i].maxLife) this.beams.splice(i, 1);
    }
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.life += dt;
      if (pt.life >= pt.maxLife) {
        this.particles.splice(i, 1);
        continue;
      }
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vx *= 0.93;
      pt.vy *= 0.93;
    }
    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i];
      ft.life += dt;
      ft.y -= 34 * dt;
      if (ft.life >= ft.maxLife) this.floatingTexts.splice(i, 1);
    }

    if (this.status === 'won') {
      this.fireworkTimer -= dt;
      if (this.fireworkTimer <= 0) {
        this.fireworkTimer = 0.55;
        const colors = ['#ffe066', '#52c8ff', '#ff7fb8', '#7df5b0', '#c892ff'];
        this.spawnBurst(this.width * (0.2 + Math.random() * 0.6), this.height * (0.16 + Math.random() * 0.34), colors[Math.floor(Math.random() * colors.length)], 20, 170);
      }
    }
  }

  render() {
    const ctx = this.ctx;
    ctx.save();
    ctx.scale(this.dpr, this.dpr);
    if (this.shakeMag > 0.2) {
      ctx.translate((Math.random() - 0.5) * this.shakeMag * 2, (Math.random() - 0.5) * this.shakeMag * 2);
    }

    this.renderStarfield(ctx);
    const layout = this.getLayout();
    this.renderCrystalPlanet(ctx, layout);
    this.renderRails(ctx, layout);
    this.renderQueue(ctx, layout);
    this.renderProjectiles(ctx);
    this.renderBeamsAndParticles(ctx);
    this.renderFloatingTexts(ctx);

    ctx.restore();
  }

  /** @param {CanvasRenderingContext2D} ctx */
  renderStarfield(ctx) {
    ctx.clearRect(0, 0, this.width, this.height);
    for (const st of this.stars) {
      const alpha = st.a * (0.5 + 0.5 * Math.sin(this.time * st.sp + st.x * 16));
      ctx.fillStyle = `rgba(220, 238, 255, ${alpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(st.x * this.width, st.y * this.height, st.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  /**
   * 绘制上方巨型旋转彩色晶格星球 + 底部射界瞄准弧区
   * @param {CanvasRenderingContext2D} ctx
   * @param {ReturnType<PlanetJamGame['getLayout']>} layout
   */
  renderCrystalPlanet(ctx, layout) {
    const p = layout.planet;
    const def = PLANET_MAP[this.config?.targetPlanetId ?? 'earth'];

    // 1. 底部发光射界瞄准弧区
    ctx.save();
    ctx.beginPath();
    ctx.arc(p.cx, p.cy, p.outerR + 14, AIM_CENTER - AIM_HALF_ARC, AIM_CENTER + AIM_HALF_ARC);
    ctx.strokeStyle = 'rgba(116, 236, 255, 0.78)';
    ctx.lineWidth = 4.5;
    ctx.lineCap = 'round';
    ctx.shadowColor = '#58d5ff';
    ctx.shadowBlur = 14;
    ctx.stroke();

    // 瞄准扇形微光底幕
    ctx.beginPath();
    ctx.moveTo(p.cx, p.cy + p.outerR + 14);
    ctx.arc(p.cx, p.cy, p.outerR + 14, AIM_CENTER - AIM_HALF_ARC, AIM_CENTER + AIM_HALF_ARC);
    ctx.closePath();
    ctx.fillStyle = 'rgba(88, 213, 255, 0.08)';
    ctx.fill();
    ctx.restore();

    // 2. 星球大气外光晕
    const halo = ctx.createRadialGradient(p.cx, p.cy, p.coreR, p.cx, p.cy, p.outerR * 1.24);
    halo.addColorStop(0, def.glow);
    halo.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(p.cx, p.cy, p.outerR * 1.24, 0, Math.PI * 2);
    ctx.fill();

    // 3. 多层同心环扇形晶格
    for (let r = 0; r < this.rings.length; r++) {
      for (let s = 0; s < this.rings[r].length; s++) {
        const cell = this.rings[r][s];
        if (!cell.alive) continue;
        const pos = this.getCrystalWorldPos(r, s);
        const st = CRYSTAL_COLORS[cell.color] ?? CRYSTAL_COLORS.blue;
        const exposed = this.isCrystalExposed(r, s);
        const gap = 0.022;

        ctx.save();
        ctx.beginPath();
        ctx.arc(p.cx, p.cy, pos.rOuter - 1.5, pos.a0 + gap, pos.a1 - gap, false);
        ctx.arc(p.cx, p.cy, pos.rInner + 1.5, pos.a1 - gap, pos.a0 + gap, true);
        ctx.closePath();

        const g = ctx.createRadialGradient(
          p.cx + Math.cos(pos.angle) * (pos.rInner + 2),
          p.cy + Math.sin(pos.angle) * (pos.rInner + 2),
          2,
          p.cx + Math.cos(pos.angle) * pos.rOuter,
          p.cy + Math.sin(pos.angle) * pos.rOuter,
          pos.rOuter - pos.rInner + 8,
        );
        g.addColorStop(0, st.dark);
        g.addColorStop(0.55, st.fill);
        g.addColorStop(1, st.hi);
        ctx.fillStyle = cell.flash > 0.2 ? '#e5b8ff' : g;
        ctx.globalAlpha = exposed ? 0.96 : 0.56;
        ctx.fill();
        ctx.strokeStyle = exposed ? st.stroke : 'rgba(255,255,255,0.18)';
        ctx.lineWidth = exposed ? 1.4 : 0.7;
        ctx.stroke();
        ctx.restore();
      }
    }

    // 4. 立体球面光影罩 + 中心星球内核
    ctx.save();
    const coreGrad = ctx.createRadialGradient(p.cx - p.coreR * 0.3, p.cy - p.coreR * 0.3, 4, p.cx, p.cy, p.coreR);
    coreGrad.addColorStop(0, def.base);
    coreGrad.addColorStop(0.6, def.mid);
    coreGrad.addColorStop(1, def.dark);
    ctx.fillStyle = coreGrad;
    ctx.shadowColor = def.glow;
    ctx.shadowBlur = 18;
    ctx.beginPath();
    ctx.arc(p.cx, p.cy, p.coreR * 0.96, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 中心显示剩余晶格数或连击狂飙
    ctx.save();
    ctx.textAlign = 'center';
    if (this.combo >= 3) {
      ctx.fillStyle = '#ffe066';
      ctx.font = '900 18px system-ui, -apple-system, sans-serif';
      ctx.shadowColor = 'rgba(0,0,0,0.85)';
      ctx.shadowBlur = 8;
      ctx.fillText(`×${this.combo}`, p.cx, p.cy + 2);
      ctx.font = '700 10px system-ui, -apple-system, sans-serif';
      ctx.fillStyle = '#ffffff';
      ctx.fillText(`剩 ${this.aliveCrystals}`, p.cx, p.cy + 16);
    } else {
      ctx.fillStyle = '#ffffff';
      ctx.font = '900 19px system-ui, -apple-system, sans-serif';
      ctx.shadowColor = 'rgba(0,0,0,0.85)';
      ctx.shadowBlur = 8;
      ctx.fillText(String(this.aliveCrystals), p.cx, p.cy + 3);
      ctx.font = '600 9px system-ui, -apple-system, sans-serif';
      ctx.fillStyle = 'rgba(230,242,255,0.88)';
      ctx.fillText('晶格', p.cx, p.cy + 15);
    }
    ctx.restore();

    // 轻提示可拖动拨转
    ctx.save();
    ctx.fillStyle = 'rgba(186, 214, 255, 0.56)';
    ctx.font = '600 10px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`⇄ 可拖动拨转 · 目标：${def.name}`, p.cx, p.zoneTop + 12);
    ctx.restore();
  }

  /**
   * 绘制中部 3+1 自动连射发射轨
   * @param {CanvasRenderingContext2D} ctx
   * @param {ReturnType<PlanetJamGame['getLayout']>} layout
   */
  renderRails(ctx, layout) {
    const rp = layout.railPanel;
    ctx.save();
    roundRectPath(ctx, rp.x, rp.y, rp.w, rp.h, 16);
    ctx.fillStyle = 'rgba(14, 20, 48, 0.78)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(130, 190, 255, 0.28)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.restore();

    for (let i = 0; i < 4; i++) {
      const r = layout.railRects[i];
      const slot = this.rails[i];
      ctx.save();
      roundRectPath(ctx, r.x, r.y, r.w, r.h, 13);
      if (slot.locked) {
        ctx.fillStyle = 'rgba(28, 32, 62, 0.58)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(255, 210, 120, 0.48)';
        ctx.setLineDash([4, 3]);
        ctx.lineWidth = 1.4;
        ctx.stroke();
        ctx.setLineDash([]);
        drawLockIcon(ctx, r.cx, r.cy - 4, 22, '#ffd573');
        ctx.fillStyle = 'rgba(255, 225, 145, 0.9)';
        ctx.font = '700 9px system-ui, -apple-system, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('广告×1', r.cx, r.y + r.h - 6);
      } else {
        ctx.fillStyle = slot.core ? 'rgba(34, 52, 104, 0.65)' : 'rgba(10, 16, 38, 0.62)';
        ctx.fill();
        ctx.strokeStyle = slot.core ? 'rgba(128, 220, 255, 0.55)' : 'rgba(255,255,255,0.16)';
        ctx.lineWidth = 1.3;
        ctx.stroke();

        if (slot.core) {
          this.drawCoreChip(ctx, slot.core, r.cx, r.cy + slot.recoil * 4, r.w * 0.86, r.h * 0.86, true);
        }
      }
      ctx.restore();
    }
  }

  /**
   * 绘制单个星能球核（含彩虹流光 / 黑洞光环 / 迷雾 ? / 弹药数）
   * @param {CanvasRenderingContext2D} ctx
   * @param {EnergyCore} core
   * @param {number} cx
   * @param {number} cy
   * @param {number} w
   * @param {number} h
   * @param {boolean} isFront
   */
  drawCoreChip(ctx, core, cx, cy, w, h, isFront) {
    ctx.save();
    roundRectPath(ctx, cx - w / 2, cy - h / 2, w, h, 12);

    if (core.fog) {
      const fogG = ctx.createLinearGradient(cx, cy - h / 2, cx, cy + h / 2);
      fogG.addColorStop(0, '#5a4686');
      fogG.addColorStop(1, '#2a2048');
      ctx.fillStyle = fogG;
      ctx.fill();
      ctx.strokeStyle = 'rgba(204, 178, 255, 0.52)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = '#efe2ff';
      ctx.font = '900 20px system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('?', cx, cy + 7);
      ctx.restore();
      return;
    }

    const st = CRYSTAL_COLORS[core.color] ?? CRYSTAL_COLORS.blue;
    if (core.special === 'prism') {
      const hue = (this.time * 120) % 360;
      const rg = ctx.createLinearGradient(cx - w / 2, cy - h / 2, cx + w / 2, cy + h / 2);
      rg.addColorStop(0, `hsl(${hue}, 100%, 66%)`);
      rg.addColorStop(0.5, `hsl(${(hue + 120) % 360}, 100%, 68%)`);
      rg.addColorStop(1, `hsl(${(hue + 240) % 360}, 100%, 66%)`);
      ctx.fillStyle = rg;
    } else {
      const g = ctx.createLinearGradient(cx, cy - h / 2, cx, cy + h / 2);
      g.addColorStop(0, st.hi);
      g.addColorStop(0.32, st.fill);
      g.addColorStop(1, st.dark);
      ctx.fillStyle = g;
    }

    if (!isFront) ctx.globalAlpha = 0.72;
    ctx.fill();
    ctx.strokeStyle = isFront ? st.stroke : 'rgba(255,255,255,0.28)';
    ctx.lineWidth = isFront ? 2 : 1.1;
    ctx.stroke();

    // 弹药数字 / 特殊标志
    ctx.fillStyle = '#ffffff';
    ctx.shadowColor = 'rgba(0,0,0,0.8)';
    ctx.shadowBlur = 4;
    ctx.textAlign = 'center';
    if (core.special === 'prism') {
      ctx.font = '800 11px system-ui, -apple-system, sans-serif';
      ctx.fillText('🌈', cx, cy - 2);
      ctx.font = '900 15px system-ui, -apple-system, sans-serif';
      ctx.fillText(String(core.ammo), cx, cy + 14);
    } else if (core.special === 'blackhole') {
      ctx.font = '800 11px system-ui, -apple-system, sans-serif';
      ctx.fillText('🟣', cx, cy - 2);
      ctx.font = '900 15px system-ui, -apple-system, sans-serif';
      ctx.fillText(String(core.ammo), cx, cy + 14);
    } else {
      ctx.font = '900 19px system-ui, -apple-system, sans-serif';
      ctx.fillText(String(core.ammo), cx, cy + 7);
    }

    // 斜向依赖锁小锁标记
    if (core.lockedById && !this.isCoreUnlocked(core)) {
      drawLockIcon(ctx, cx + w * 0.3, cy - h * 0.3, 14, '#ffe066');
    }

    ctx.restore();
  }

  /**
   * 绘制下方 5~6 串解谜队列 + ⚡ 横向/斜向限制线
   * @param {CanvasRenderingContext2D} ctx
   * @param {ReturnType<PlanetJamGame['getLayout']>} layout
   */
  renderQueue(ctx, layout) {
    const q = layout.queue;

    // 淡背景轨道
    for (let c = 0; c < this.columns.length; c++) {
      const colX = q.startX + c * (q.colW + q.colGap);
      roundRectPath(ctx, colX, q.y, q.colW, q.h, 14);
      ctx.fillStyle = 'rgba(18, 28, 66, 0.32)';
      ctx.fill();
    }

    ctx.save();
    ctx.beginPath();
    ctx.rect(q.x - 10, q.y - 4, q.w + 20, q.h + 8);
    ctx.clip();

    // 记录可见球核屏幕位置用于绘制限制线
    /** @type {Map<number, { x: number; y: number }>} */
    const posMap = new Map();
    /** @type {Map<number, Array<{ x: number; y: number }>>} */
    const pairMap = new Map();

    for (let c = 0; c < this.columns.length; c++) {
      const col = this.columns[c];
      const maxR = Math.min(VISIBLE_ROWS + 1, col.length);
      for (let r = maxR - 1; r >= 0; r--) {
        const core = col[r];
        const base = layout.getQueueCenter(c, r + core.dropOffset);
        const shakeX = core.shakeTime > 0 ? Math.sin(core.shakeTime * 55) * 5 : 0;
        const x = base.x + shakeX;
        const y = base.y;
        posMap.set(core.id, { x, y });
        if (core.pairId !== null) {
          const list = pairMap.get(core.pairId) ?? [];
          list.push({ x, y });
          pairMap.set(core.pairId, list);
        }
        const scale = r === 0 ? 1 : 0.92;
        this.drawCoreChip(ctx, core, x, y, q.colW * 0.9 * scale, q.cellH * scale, r === 0 && this.isCoreUnlocked(core));
      }
    }

    // 绘制横向双星限制线
    for (const pts of pairMap.values()) {
      if (pts.length < 2) continue;
      ctx.save();
      ctx.strokeStyle = '#ff6ec7';
      ctx.lineWidth = 4.5;
      ctx.shadowColor = '#ff5ea8';
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      ctx.lineTo(pts[1].x, pts[1].y);
      ctx.stroke();
      ctx.restore();
    }

    // 绘制斜向依赖锁链
    for (const col of this.columns) {
      for (let r = 0; r < Math.min(VISIBLE_ROWS, col.length); r++) {
        const core = col[r];
        if (!core.lockedById) continue;
        const a = posMap.get(core.id);
        const b = posMap.get(core.lockedById);
        if (!a || !b) continue;
        ctx.save();
        ctx.strokeStyle = '#ffe066';
        ctx.lineWidth = 3;
        ctx.setLineDash([5, 4]);
        ctx.shadowColor = '#ffb732';
        ctx.shadowBlur = 8;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
        ctx.restore();
      }
    }

    // 底部柔和深空渐隐（不剧透具体排数）
    const fadeH = 26;
    const botFade = ctx.createLinearGradient(0, q.y + q.h - fadeH, 0, q.y + q.h);
    botFade.addColorStop(0, 'rgba(6, 10, 28, 0)');
    botFade.addColorStop(1, 'rgba(6, 10, 28, 0.85)');
    ctx.fillStyle = botFade;
    ctx.fillRect(q.x - 10, q.y + q.h - fadeH, q.w + 20, fadeH + 2);

    ctx.restore();
  }

  /** @param {CanvasRenderingContext2D} ctx */
  renderProjectiles(ctx) {
    for (const pr of this.projectiles) {
      ctx.save();
      ctx.fillStyle = pr.color;
      ctx.shadowColor = pr.color;
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.arc(pr.x, pr.y, pr.special ? 6.5 : 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(pr.x, pr.y, 2.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  /** @param {CanvasRenderingContext2D} ctx */
  renderBeamsAndParticles(ctx) {
    for (const b of this.beams) {
      const alpha = Math.max(0, 1 - b.life / b.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = b.color;
      ctx.lineWidth = b.width * (0.4 + alpha * 0.8);
      ctx.lineCap = 'round';
      ctx.shadowColor = b.color;
      ctx.shadowBlur = 14;
      ctx.beginPath();
      ctx.moveTo(b.x1, b.y1);
      ctx.lineTo(b.x2, b.y2);
      ctx.stroke();
      ctx.restore();
    }
    for (const pt of this.particles) {
      const alpha = Math.max(0, 1 - pt.life / pt.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.size * (0.4 + alpha * 0.6), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  /** @param {CanvasRenderingContext2D} ctx */
  renderFloatingTexts(ctx) {
    for (const ft of this.floatingTexts) {
      const alpha = Math.max(0, 1 - ft.life / ft.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = '800 15px system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.shadowColor = 'rgba(0,0,0,0.78)';
      ctx.shadowBlur = 8;
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
      ctx.restore();
    }
  }
}
