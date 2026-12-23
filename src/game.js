// @ts-check
/**
 * 星控消消乐（Planet Jam）v2.0.0 核心引擎 · 方案 C
 * 1. 真 3D 立体可 360° 自由拖动旋转的晶格星球（经纬弧面投影 + 背面剔除 + Z排序 + 内嵌真实 3D 天体内核逐格破壳显露）
 * 2. 中部 3+1 合成发射轨（二合一）：
 *    - 下方无数字彩色碎片点击入轨，同色自动叠 1/3 → 2/3 → 3/3 瞬间合成 Lv.1 星能晶核自动连射
 *    - 若轨上同时存在 2 颗同色普通 Lv.1 晶核 → 自动磁吸过载合体为 Lv.2 巨星核（腾空 1 轨 + 弹药+3 + 溅射冲击波）
 * 3. 四大特色星核（均 3 碎合成）：普通色 / 🌈光体彩虹 / 🟣黑洞暗物质再生 / 🌀隐藏混沌（仅冲散 3D 星球晶格重排）
 * 4. 下方 5 串无数字能量碎片队列（星云迷雾 `?` + 干净不跨屏乱拉的引力限制线）
 * 5. 所有广告功能每关严格限用 1 次
 */

import * as audio from './audio.js?v=2.0.0';
import * as sdk from './sdk.js?v=2.0.0';
import { CRYSTAL_COLORS, PLANET_MAP } from './planets.js?v=2.0.0';
import { generateLevel } from './levelGen.js?v=2.0.0';

/**
 * @typedef {import('./planets.js').PlanetId} PlanetId
 * @typedef {import('./planets.js').CrystalColorId} CrystalColorId
 * @typedef {import('./levelGen.js').GameMode} GameMode
 * @typedef {import('./levelGen.js').LevelConfig} LevelConfig
 * @typedef {import('./levelGen.js').SphereTile} SphereTile
 * @typedef {import('./levelGen.js').EnergyShard} EnergyShard
 * @typedef {import('./levelGen.js').SpecialKind} SpecialKind
 * @typedef {{
 *   locked: boolean;
 *   kind: 'empty' | 'charging' | 'core';
 *   color: CrystalColorId | SpecialKind | null;
 *   count: number;     // charging: 1..2
 *   level: 1 | 2;      // core: 1=普通, 2=双核过载巨核
 *   ammo: number;
 *   maxAmmo: number;
 *   special?: SpecialKind;
 *   fireCd: number;
 *   recoil: number;
 *   pulse: number;
 * }} RailSlot
 * @typedef {{
 *   x: number; y: number;
 *   startX: number; startY: number;
 *   targetTileId: number;
 *   color: string;
 *   level: 1 | 2;
 *   special?: SpecialKind;
 *   progress: number;
 *   duration: number;
 * }} Projectile
 * @typedef {{
 *   x: number; y: number;
 *   startX: number; startY: number;
 *   endX: number; endY: number;
 *   color: string;
 *   special?: SpecialKind;
 *   progress: number;
 *   duration: number;
 *   onArrive: () => void;
 * }} ShardFlight
 * @typedef {{
 *   x1: number; y1: number; x2: number; y2: number;
 *   color: string; life: number; maxLife: number; width: number;
 * }} BeamFx
 * @typedef {{
 *   x: number; y: number; r: number; maxR: number;
 *   color: string; life: number; maxLife: number;
 * }} ShockwaveFx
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
 *   aliveTiles: number;
 *   totalTiles: number;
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
 *   onSpecialEvent?: (type: 'synth' | 'overload' | 'prism' | 'blackhole' | 'chaos' | 'unlink', detail: string) => void;
 *   onToast?: (msg: string) => void;
 * }} GameCallbacks
 */

const VISIBLE_ROWS = 4;
const AIM_MIN_NZ = 0.44; // 正面瞄准圈最小 Z 法线
const FIRE_INTERVAL = 0.13;
const ORDINARY_CORE_AMMO = 6;

/** @param {number} t */
function easeOutCubic(t) {
  return 1 - Math.pow(1 - t, 3);
}

/** @param {number} t */
function easeInOutQuad(t) {
  return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
}

/**
 * 3D 球面点绕 Y 轴（经度）再绕 X 轴（纬度）旋转
 * @param {number} x
 * @param {number} y
 * @param {number} z
 * @param {number} cosY
 * @param {number} sinY
 * @param {number} cosX
 * @param {number} sinX
 */
function rotate3D(x, y, z, cosY, sinY, cosX, sinX) {
  const x1 = x * cosY + z * sinY;
  const z1 = -x * sinY + z * cosY;
  const y2 = y * cosX - z1 * sinX;
  const z2 = y * sinX + z1 * cosX;
  return { x: x1, y: y2, z: z2 };
}

/**
 * @param {number} lat
 * @param {number} lon
 */
function sphericalToCartesian(lat, lon) {
  const cl = Math.cos(lat);
  return { x: cl * Math.sin(lon), y: Math.sin(lat), z: cl * Math.cos(lon) };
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

/**
 * 绘制无数字的多面体能量碎片菱晶
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} cx
 * @param {number} cy
 * @param {number} size
 * @param {string} fill
 * @param {string} hi
 * @param {string} dark
 * @param {string} stroke
 */
function drawCrystalGemPath(ctx, cx, cy, size, fill, hi, dark, stroke) {
  const hw = size * 0.46;
  const hh = size * 0.52;
  ctx.beginPath();
  ctx.moveTo(cx, cy - hh);
  ctx.lineTo(cx + hw, cy - hh * 0.24);
  ctx.lineTo(cx + hw * 0.82, cy + hh * 0.58);
  ctx.lineTo(cx, cy + hh);
  ctx.lineTo(cx - hw * 0.82, cy + hh * 0.58);
  ctx.lineTo(cx - hw, cy - hh * 0.24);
  ctx.closePath();

  const g = ctx.createLinearGradient(cx - hw, cy - hh, cx + hw, cy + hh);
  g.addColorStop(0, hi);
  g.addColorStop(0.42, fill);
  g.addColorStop(1, dark);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // 内部立体棱面高光
  ctx.beginPath();
  ctx.moveTo(cx, cy - hh * 0.85);
  ctx.lineTo(cx + hw * 0.45, cy - hh * 0.1);
  ctx.lineTo(cx, cy + hh * 0.35);
  ctx.lineTo(cx - hw * 0.45, cy - hh * 0.1);
  ctx.closePath();
  ctx.fillStyle = 'rgba(255,255,255,0.28)';
  ctx.fill();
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

    /** @type {SphereTile[]} */
    this.tiles = [];
    /** @type {EnergyShard[][]} */
    this.columns = [];
    /** @type {RailSlot[]} */
    this.rails = [];

    /** @type {Map<string, HTMLImageElement>} */
    this.planetImgCache = new Map();

    /** @type {Projectile[]} */
    this.projectiles = [];
    /** @type {ShardFlight[]} */
    this.shardFlights = [];
    /** @type {BeamFx[]} */
    this.beams = [];
    /** @type {ShockwaveFx[]} */
    this.shockwaves = [];
    /** @type {Particle[]} */
    this.particles = [];
    /** @type {FloatingText[]} */
    this.floatingTexts = [];

    // 真 3D 球体旋转姿态（rotY=经度, rotX=纬度）
    this.rotY = 0;
    this.rotX = 0.28;
    this.velY = 0.35;
    this.velX = 0;
    this.dragging = false;
    this.dragPid = -1;
    this.dragLastX = 0;
    this.dragLastY = 0;

    // 混沌重排动画控制
    this.chaosTimer = 0;
    this.chaosShuffled = false;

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
    this.totalTiles = 0;
    this.aliveTiles = 0;
    this.deadlockTimer = 0;
    this.fireworkTimer = 0;

    /** @type {BoosterUsedState} */
    this.boosterUsed = { laser: false, shuffle: false, eject: false, unlockRail: false };

    /** @type {Array<{ x: number; y: number; r: number; a: number; sp: number }>} */
    this.stars = Array.from({ length: 84 }, () => ({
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

  /** @param {PlanetId} pid */
  getPlanetImg(pid) {
    let img = this.planetImgCache.get(pid);
    if (!img) {
      img = new Image();
      img.src = PLANET_MAP[pid]?.image ?? './assets/planets/earth.jpg?v=2.0.0';
      this.planetImgCache.set(pid, img);
    }
    return img;
  }

  /** @param {boolean} flag */
  setActive(flag) {
    this.active = flag;
    if (flag) this.resize();
    else sdk.gameplayStop();
  }

  getLayout() {
    const w = this.width;
    const h = this.height;
    const colCount = Math.max(5, this.columns.length || 5);
    const padX = Math.max(10, Math.min(20, w * 0.03));
    const innerW = w - padX * 2;

    // 1. 上方真 3D 立体旋转星球舞台（~45%）
    const sphereZoneTop = 6;
    const sphereZoneH = Math.max(210, Math.min(330, h * 0.45));
    const cx = w / 2;
    const cy = sphereZoneTop + sphereZoneH * 0.51;
    const radius = Math.max(76, Math.min(innerW * 0.36, sphereZoneH * 0.425));

    // 2. 中部 3+1 合成发射轨（~15%）
    const railY = sphereZoneTop + sphereZoneH + 4;
    const railH = Math.max(78, Math.min(94, h * 0.145));
    const railGap = Math.max(8, innerW * 0.024);
    const railW = Math.min(86, (innerW - railGap * 3) / 4);
    const railTotalW = railW * 4 + railGap * 3;
    const railStartX = (w - railTotalW) / 2;
    const slotH = Math.min(72, railH - 14);
    const slotY = railY + (railH - slotH) / 2 + 3;

    const railRects = [0, 1, 2, 3].map((i) => ({
      x: railStartX + i * (railW + railGap),
      y: slotY,
      w: railW,
      h: slotH,
      cx: railStartX + i * (railW + railGap) + railW / 2,
      cy: slotY + slotH / 2,
    }));

    // 3. 下方 5 串无数字能量碎片队列（~40%）
    const qTop = railY + railH + 8;
    const qBot = h - 6;
    const qH = Math.max(150, qBot - qTop);
    const colGap = Math.max(6, Math.min(12, innerW * 0.02));
    const cellW = Math.min(78, (innerW - colGap * (colCount - 1)) / colCount);
    const rowStepY = Math.min(62, Math.max(44, qH / VISIBLE_ROWS));
    const cellH = rowStepY - 7;
    const qTotalW = cellW * colCount + colGap * (colCount - 1);
    const qStartX = (w - qTotalW) / 2;
    const row0Y = qTop + rowStepY * 0.52;

    const getQueueCenter = (/** @type {number} */ col, /** @type {number} */ row) => ({
      x: qStartX + col * (cellW + colGap) + cellW / 2,
      y: row0Y + row * rowStepY,
    });

    return {
      sphere: { cx, cy, r: radius, zoneTop: sphereZoneTop, zoneH: sphereZoneH },
      railPanel: { x: railStartX - 8, y: railY, w: railTotalW + 16, h: railH },
      railRects,
      queue: { x: qStartX - 6, y: qTop, w: qTotalW + 12, h: qH, startX: qStartX, colW: cellW, colGap, cellH, rowStepY },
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
    this.tiles = gen.tiles;
    this.columns = gen.columns;
    this.getPlanetImg(gen.config.targetPlanetId);

    this.rails = [0, 1, 2, 3].map((i) => ({
      locked: i === 3,
      kind: 'empty',
      color: null,
      count: 0,
      level: 1,
      ammo: 0,
      maxAmmo: 0,
      fireCd: 0,
      recoil: 0,
      pulse: 0,
    }));

    this.projectiles = [];
    this.shardFlights = [];
    this.beams = [];
    this.shockwaves = [];
    this.particles = [];
    this.floatingTexts = [];
    this.rotY = 0.2;
    this.rotX = 0.26;
    this.velY = gen.config.autoSpinSpeed;
    this.velX = 0;
    this.dragging = false;
    this.chaosTimer = 0;
    this.chaosShuffled = false;
    this.status = 'playing';
    this.active = true;
    this.busyAd = false;
    this.elapsedSeconds = 0;
    this.lastDisplayedSec = 0;
    this.combo = 0;
    this.maxCombo = 0;
    this.comboDecayTimer = 0;
    this.shakeMag = 0;
    this.deadlockTimer = 0;
    this.fireworkTimer = 0;
    this.boosterUsed = { laser: false, shuffle: false, eject: false, unlockRail: false };
    this.recountTiles();
    this.resize();
    this.emitHud();
    sdk.gameplayStart();
  }

  recountTiles() {
    this.totalTiles = this.tiles.length;
    this.aliveTiles = this.tiles.filter((t) => t.alive).length;
  }

  /** @returns {HudSnapshot} */
  getHud() {
    return {
      mode: this.mode,
      level: this.level,
      targetPlanetId: this.config?.targetPlanetId ?? 'earth',
      difficultyLabel: this.config?.difficultyLabel ?? '简单',
      aliveTiles: this.aliveTiles,
      totalTiles: this.totalTiles,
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
  existsInColumns(id) {
    return this.columns.some((col) => col.some((s) => s.id === id));
  }

  /** @param {EnergyShard} sh */
  isShardUnlocked(sh) {
    if (!sh.lockedById) return true;
    return !this.existsInColumns(sh.lockedById);
  }

  /** @param {PointerEvent} e */
  handlePointerDown(e) {
    if (!this.active || this.status !== 'playing' || this.busyAd) return;
    const { x, y } = this.getCanvasPoint(e);
    const layout = this.getLayout();

    // 1. 3D 球体区域：按住上下左右 360° 自由拖动地球仪
    const sp = layout.sphere;
    if (Math.hypot(x - sp.cx, y - sp.cy) <= sp.r * 1.24) {
      this.dragging = true;
      this.dragPid = e.pointerId;
      this.dragLastX = x;
      this.dragLastY = y;
      this.velY = 0;
      this.velX = 0;
      return;
    }

    // 2. 第 4 锁定发射轨：限 1 次广告解锁
    const lr = layout.railRects[3];
    if (this.rails[3]?.locked && x >= lr.x && x <= lr.x + lr.w && y >= lr.y && y <= lr.y + lr.h) {
      this.unlockRailSlot();
      return;
    }

    // 3. 下方 5 串碎片队列
    const q = layout.queue;
    for (let c = 0; c < this.columns.length; c++) {
      const col = this.columns[c];
      const maxR = Math.min(VISIBLE_ROWS, col.length);
      for (let r = 0; r < maxR; r++) {
        const pos = layout.getQueueCenter(c, r);
        if (Math.abs(x - pos.x) <= q.colW * 0.5 && Math.abs(y - pos.y) <= q.cellH * 0.54) {
          if (r === 0) {
            this.tryPickShard(c);
          } else {
            col[r].shakeTime = 0.25;
            audio.playBlocked();
            this.callbacks.onToast?.('请先收集最上方高亮的碎片');
          }
          return;
        }
      }
    }
  }

  /** @param {PointerEvent} e */
  handlePointerMove(e) {
    if (!this.dragging || e.pointerId !== this.dragPid) return;
    const { x, y } = this.getCanvasPoint(e);
    const dx = x - this.dragLastX;
    const dy = y - this.dragLastY;
    this.rotY += dx * 0.011;
    this.rotX = Math.max(-1.08, Math.min(1.08, this.rotX + dy * 0.009));
    this.velY = dx * 0.22;
    this.velX = dy * 0.16;
    this.dragLastX = x;
    this.dragLastY = y;
  }

  /** @param {PointerEvent} e */
  handlePointerUp(e) {
    if (this.dragging && e.pointerId === this.dragPid) {
      this.dragging = false;
      this.dragPid = -1;
    }
  }

  /**
   * 找某颜色碎片的目标发射轨索引（优先已有同类正在 charging 蓄能的槽，其次空闲槽）
   * @param {CrystalColorId | SpecialKind} color
   * @returns {number}
   */
  findTargetRailForShard(color) {
    const chIdx = this.rails.findIndex((s) => !s.locked && s.kind === 'charging' && s.color === color && s.count < 3);
    if (chIdx !== -1) return chIdx;
    return this.rails.findIndex((s) => !s.locked && s.kind === 'empty');
  }

  /** @param {number} colIndex */
  tryPickShard(colIndex) {
    const col = this.columns[colIndex];
    if (!col || col.length === 0) return;
    const shard = col[0];

    if (!this.isShardUnlocked(shard)) {
      shard.shakeTime = 0.26;
      audio.playBlocked();
      this.callbacks.onToast?.('被限制线锁定，请先收集前端碎片');
      return;
    }

    // 横向双星绑定：需两颗都在 Row 0
    if (shard.pairId !== null) {
      let mateCol = -1;
      for (let c = 0; c < this.columns.length; c++) {
        if (c !== colIndex && this.columns[c][0]?.pairId === shard.pairId) {
          mateCol = c;
          break;
        }
      }
      if (mateCol === -1) {
        shard.shakeTime = 0.26;
        audio.playBlocked();
        this.callbacks.onToast?.('双星绑定：请先把另一颗相连碎片移到最上方');
        return;
      }
      const mate = this.columns[mateCol][0];
      if (!this.isShardUnlocked(mate)) {
        shard.shakeTime = 0.26;
        audio.playBlocked();
        this.callbacks.onToast?.('相连碎片仍被锁定');
        return;
      }

      // 模拟检查是否能同时容纳两颗
      const dstA = this.findTargetRailForShard(shard.color);
      if (dstA === -1) {
        shard.shakeTime = 0.26;
        audio.playBlocked();
        this.callbacks.onToast?.('发射轨已满，无法容纳双星碎片');
        return;
      }
      const willOccupyNew = this.rails[dstA].kind === 'empty';
      const mateCanStackSame = shard.color === mate.color && this.rails[dstA].kind === 'charging' && this.rails[dstA].count < 2;
      const freeCount = this.rails.filter((s) => !s.locked && s.kind === 'empty').length;
      const mateCanStackOther = this.rails.some((s, i) => i !== dstA && !s.locked && s.kind === 'charging' && s.color === mate.color && s.count < 3);
      if (!mateCanStackSame && !mateCanStackOther && freeCount - (willOccupyNew ? 1 : 0) < 1) {
        shard.shakeTime = 0.26;
        audio.playBlocked();
        this.callbacks.onToast?.('发射轨空间不足，无法同时收取双星');
        return;
      }

      col.shift();
      this.columns[mateCol].shift();
      this.advanceColumn(colIndex);
      this.advanceColumn(mateCol);
      shard.pairId = null;
      mate.pairId = null;
      this.dispatchSingleShard(shard, colIndex);
      this.dispatchSingleShard(mate, mateCol);
      audio.playUnlink();
      this.callbacks.onSpecialEvent?.('unlink', '双星连线解开，两块碎片同步入轨！');
      return;
    }

    const dst = this.findTargetRailForShard(shard.color);
    if (dst === -1) {
      shard.shakeTime = 0.26;
      audio.playBlocked();
      this.callbacks.onToast?.('发射轨已满，先旋转星球击碎晶格或使用道具');
      return;
    }

    col.shift();
    this.advanceColumn(colIndex);
    this.dispatchSingleShard(shard, colIndex);
  }

  /**
   * @param {EnergyShard} shard
   * @param {number} colIndex
   */
  dispatchSingleShard(shard, colIndex) {
    const dstIdx = this.findTargetRailForShard(shard.color);
    if (dstIdx === -1) return;

    const layout = this.getLayout();
    const src = layout.getQueueCenter(colIndex, 0);
    const dst = layout.railRects[dstIdx];
    const slot = this.rails[dstIdx];

    // 逻辑立即占位并推进充能，避免连点抢槽
    slot.kind = 'charging';
    slot.color = shard.color;
    slot.special = shard.special;
    slot.count++;
    slot.pulse = 1;
    audio.playLoadRail();

    const style = CRYSTAL_COLORS[shard.color] ?? CRYSTAL_COLORS.blue;
    this.shardFlights.push({
      x: src.x,
      y: src.y,
      startX: src.x,
      startY: src.y,
      endX: dst.cx,
      endY: dst.cy,
      color: style.fill,
      special: shard.special,
      progress: 0,
      duration: 0.2,
      onArrive: () => this.onShardArrivedRail(dstIdx),
    });

    this.deadlockTimer = 0.35;
    this.emitHud();
  }

  /** @param {number} railIdx */
  onShardArrivedRail(railIdx) {
    const slot = this.rails[railIdx];
    const r = this.getLayout().railRects[railIdx];
    if (!slot || slot.kind !== 'charging' || !slot.color) return;

    const st = CRYSTAL_COLORS[slot.color] ?? CRYSTAL_COLORS.blue;
    this.spawnBurst(r.cx, r.cy, st.fill, 8, 90);

    // 凑齐 3 块同类碎片 → 合成星能晶核！
    if (slot.count >= 3) {
      slot.kind = 'core';
      slot.level = 1;
      slot.count = 3;
      slot.fireCd = 0.08;
      slot.pulse = 1;

      if (slot.special === 'prism') {
        slot.ammo = 7;
        slot.maxAmmo = 7;
        audio.playPrismNova();
        this.spawnBurst(r.cx, r.cy, '#ff7ee0', 22, 160);
        this.callbacks.onSpecialEvent?.('prism', '🌈 合成光体彩虹晶核！无视颜色横扫正面！');
      } else if (slot.special === 'blackhole') {
        slot.ammo = 5;
        slot.maxAmmo = 5;
        audio.playBlackHoleRift();
        this.spawnBurst(r.cx, r.cy, '#c87aff', 20, 150);
        this.callbacks.onSpecialEvent?.('blackhole', '🟣 合成黑洞晶核！打空后将再生暗物质！');
      } else if (slot.special === 'chaos') {
        slot.ammo = 0;
        slot.maxAmmo = 0;
        this.triggerChaosShuffle(r.cx, r.cy);
        this.resetRail(slot);
      } else {
        slot.ammo = ORDINARY_CORE_AMMO;
        slot.maxAmmo = ORDINARY_CORE_AMMO;
        audio.playSynthesize();
        this.spawnBurst(r.cx, r.cy, st.hi, 18, 135);
        this.floatingTexts.push({ x: r.cx, y: r.cy - 28, text: `合成 ${st.label}晶核!`, color: st.hi, life: 0, maxLife: 0.9 });
        this.tryOverloadMerge();
      }
      this.deadlockTimer = 0.35;
      this.emitHud();
    }
  }

  /**
   * 方案 C 核心亮点：若发射轨同时存在 2 颗同色普通 Lv.1 晶核 → 自动过载合体为 Lv.2 巨星核（腾空 1 槽 + 弹药+3 + 溅射）
   */
  tryOverloadMerge() {
    for (let i = 0; i < this.rails.length; i++) {
      const a = this.rails[i];
      if (a.locked || a.kind !== 'core' || a.special || a.level !== 1 || !a.color) continue;
      for (let j = i + 1; j < this.rails.length; j++) {
        const b = this.rails[j];
        if (b.locked || b.kind !== 'core' || b.special || b.level !== 1 || b.color !== a.color) continue;

        const rA = this.getLayout().railRects[i];
        const rB = this.getLayout().railRects[j];
        const st = CRYSTAL_COLORS[a.color] ?? CRYSTAL_COLORS.blue;

        a.level = 2;
        a.ammo = a.ammo + b.ammo + 3;
        a.maxAmmo = a.ammo;
        a.pulse = 1;
        this.resetRail(b);

        audio.playOverload();
        this.beams.push({ x1: rB.cx, y1: rB.cy, x2: rA.cx, y2: rA.cy, color: '#ffe066', life: 0, maxLife: 0.4, width: 6 });
        this.shockwaves.push({ x: rA.cx, y: rA.cy, r: 8, maxR: 84, color: '#ffe066', life: 0, maxLife: 0.45 });
        this.spawnBurst(rA.cx, rA.cy, '#ffe066', 24, 170);
        this.floatingTexts.push({ x: rA.cx, y: rA.cy - 34, text: `🔥 Lv.2 过载巨核！`, color: '#ffe066', life: 0, maxLife: 1.25 });
        this.callbacks.onSpecialEvent?.('overload', `${st.label}双核过载合体 Lv.2！腾出 1 轨 + 溅射爆破！`);
        return true;
      }
    }
    return false;
  }

  /** @param {RailSlot} slot */
  resetRail(slot) {
    slot.kind = 'empty';
    slot.color = null;
    slot.count = 0;
    slot.level = 1;
    slot.ammo = 0;
    slot.maxAmmo = 0;
    slot.special = undefined;
    slot.fireCd = 0;
    slot.recoil = 0;
    slot.pulse = 0;
  }

  /**
   * 隐藏混沌星核：只冲散上方 3D 大星球的剩余晶格并重新随机排布！
   * @param {number} originX
   * @param {number} originY
   */
  triggerChaosShuffle(originX, originY) {
    const sp = this.getLayout().sphere;
    this.chaosTimer = 0.85;
    this.chaosShuffled = false;
    this.shakeMag = 8;
    audio.playChaosStorm();
    this.beams.push({ x1: originX, y1: originY, x2: sp.cx, y2: sp.cy, color: '#e6d4ff', life: 0, maxLife: 0.55, width: 8 });
    this.shockwaves.push({ x: sp.cx, y: sp.cy, r: 12, maxR: sp.r * 1.9, color: '#d8b8ff', life: 0, maxLife: 0.65 });
    this.spawnBurst(sp.cx, sp.cy, '#d8b8ff', 28, 220);
    this.floatingTexts.push({ x: sp.cx, y: sp.cy - 10, text: '🌀 混沌风暴！星球晶格重排！', color: '#f0dcff', life: 0, maxLife: 1.45 });
    this.callbacks.onSpecialEvent?.('chaos', '隐藏混沌星核触发！3D 星球晶格已冲散重排！');
  }

  /** @param {number} colIndex */
  advanceColumn(colIndex) {
    const col = this.columns[colIndex];
    for (let r = 0; r < col.length; r++) col[r].dropOffset += 1;
    if (col[0] && col[0].fog) {
      col[0].fog = false;
      col[0].revealTimer = 0.4;
      const pos = this.getLayout().getQueueCenter(colIndex, 0);
      this.spawnBurst(pos.x, pos.y, '#d6b2ff', 12, 110);
      audio.playUnlink();
    }
  }

  /**
   * 投影某 3D 晶格中心点
   * @param {SphereTile} t
   */
  projectTileCenter(t) {
    const sp = this.getLayout().sphere;
    const cosY = Math.cos(this.rotY);
    const sinY = Math.sin(this.rotY);
    const cosX = Math.cos(this.rotX);
    const sinX = Math.sin(this.rotX);
    const lift = 1 + t.scatter * 0.68;
    const p3 = rotate3D(t.nx * lift, t.ny * lift, t.nz * lift, cosY, sinY, cosX, sinX);
    const fov = 3.6;
    const scale = fov / (fov - p3.z);
    return {
      x: sp.cx + p3.x * sp.r * scale,
      y: sp.cy + p3.y * sp.r * scale,
      z: p3.z,
      scale,
    };
  }

  /**
   * @param {RailSlot} slot
   * @param {SphereTile} t
   */
  canSlotHitTile(slot, t) {
    if (!t.alive) return false;
    if (slot.special === 'prism' || slot.special === 'blackhole') return true;
    if (t.color === 'dark') return true;
    return t.color === slot.color;
  }

  /**
   * 在 3D 球面正面瞄准圈内（nz >= AIM_MIN_NZ）寻找可击打晶格
   * @param {RailSlot} slot
   * @returns {SphereTile | null}
   */
  findFrontTarget(slot) {
    /** @type {SphereTile | null} */
    let best = null;
    let bestZ = AIM_MIN_NZ;
    for (const t of this.tiles) {
      if (!this.canSlotHitTile(slot, t)) continue;
      if (this.projectiles.some((pr) => pr.targetTileId === t.id)) continue;
      const proj = this.projectTileCenter(t);
      if (proj.z >= bestZ) {
        bestZ = proj.z;
        best = t;
      }
    }
    return best;
  }

  /** @param {RailSlot} slot */
  hasAnyTileForSlot(slot) {
    if (slot.special) return this.aliveTiles > 0;
    return this.tiles.some((t) => t.alive && (t.color === slot.color || t.color === 'dark'));
  }

  /** @param {number} originX @param {number} originY */
  triggerBlackHoleRegen(originX, originY) {
    const dead = this.tiles.filter((t) => !t.alive);
    dead.sort(() => Math.random() - 0.5);
    const sp = this.getLayout().sphere;
    let n = 0;
    for (const t of dead) {
      if (n >= 3) break;
      t.alive = true;
      t.color = 'dark';
      t.scatter = 0.25;
      const p = this.projectTileCenter(t);
      this.beams.push({ x1: originX, y1: originY, x2: p.x, y2: p.y, color: '#c87aff', life: 0, maxLife: 0.45, width: 4.5 });
      n++;
    }
    if (n > 0) {
      this.recountTiles();
      audio.playBlackHoleRift();
      this.floatingTexts.push({ x: sp.cx, y: sp.cy, text: `🟣 黑洞再生 ${n} 块暗物质`, color: '#e5b8ff', life: 0, maxLife: 1.2 });
      this.callbacks.onSpecialEvent?.('blackhole', `3D 球面再生 ${n} 块暗物质（任意颜色可击碎）`);
      this.emitHud();
    }
  }

  /** 击碎一块晶格（Lv.2 巨核附带 3D 溅射震碎 1 块相邻晶格！）
   * @param {SphereTile} tile
   * @param {boolean} withSplash
   */
  destroyTile(tile, withSplash) {
    if (!tile.alive) return;
    tile.alive = false;
    this.aliveTiles = Math.max(0, this.aliveTiles - 1);
    const pos = this.projectTileCenter(tile);
    const st = CRYSTAL_COLORS[tile.color] ?? CRYSTAL_COLORS.blue;
    this.spawnBurst(pos.x, pos.y, st.fill, withSplash ? 12 : 8, withSplash ? 150 : 120);
    this.combo++;
    if (this.combo > this.maxCombo) this.maxCombo = this.combo;
    this.comboDecayTimer = 1.8;
    this.shakeMag = Math.min(5, this.shakeMag + (withSplash ? 2.2 : 1.1));
    audio.playCrystalPop(this.combo);

    if (withSplash) {
      // 3D 球面空间距离最近的 1 块相邻存活晶格被震碎
      let near = null;
      let bestDot = -2;
      for (const other of this.tiles) {
        if (!other.alive) continue;
        const dot = tile.nx * other.nx + tile.ny * other.ny + tile.nz * other.nz;
        if (dot > bestDot) {
          bestDot = dot;
          near = other;
        }
      }
      if (near && bestDot > 0.6) {
        near.alive = false;
        this.aliveTiles = Math.max(0, this.aliveTiles - 1);
        const np = this.projectTileCenter(near);
        this.beams.push({ x1: pos.x, y1: pos.y, x2: np.x, y2: np.y, color: '#ffe066', life: 0, maxLife: 0.25, width: 3.2 });
        this.spawnBurst(np.x, np.y, '#ffe066', 10, 125);
        this.combo++;
        if (this.combo > this.maxCombo) this.maxCombo = this.combo;
      }
    }
    this.emitHud();
  }

  /** 限 1 次：解锁第 4 发射轨 */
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

  /** 限 1 次：🌈 彩虹激光（直接轰碎正面最多 8 块 3D 晶格） */
  async useLaser() {
    if (this.boosterUsed.laser) {
      this.callbacks.onToast?.('本关彩虹激光已用完');
      return false;
    }
    if (this.busyAd || this.aliveTiles <= 0) return false;
    this.busyAd = true;
    const ok = await sdk.requestAd('rewarded', '彩虹激光轰炸');
    this.busyAd = false;
    if (!ok) return false;

    this.boosterUsed.laser = true;
    if (this.status === 'deadlock') {
      this.status = 'playing';
      sdk.gameplayStart();
    }

    const alive = this.tiles
      .filter((t) => t.alive)
      .map((t) => ({ t, z: this.projectTileCenter(t).z }))
      .sort((a, b) => b.z - a.z)
      .slice(0, 8);
    const rainbow = ['#ff5ea8', '#ffb84d', '#fff066', '#59ffa4', '#4fd8ff', '#a26bff'];
    alive.forEach(({ t }, i) => {
      const pos = this.projectTileCenter(t);
      this.beams.push({ x1: this.width / 2, y1: this.height - 50, x2: pos.x, y2: pos.y, color: rainbow[i % rainbow.length], life: 0, maxLife: 0.45, width: 5.5 });
      this.destroyTile(t, false);
    });
    this.shakeMag = 7;
    audio.playPrismNova();
    const sp = this.getLayout().sphere;
    this.floatingTexts.push({ x: sp.cx, y: sp.cy, text: `🌈 彩虹激光！碎 ${alive.length} 格！`, color: '#fff4a8', life: 0, maxLife: 1.2 });
    this.deadlockTimer = 0.25;
    return true;
  }

  /** 限 1 次：🔀 重排队列（将正在充能的颜色碎片提至最前排） */
  async useShuffle() {
    if (this.boosterUsed.shuffle) {
      this.callbacks.onToast?.('本关重排已用完');
      return false;
    }
    if (this.status !== 'playing' || this.busyAd) return false;
    const total = this.columns.reduce((a, c) => a + c.length, 0);
    if (total <= 1) return false;
    this.busyAd = true;
    const ok = await sdk.requestAd('rewarded', '重排碎片队列');
    this.busyAd = false;
    if (!ok) return false;

    this.boosterUsed.shuffle = true;
    const wanted = new Set(this.rails.filter((s) => !s.locked && s.kind === 'charging' && s.color).map((s) => s.color));
    /** @type {EnergyShard[]} */
    const flat = this.columns.flat().map((s) => ({ ...s, pairId: null, lockedById: null, fog: false }));
    flat.sort(() => Math.random() - 0.5);
    flat.sort((a, b) => (wanted.has(a.color) ? 0 : 1) - (wanted.has(b.color) ? 0 : 1));
    const colCount = this.columns.length;
    this.columns = Array.from({ length: colCount }, () => []);
    flat.forEach((s, i) => {
      s.dropOffset = 0.55;
      this.columns[i % colCount].push(s);
    });
    audio.playBooster();
    this.callbacks.onToast?.('队列已重排，蓄能同色已提前！');
    this.emitHud();
    return true;
  }

  /** 限 1 次：⚡ 清空 1 个轨位并顺带轰碎 4 块 3D 晶格 */
  async useEject() {
    if (this.boosterUsed.eject) {
      this.callbacks.onToast?.('本关清空轨位已用完');
      return false;
    }
    const occupied = this.rails.find((s) => !s.locked && s.kind !== 'empty');
    if (!occupied || this.busyAd) {
      this.callbacks.onToast?.('当前发射轨没有可清空的槽位');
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
    this.resetRail(occupied);
    const hits = this.tiles
      .filter((t) => t.alive)
      .map((t) => ({ t, z: this.projectTileCenter(t).z }))
      .sort((a, b) => b.z - a.z)
      .slice(0, 4);
    hits.forEach(({ t }) => this.destroyTile(t, false));
    audio.playBooster();
    this.callbacks.onToast?.(`已清空 1 个轨位并轰碎 ${hits.length} 格！`);
    this.deadlockTimer = 0.25;
    this.emitHud();
    return true;
  }

  /** @param {number} x @param {number} y @param {string} color @param {number} count @param {number} speed */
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
      const sec = Math.floor(this.elapsedSeconds);
      if (sec !== this.lastDisplayedSec) {
        this.lastDisplayedSec = sec;
        this.emitHud();
      }
    }

    // 1. 真 3D 球体惯性旋转
    const baseSpin = this.config?.autoSpinSpeed ?? 0.36;
    if (!this.dragging) {
      this.velY += (baseSpin - this.velY) * Math.min(1, dt * 2.2);
      this.velX *= Math.pow(0.03, dt);
      this.rotY += this.velY * dt;
      this.rotX = Math.max(-1.08, Math.min(1.08, this.rotX + this.velX * dt));
    }

    // 2. 混沌风暴：先向外炸散，中点只随机重排存活晶格颜色，再吸回球面
    if (this.chaosTimer > 0) {
      this.chaosTimer -= dt;
      const progress = 1 - Math.max(0, this.chaosTimer / 0.85);
      const scatterVal = progress < 0.45 ? progress / 0.45 : (1 - progress) / 0.55;
      for (const t of this.tiles) {
        t.scatter = t.alive ? Math.max(0, scatterVal) : 0;
      }
      if (progress >= 0.48 && !this.chaosShuffled) {
        this.chaosShuffled = true;
        const alive = this.tiles.filter((t) => t.alive);
        const colors = alive.map((t) => t.color).sort(() => Math.random() - 0.5);
        alive.forEach((t, i) => {
          t.color = colors[i];
        });
      }
      if (this.chaosTimer <= 0) {
        for (const t of this.tiles) t.scatter = 0;
      }
    } else {
      for (const t of this.tiles) {
        if (t.scatter > 0.005) t.scatter *= Math.pow(0.002, dt);
        else t.scatter = 0;
      }
    }

    if (this.shakeMag > 0.1) this.shakeMag *= Math.pow(0.001, dt);
    else this.shakeMag = 0;

    if (this.comboDecayTimer > 0) {
      this.comboDecayTimer -= dt;
      if (this.comboDecayTimer <= 0) this.combo = 0;
    }

    // 3. 队列平滑推进
    for (const col of this.columns) {
      for (const s of col) {
        if (s.dropOffset > 0.004) s.dropOffset *= Math.pow(0.0004, dt);
        else s.dropOffset = 0;
        if (s.shakeTime > 0) s.shakeTime = Math.max(0, s.shakeTime - dt);
        if (s.revealTimer > 0) s.revealTimer = Math.max(0, s.revealTimer - dt);
      }
    }

    // 4. 碎片飞入发射轨动画
    for (let i = this.shardFlights.length - 1; i >= 0; i--) {
      const f = this.shardFlights[i];
      f.progress += dt / f.duration;
      const p = easeInOutQuad(Math.min(1, f.progress));
      f.x = f.startX + (f.endX - f.startX) * p;
      f.y = f.startY + (f.endY - f.startY) * p - Math.sin(p * Math.PI) * 26;
      if (f.progress >= 1) {
        this.shardFlights.splice(i, 1);
        f.onArrive();
      }
    }

    // 5. 发射轨中的星能晶核自动瞄准正面晶格连射
    const layout = this.getLayout();
    if (this.status === 'playing' && this.chaosTimer <= 0) {
      for (let i = 0; i < this.rails.length; i++) {
        const slot = this.rails[i];
        if (slot.recoil > 0) slot.recoil = Math.max(0, slot.recoil - dt * 8);
        if (slot.pulse > 0) slot.pulse = Math.max(0, slot.pulse - dt * 3.2);
        if (slot.locked || slot.kind !== 'core') continue;

        if (slot.ammo <= 0) {
          if (slot.special === 'blackhole') {
            this.triggerBlackHoleRegen(layout.railRects[i].cx, layout.railRects[i].cy);
          }
          this.resetRail(slot);
          this.deadlockTimer = 0.25;
          continue;
        }

        // 若该颜色在整颗 3D 球上已彻底清空（且无暗物质），自动撤离防软锁
        if (!this.hasAnyTileForSlot(slot)) {
          this.spawnBurst(layout.railRects[i].cx, layout.railRects[i].cy, '#ffffff', 10, 90);
          this.resetRail(slot);
          this.deadlockTimer = 0.2;
          continue;
        }

        if (slot.fireCd > 0) {
          slot.fireCd -= dt;
          continue;
        }

        const target = this.findFrontTarget(slot);
        if (!target) continue;

        const src = layout.railRects[i];
        const st = CRYSTAL_COLORS[slot.color ?? 'blue'] ?? CRYSTAL_COLORS.blue;
        slot.ammo--;
        slot.fireCd = slot.level === 2 ? FIRE_INTERVAL * 0.85 : FIRE_INTERVAL;
        slot.recoil = 1;

        this.projectiles.push({
          x: src.cx,
          y: src.cy - 20,
          startX: src.cx,
          startY: src.cy - 20,
          targetTileId: target.id,
          color: slot.special === 'prism' ? `hsl(${(this.time * 360) % 360},100%,70%)` : slot.level === 2 ? '#ffe066' : st.fill,
          level: slot.level,
          special: slot.special,
          progress: 0,
          duration: 0.14,
        });
        audio.playLaserShot(this.combo);
      }
    }

    // 6. 能量弹飞行与命中 3D 晶格
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const pr = this.projectiles[i];
      pr.progress += dt / pr.duration;
      const tile = this.tiles.find((t) => t.id === pr.targetTileId);
      if (!tile) {
        this.projectiles.splice(i, 1);
        continue;
      }
      const tp = this.projectTileCenter(tile);
      const p = Math.min(1, pr.progress);
      pr.x = pr.startX + (tp.x - pr.startX) * p;
      pr.y = pr.startY + (tp.y - pr.startY) * p;
      if (pr.progress >= 1) {
        this.projectiles.splice(i, 1);
        this.destroyTile(tile, pr.level === 2);
      }
    }

    // 7. 胜利判定：所有 3D 晶格破壳完毕，真实天体显现！
    if (this.status === 'playing' && this.aliveTiles === 0 && this.projectiles.length === 0) {
      this.status = 'won';
      this.fireworkTimer = 0.05;
      const sp = layout.sphere;
      this.spawnBurst(sp.cx, sp.cy, '#ffe066', 40, 230);
      this.spawnBurst(sp.cx, sp.cy, '#58e2ff', 30, 190);
      audio.playWin();
      sdk.happytime();
      sdk.gameplayStop();
      const hud = this.getHud();
      this.callbacks.onHudChange?.(hud);
      this.callbacks.onWin?.(hud);
    }

    // 8. 精准卡死判定：所有解锁轨全满 + 无飞行中碎片/子弹 + 没有任一槽可叠放 Row 0 碎片 + 没有任一 core 可击中任何存活晶格
    if (
      this.status === 'playing' &&
      this.aliveTiles > 0 &&
      this.shardFlights.length === 0 &&
      this.projectiles.length === 0 &&
      this.chaosTimer <= 0
    ) {
      const unlocked = this.rails.filter((s) => !s.locked);
      const allFull = unlocked.every((s) => s.kind !== 'empty');
      if (allFull) {
        const canCoreFire = unlocked.some((s) => s.kind === 'core' && this.hasAnyTileForSlot(s));
        const canStack = this.columns.some((col) => {
          const sh = col[0];
          if (!sh || !this.isShardUnlocked(sh)) return false;
          return unlocked.some((s) => s.kind === 'charging' && s.color === sh.color && s.count < 3);
        });
        if (!canCoreFire && !canStack) {
          if (this.deadlockTimer > 0) {
            this.deadlockTimer -= dt;
          } else {
            this.status = 'deadlock';
            audio.playFail();
            sdk.gameplayStop();
            const hud = this.getHud();
            this.callbacks.onHudChange?.(hud);
            this.callbacks.onDeadlock?.(hud);
          }
        }
      }
    }

    // 9. 特效衰减
    for (let i = this.beams.length - 1; i >= 0; i--) {
      this.beams[i].life += dt;
      if (this.beams[i].life >= this.beams[i].maxLife) this.beams.splice(i, 1);
    }
    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const sw = this.shockwaves[i];
      sw.life += dt;
      if (sw.life >= sw.maxLife) {
        this.shockwaves.splice(i, 1);
        continue;
      }
      sw.r = sw.maxR * easeOutCubic(sw.life / sw.maxLife);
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
      ft.y -= 32 * dt;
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
    this.render3DSphere(ctx, layout);
    this.renderRails(ctx, layout);
    this.renderQueue(ctx, layout);
    this.renderEffects(ctx);
    this.renderProjectiles(ctx);
    this.renderShardFlights(ctx);
    this.renderFloatingTexts(ctx);

    ctx.restore();
  }

  /** @param {CanvasRenderingContext2D} ctx */
  renderStarfield(ctx) {
    ctx.clearRect(0, 0, this.width, this.height);
    for (const st of this.stars) {
      const alpha = st.a * (0.5 + 0.5 * Math.sin(this.time * st.sp + st.x * 16));
      ctx.fillStyle = `rgba(222, 238, 255, ${alpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(st.x * this.width, st.y * this.height, st.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  /**
   * 绘制真 3D 立体可 360° 拖动旋转的晶格星球（内嵌真实 3D 天体内核图逐块破壳显露）
   * @param {CanvasRenderingContext2D} ctx
   * @param {ReturnType<PlanetJamGame['getLayout']>} layout
   */
  render3DSphere(ctx, layout) {
    const sp = layout.sphere;
    const pid = this.config?.targetPlanetId ?? 'earth';
    const def = PLANET_MAP[pid];
    const cosY = Math.cos(this.rotY);
    const sinY = Math.sin(this.rotY);
    const cosX = Math.cos(this.rotX);
    const sinX = Math.sin(this.rotX);
    const fov = 3.6;

    // 1. 深空外光晕
    const halo = ctx.createRadialGradient(sp.cx, sp.cy, sp.r * 0.45, sp.cx, sp.cy, sp.r * 1.38);
    halo.addColorStop(0, def.glow);
    halo.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(sp.cx, sp.cy, sp.r * 1.38, 0, Math.PI * 2);
    ctx.fill();

    // 2. 后半圈 3D 倾斜星环（土星/天王星/黑洞/光体星球）
    if (def.ringColor) {
      ctx.save();
      ctx.translate(sp.cx, sp.cy);
      ctx.rotate((def.tilt ?? -0.26) + Math.sin(this.rotX) * 0.08);
      ctx.strokeStyle = def.ringColor;
      ctx.globalAlpha = 0.45;
      ctx.lineWidth = Math.max(4, sp.r * 0.14);
      ctx.beginPath();
      ctx.ellipse(0, 0, sp.r * 1.52, sp.r * 0.34, 0, Math.PI, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 3. 球体内核：真实 3D 天体图片（随晶格清除比例从柔和微光逐渐清晰显现，破壳感爆棚！）
    const img = this.getPlanetImg(pid);
    const progress = this.totalTiles > 0 ? 1 - this.aliveTiles / this.totalTiles : 1;
    ctx.save();
    ctx.beginPath();
    ctx.arc(sp.cx, sp.cy, sp.r * 0.94, 0, Math.PI * 2);
    ctx.clip();
    if (img.complete && img.naturalWidth > 0) {
      // 放大 1.36 倍裁去原图深空边缘，让真实球体饱满贴合内核
      const drawSz = sp.r * 2.55;
      ctx.drawImage(img, sp.cx - drawSz / 2, sp.cy - drawSz / 2, drawSz, drawSz);
    } else {
      const g = ctx.createRadialGradient(sp.cx - sp.r * 0.3, sp.cy - sp.r * 0.3, 6, sp.cx, sp.cy, sp.r);
      g.addColorStop(0, def.base);
      g.addColorStop(0.55, def.mid);
      g.addColorStop(1, def.dark);
      ctx.fillStyle = g;
      ctx.fillRect(sp.cx - sp.r, sp.cy - sp.r, sp.r * 2, sp.r * 2);
    }
    // 封印暗膜（随晶格击碎逐渐变透明）
    if (progress < 0.99) {
      ctx.fillStyle = `rgba(6, 12, 34, ${(0.38 * (1 - progress)).toFixed(3)})`;
      ctx.fillRect(sp.cx - sp.r, sp.cy - sp.r, sp.r * 2, sp.r * 2);
    }
    // 立体昼夜阴影增强球体感
    const sh = ctx.createRadialGradient(sp.cx - sp.r * 0.38, sp.cy - sp.r * 0.36, sp.r * 0.12, sp.cx + sp.r * 0.16, sp.cy + sp.r * 0.16, sp.r * 1.15);
    sh.addColorStop(0, 'rgba(255,255,255,0.16)');
    sh.addColorStop(0.5, 'rgba(0,0,0,0)');
    sh.addColorStop(1, 'rgba(2,4,16,0.56)');
    ctx.fillStyle = sh;
    ctx.fillRect(sp.cx - sp.r, sp.cy - sp.r, sp.r * 2, sp.r * 2);
    ctx.restore();

    // 4. 按 Z 深度排序绘制 3D 球面经纬晶格甲片（背面剔除）
    /** @type {Array<{ tile: SphereTile; z: number; corners: Array<{x:number;y:number}>; light: number }>} */
    const drawList = [];
    for (const t of this.tiles) {
      if (!t.alive) continue;
      const lift = 1.02 + t.scatter * 0.68;
      const center3 = rotate3D(t.nx * lift, t.ny * lift, t.nz * lift, cosY, sinY, cosX, sinX);
      if (center3.z < -0.06 && t.scatter < 0.05) continue; // 背面剔除

      const padLat = (t.lat1 - t.lat0) * 0.065;
      const padLon = (t.lon1 - t.lon0) * 0.065;
      const rawCorners = [
        sphericalToCartesian(t.lat0 + padLat, t.lon0 + padLon),
        sphericalToCartesian(t.lat0 + padLat, t.lon1 - padLon),
        sphericalToCartesian(t.lat1 - padLat, t.lon1 - padLon),
        sphericalToCartesian(t.lat1 - padLat, t.lon0 + padLon),
      ];
      const corners = rawCorners.map((c) => {
        const p3 = rotate3D(c.x * lift, c.y * lift, c.z * lift, cosY, sinY, cosX, sinX);
        const s = fov / (fov - p3.z);
        return { x: sp.cx + p3.x * sp.r * s, y: sp.cy + p3.y * sp.r * s };
      });
      // 左上光照强度
      const light = Math.max(0.28, Math.min(1, center3.z * 0.65 - center3.x * 0.25 - center3.y * 0.35 + 0.38));
      drawList.push({ tile: t, z: center3.z, corners, light });
    }
    drawList.sort((a, b) => a.z - b.z);

    for (const item of drawList) {
      const { tile, corners, z, light } = item;
      const st = CRYSTAL_COLORS[tile.color] ?? CRYSTAL_COLORS.blue;
      const inAim = z >= AIM_MIN_NZ;

      ctx.save();
      ctx.beginPath();
      ctx.moveTo(corners[0].x, corners[0].y);
      ctx.lineTo(corners[1].x, corners[1].y);
      ctx.lineTo(corners[2].x, corners[2].y);
      ctx.lineTo(corners[3].x, corners[3].y);
      ctx.closePath();

      ctx.fillStyle = st.fill;
      ctx.globalAlpha = Math.max(0.35, Math.min(0.92, 0.35 + light * 0.56));
      ctx.fill();

      // 立体受光高亮罩
      ctx.fillStyle = light > 0.68 ? 'rgba(255,255,255,0.22)' : 'rgba(6,10,28,0.28)';
      ctx.globalAlpha = Math.abs(light - 0.65) * 0.9;
      ctx.fill();

      ctx.globalAlpha = inAim ? 0.95 : 0.45;
      ctx.strokeStyle = inAim ? '#ffffff' : st.stroke;
      ctx.lineWidth = inAim ? 1.8 : 1.0;
      ctx.stroke();
      ctx.restore();
    }

    // 5. 前半圈 3D 倾斜星环
    if (def.ringColor) {
      ctx.save();
      ctx.translate(sp.cx, sp.cy);
      ctx.rotate((def.tilt ?? -0.26) + Math.sin(this.rotX) * 0.08);
      ctx.strokeStyle = def.ringColor;
      ctx.globalAlpha = 0.78;
      ctx.lineWidth = Math.max(4, sp.r * 0.14);
      ctx.beginPath();
      ctx.ellipse(0, 0, sp.r * 1.52, sp.r * 0.34, 0, 0, Math.PI);
      ctx.stroke();
      ctx.restore();
    }

    // 6. 正面中央精致科技瞄准圈（提示只有转进正面锁圈内的 3D 晶格可被击碎）
    const lockR = sp.r * 0.62;
    ctx.save();
    ctx.strokeStyle = 'rgba(130, 236, 255, 0.52)';
    ctx.lineWidth = 1.6;
    ctx.setLineDash([8, 8]);
    ctx.beginPath();
    ctx.arc(sp.cx, sp.cy, lockR, this.time * 0.35, this.time * 0.35 + Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    // 顶部与连击提示
    ctx.fillStyle = 'rgba(200, 226, 255, 0.78)';
    ctx.font = '600 10px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`⇄ 360°拖动旋转 · 目标：${def.name}（破壳 ${Math.round(progress * 100)}%）`, sp.cx, sp.zoneTop + 12);
    if (this.combo >= 3) {
      ctx.fillStyle = '#ffe066';
      ctx.font = '900 22px system-ui, -apple-system, sans-serif';
      ctx.shadowColor = 'rgba(0,0,0,0.85)';
      ctx.shadowBlur = 10;
      ctx.fillText(`连击 ×${this.combo}`, sp.cx, sp.cy + sp.r + 16);
    }
    ctx.restore();
  }

  /**
   * 绘制中部 3+1 合成发射轨（方案 C）
   * @param {CanvasRenderingContext2D} ctx
   * @param {ReturnType<PlanetJamGame['getLayout']>} layout
   */
  renderRails(ctx, layout) {
    const rp = layout.railPanel;
    ctx.save();
    roundRectPath(ctx, rp.x, rp.y, rp.w, rp.h, 16);
    ctx.fillStyle = 'rgba(14, 20, 48, 0.8)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(130, 190, 255, 0.28)';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    ctx.fillStyle = 'rgba(190, 218, 255, 0.68)';
    ctx.font = '600 9px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('合成发射轨 · 3碎成核 / 双核过载 Lv.2', rp.x + 12, rp.y + 11);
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
        drawLockIcon(ctx, r.cx, r.cy - 4, 20, '#ffd573');
        ctx.fillStyle = 'rgba(255, 225, 145, 0.9)';
        ctx.font = '700 9px system-ui, -apple-system, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('广告×1', r.cx, r.y + r.h - 5);
      } else if (slot.kind === 'empty') {
        ctx.fillStyle = 'rgba(10, 16, 38, 0.58)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.14)';
        ctx.lineWidth = 1.2;
        ctx.stroke();
      } else if (slot.kind === 'charging' && slot.color) {
        const st = CRYSTAL_COLORS[slot.color] ?? CRYSTAL_COLORS.blue;
        ctx.fillStyle = 'rgba(26, 38, 78, 0.72)';
        ctx.fill();
        ctx.strokeStyle = st.fill;
        ctx.lineWidth = 1.6;
        ctx.stroke();
        // 绘制 3 格蓄能进度点与小碎片图标
        drawCrystalGemPath(ctx, r.cx, r.cy - 7, 30, st.fill, st.hi, st.dark, st.stroke);
        ctx.fillStyle = '#ffffff';
        ctx.font = '800 11px system-ui, -apple-system, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`${slot.count}/3`, r.cx, r.y + r.h - 7);
      } else if (slot.kind === 'core' && slot.color) {
        const st = CRYSTAL_COLORS[slot.color] ?? CRYSTAL_COLORS.blue;
        const isLv2 = slot.level === 2;
        ctx.fillStyle = isLv2 ? 'rgba(92, 68, 18, 0.78)' : 'rgba(34, 52, 104, 0.8)';
        ctx.fill();
        ctx.strokeStyle = isLv2 ? '#ffe066' : st.stroke;
        ctx.lineWidth = isLv2 ? 2.4 : 1.8;
        ctx.shadowColor = isLv2 ? '#ffe066' : st.glow;
        ctx.shadowBlur = isLv2 ? 14 : 8;
        ctx.stroke();
        ctx.shadowBlur = 0;

        // 完整发光星能晶核球体 + 剩余弹药
        const orbY = r.cy - 5 + slot.recoil * 4;
        const orbR = isLv2 ? 18 : 15;
        const g = ctx.createRadialGradient(r.cx - 4, orbY - 4, 2, r.cx, orbY, orbR);
        if (slot.special === 'prism') {
          const hue = (this.time * 140) % 360;
          g.addColorStop(0, '#ffffff');
          g.addColorStop(0.5, `hsl(${hue},100%,68%)`);
          g.addColorStop(1, `hsl(${(hue + 140) % 360},100%,52%)`);
        } else {
          g.addColorStop(0, st.hi);
          g.addColorStop(0.55, st.fill);
          g.addColorStop(1, st.dark);
        }
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(r.cx, orbY, orbR, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.font = '900 13px system-ui, -apple-system, sans-serif';
        ctx.textAlign = 'center';
        ctx.shadowColor = 'rgba(0,0,0,0.9)';
        ctx.shadowBlur = 4;
        ctx.fillText(slot.special === 'prism' ? '🌈' : slot.special === 'blackhole' ? '🟣' : String(slot.ammo), r.cx, orbY + 5);
        ctx.shadowBlur = 0;

        const front = this.findFrontTarget(slot);
        ctx.fillStyle = isLv2 ? '#ffe066' : front ? '#8affd4' : 'rgba(220,232,255,0.68)';
        ctx.font = '700 9px system-ui, -apple-system, sans-serif';
        ctx.fillText(isLv2 ? `Lv.2·${slot.ammo}` : front ? '开火中' : '⇄转球', r.cx, r.y + r.h - 5);
      }
      ctx.restore();
    }
  }

  /**
   * 绘制下方 5 串无数字彩色碎片解谜队列 + 干净引力限制线
   * @param {CanvasRenderingContext2D} ctx
   * @param {ReturnType<PlanetJamGame['getLayout']>} layout
   */
  renderQueue(ctx, layout) {
    const q = layout.queue;

    for (let c = 0; c < this.columns.length; c++) {
      const colX = q.startX + c * (q.colW + q.colGap);
      roundRectPath(ctx, colX, q.y, q.colW, q.h, 14);
      ctx.fillStyle = 'rgba(18, 28, 66, 0.3)';
      ctx.fill();
    }

    ctx.save();
    ctx.beginPath();
    ctx.rect(q.x - 10, q.y - 4, q.w + 20, q.h + 8);
    ctx.clip();

    /** @type {Map<number, { x: number; y: number; r: number }>} */
    const posMap = new Map();
    /** @type {Map<number, Array<{ x: number; y: number; r: number }>>} */
    const pairMap = new Map();

    for (let c = 0; c < this.columns.length; c++) {
      const col = this.columns[c];
      const maxR = Math.min(VISIBLE_ROWS + 1, col.length);
      for (let r = maxR - 1; r >= 0; r--) {
        const sh = col[r];
        const base = layout.getQueueCenter(c, r + sh.dropOffset);
        const shakeX = sh.shakeTime > 0 ? Math.sin(sh.shakeTime * 55) * 5 : 0;
        const x = base.x + shakeX;
        const y = base.y;
        posMap.set(sh.id, { x, y, r });
        if (sh.pairId !== null) {
          const list = pairMap.get(sh.pairId) ?? [];
          list.push({ x, y, r });
          pairMap.set(sh.pairId, list);
        }

        const isFront = r === 0 && this.isShardUnlocked(sh);
        const cardW = q.colW * 0.9;
        const cardH = q.cellH * (isFront ? 1 : 0.92);

        ctx.save();
        roundRectPath(ctx, x - cardW / 2, y - cardH / 2, cardW, cardH, 12);
        if (sh.fog) {
          ctx.fillStyle = 'rgba(66, 48, 108, 0.85)';
          ctx.fill();
          ctx.strokeStyle = 'rgba(204, 178, 255, 0.5)';
          ctx.lineWidth = 1.4;
          ctx.stroke();
          ctx.fillStyle = '#efe2ff';
          ctx.font = '900 18px system-ui, -apple-system, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('?', x, y + 6);
        } else {
          const st = CRYSTAL_COLORS[sh.color] ?? CRYSTAL_COLORS.blue;
          ctx.fillStyle = isFront ? 'rgba(30, 44, 88, 0.78)' : 'rgba(18, 26, 56, 0.58)';
          ctx.fill();
          ctx.strokeStyle = isFront ? st.stroke : 'rgba(255,255,255,0.16)';
          ctx.lineWidth = isFront ? 1.8 : 1.0;
          ctx.stroke();

          if (!isFront) ctx.globalAlpha = 0.68;
          if (sh.special === 'prism') {
            const hue = (this.time * 130) % 360;
            drawCrystalGemPath(ctx, x, y, Math.min(cardW, cardH) * 0.86, `hsl(${hue},100%,65%)`, '#ffffff', `hsl(${(hue + 140) % 360},100%,52%)`, '#ffffff');
            ctx.font = '700 11px system-ui, -apple-system, sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText('🌈', x, y + 4);
          } else if (sh.special === 'blackhole') {
            drawCrystalGemPath(ctx, x, y, Math.min(cardW, cardH) * 0.86, st.fill, st.hi, st.dark, st.stroke);
            ctx.font = '700 11px system-ui, -apple-system, sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText('🟣', x, y + 4);
          } else if (sh.special === 'chaos') {
            drawCrystalGemPath(ctx, x, y, Math.min(cardW, cardH) * 0.86, st.fill, st.hi, st.dark, '#e6d4ff');
            ctx.font = '700 12px system-ui, -apple-system, sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText('🌀', x, y + 4);
          } else {
            drawCrystalGemPath(ctx, x, y, Math.min(cardW, cardH) * 0.86, st.fill, st.hi, st.dark, st.stroke);
          }

          if (sh.lockedById && !this.isShardUnlocked(sh)) {
            drawLockIcon(ctx, x + cardW * 0.32, y - cardH * 0.3, 13, '#ffe066');
          }
          // 行差过大的双星绑定改为紧凑小徽标，彻底杜绝满屏乱拉长斜线
          if (sh.pairId !== null) {
            ctx.globalAlpha = 1;
            ctx.fillStyle = '#ff80d0';
            ctx.font = '700 10px system-ui, -apple-system, sans-serif';
            ctx.textAlign = 'left';
            ctx.fillText('🔗', x - cardW * 0.42, y - cardH * 0.2);
          }
        }
        ctx.restore();
      }
    }

    // 横向双星连接线（仅当两颗行差 <= 1 时画发光连杆，清爽有序）
    for (const pts of pairMap.values()) {
      if (pts.length < 2 || Math.abs(pts[0].r - pts[1].r) > 1) continue;
      ctx.save();
      ctx.strokeStyle = '#ff72cb';
      ctx.lineWidth = 3.6;
      ctx.shadowColor = '#ff5ea8';
      ctx.shadowBlur = 8;
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      ctx.lineTo(pts[1].x, pts[1].y);
      ctx.stroke();
      ctx.restore();
    }

    // 短斜向依赖锁链
    for (const col of this.columns) {
      for (let r = 0; r < Math.min(VISIBLE_ROWS, col.length); r++) {
        const sh = col[r];
        if (!sh.lockedById) continue;
        const a = posMap.get(sh.id);
        const b = posMap.get(sh.lockedById);
        if (!a || !b) continue;
        ctx.save();
        ctx.strokeStyle = '#ffe066';
        ctx.lineWidth = 2.6;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
        ctx.restore();
      }
    }

    const fadeH = 26;
    const botFade = ctx.createLinearGradient(0, q.y + q.h - fadeH, 0, q.y + q.h);
    botFade.addColorStop(0, 'rgba(6, 10, 28, 0)');
    botFade.addColorStop(1, 'rgba(6, 10, 28, 0.85)');
    ctx.fillStyle = botFade;
    ctx.fillRect(q.x - 10, q.y + q.h - fadeH, q.w + 20, fadeH + 2);

    ctx.restore();
  }

  /** @param {CanvasRenderingContext2D} ctx */
  renderEffects(ctx) {
    for (const sw of this.shockwaves) {
      const a = Math.max(0, 1 - sw.life / sw.maxLife);
      ctx.save();
      ctx.globalAlpha = a * 0.88;
      ctx.strokeStyle = sw.color;
      ctx.lineWidth = Math.max(1.5, 5.5 * a);
      ctx.beginPath();
      ctx.arc(sw.x, sw.y, sw.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    for (const b of this.beams) {
      const a = Math.max(0, 1 - b.life / b.maxLife);
      ctx.save();
      ctx.globalAlpha = a;
      ctx.strokeStyle = b.color;
      ctx.lineWidth = b.width * (0.4 + a * 0.8);
      ctx.lineCap = 'round';
      ctx.shadowColor = b.color;
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.moveTo(b.x1, b.y1);
      ctx.lineTo(b.x2, b.y2);
      ctx.stroke();
      ctx.restore();
    }
    for (const pt of this.particles) {
      const a = Math.max(0, 1 - pt.life / pt.maxLife);
      ctx.save();
      ctx.globalAlpha = a;
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.size * (0.4 + a * 0.6), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  /** @param {CanvasRenderingContext2D} ctx */
  renderProjectiles(ctx) {
    for (const pr of this.projectiles) {
      ctx.save();
      ctx.fillStyle = pr.color;
      ctx.shadowColor = pr.color;
      ctx.shadowBlur = pr.level === 2 ? 16 : 10;
      ctx.beginPath();
      ctx.arc(pr.x, pr.y, pr.level === 2 ? 7.5 : 5.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(pr.x, pr.y, pr.level === 2 ? 3 : 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  /** @param {CanvasRenderingContext2D} ctx */
  renderShardFlights(ctx) {
    for (const f of this.shardFlights) {
      drawCrystalGemPath(ctx, f.x, f.y, 26, f.color, '#ffffff', '#12183a', '#ffffff');
    }
  }

  /** @param {CanvasRenderingContext2D} ctx */
  renderFloatingTexts(ctx) {
    for (const ft of this.floatingTexts) {
      const a = Math.max(0, 1 - ft.life / ft.maxLife);
      ctx.save();
      ctx.globalAlpha = a;
      ctx.font = '800 14px system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.shadowColor = 'rgba(0,0,0,0.82)';
      ctx.shadowBlur = 8;
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
      ctx.restore();
    }
  }
}
