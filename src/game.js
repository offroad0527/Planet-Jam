// @ts-check
/**
 * 星控消消乐（Planet Jam）v3.1.0 核心引擎 — 3D 立体抓万物 + 手机晃动体感版
 * 借鉴《抓大鹅》/ Match Factory 核心乐趣 + 原创「旋转 3D 实景星球 + 合成物品化主动技能反砸星球」：
 * - 上方超大旋转 3D 实景星球（地球/火星/土星…），表面分层叠放精致立体生态物品
 * - 下方经典 7 格抓取合成槽（同类自动归拢，3 个相同合体消除）
 * - 合成 ⛰️大山 / ⏳沙漏 / 🚀火箭 → 存入底部 3 格技能背包，想用再点！
 *   - ⛰️ 大山：从天而降砸回星球，震碎全部星云迷雾 + 震散堆叠物品
 *   - ⏳ 沙漏：倒计时 +30 秒
 *   - 🚀 火箭：自动清掉 1 组 3 个相同物品（优先帮槽内凑齐）
 * - 广告功能每关每项严格限用 1 次（摇散 / 撤回 / 槽满退回3件 / 超时加时30s）
 */

import * as audio from './audio.js?v=3.1.0';
import * as sdk from './sdk.js?v=3.1.0';
import { ITEMS, ITEM_MAP, PLANET_MAP } from './planets.js?v=3.1.0';
import { generateLevel } from './levelGen.js?v=3.1.0';
import { getItemSprite } from './itemSprites.js?v=3.1.0';

/**
 * @typedef {import('./planets.js').PlanetId} PlanetId
 * @typedef {import('./planets.js').ItemId} ItemId
 * @typedef {import('./levelGen.js').LevelConfig} LevelConfig
 * @typedef {import('./levelGen.js').PlanetItem} PlanetItem
 * @typedef {import('./levelGen.js').FogCloud} FogCloud
 * @typedef {'mountain' | 'hourglass' | 'rocket'} SkillKind
 * @typedef {{
 *   uid: number;
 *   itemId: ItemId;
 *   startX: number; startY: number;
 *   endX: number; endY: number;
 *   progress: number;
 *   duration: number;
 *   onArrive: () => void;
 * }} Flight
 * @typedef {{
 *   x: number; y: number;
 *   vx: number; vy: number;
 *   size: number; color: string;
 *   life: number; maxLife: number;
 * }} Particle
 * @typedef {{
 *   x: number; y: number; r: number; maxR: number;
 *   color: string; life: number; maxLife: number;
 * }} Shockwave
 * @typedef {{
 *   x: number; y: number; text: string; color: string;
 *   life: number; maxLife: number;
 * }} FloatingText
 * @typedef {{
 *   timer: number;
 *   maxTimer: number;
 *   targetX: number;
 *   targetY: number;
 * }} SmashAnim
 * @typedef {{
 *   shake: boolean;
 *   undo: boolean;
 *   reviveTray: boolean;
 *   reviveTime: boolean;
 * }} BoosterUsed
 * @typedef {{
 *   level: number;
 *   targetPlanetId: PlanetId;
 *   isBoss: boolean;
 *   aliveItems: number;
 *   totalItems: number;
 *   timeLeft: number;
 *   elapsedSeconds: number;
 *   combo: number;
 *   maxCombo: number;
 *   skillCounts: Record<SkillKind, number>;
 *   canUndo: boolean;
 *   status: 'playing' | 'won' | 'fail_full' | 'fail_time';
 *   boosterUsed: BoosterUsed;
 * }} HudSnapshot
 * @typedef {{
 *   onHudChange?: (hud: HudSnapshot) => void;
 *   onWin?: (hud: HudSnapshot) => void;
 *   onFail?: (hud: HudSnapshot) => void;
 *   onBanner?: (text: string) => void;
 *   onToast?: (text: string) => void;
 * }} GameCallbacks
 */

const TRAY_CAPACITY = 7;

/** @param {number} t */
function easeOutCubic(t) {
  return 1 - Math.pow(1 - t, 3);
}

/** @param {number} t */
function easeInOutQuad(t) {
  return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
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

    this.level = 1;
    /** @type {LevelConfig | null} */
    this.config = null;

    /** @type {PlanetItem[]} */
    this.items = [];
    /** @type {FogCloud[]} */
    this.fogs = [];
    /** @type {Array<{ uid: number; itemId: ItemId }>} */
    this.tray = [];
    /** @type {Record<SkillKind, number>} */
    this.skillCounts = { mountain: 0, hourglass: 0, rocket: 0 };

    /** @type {Flight[]} */
    this.flights = [];
    /** @type {Particle[]} */
    this.particles = [];
    /** @type {Shockwave[]} */
    this.shockwaves = [];
    /** @type {FloatingText[]} */
    this.floatingTexts = [];
    /** @type {SmashAnim | null} */
    this.smashAnim = null;

    /** @type {Map<string, HTMLImageElement>} */
    this.imgCache = new Map();
    /** @type {Map<ItemId, HTMLImageElement>} */
    this.itemImgCache = new Map();
    for (const it of ITEMS) this.getItemImg(it.id);

    // 旋转与轻拨交互
    this.angle = 0;
    this.spinVel = 0.14;
    this.pointerDown = false;
    this.pointerId = -1;
    this.downX = 0;
    this.downY = 0;
    this.lastAngle = 0;
    this.isDragging = false;

    /** @type {'playing' | 'won' | 'fail_full' | 'fail_time'} */
    this.status = 'playing';
    this.active = false;
    this.paused = false;
    this.busyAd = false;
    this.time = 0;
    this.timeLeft = 120;
    this.elapsedSeconds = 0;
    this.lastHudSec = -1;
    this.fogRespawnTimer = 0;
    this.combo = 0;
    this.maxCombo = 0;
    this.comboDecay = 0;
    this.shakeMag = 0;
    this.shakeFxTimer = 0;
    this.rattleCooldown = 0;
    this.fireworkTimer = 0;
    this.matchCheckTimer = 0;

    /** @type {BoosterUsed} */
    this.boosterUsed = { shake: false, undo: false, reviveTray: false, reviveTime: false };

    /** @type {Array<{ x: number; y: number; r: number; a: number; sp: number }>} */
    this.stars = Array.from({ length: 78 }, () => ({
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
    let img = this.imgCache.get(pid);
    if (!img) {
      img = new Image();
      img.src = PLANET_MAP[pid]?.image ?? './assets/planets/earth.jpg?v=3.1.0';
      this.imgCache.set(pid, img);
    }
    return img;
  }

  /** @param {ItemId} itemId */
  getItemImg(itemId) {
    let img = this.itemImgCache.get(itemId);
    if (!img) {
      img = new Image();
      img.src = ITEM_MAP[itemId]?.image ?? `./assets/items/${itemId}.png?v=3.1.0`;
      this.itemImgCache.set(itemId, img);
    }
    return img;
  }

  /** @param {boolean} flag */
  setActive(flag) {
    this.active = flag;
    if (flag) this.resize();
    else sdk.gameplayStop();
  }

  /** @param {boolean} flag */
  setPaused(flag) {
    this.paused = flag;
    if (flag) {
      this.pointerDown = false;
      this.isDragging = false;
      sdk.gameplayStop();
    } else if (this.status === 'playing' && this.active) {
      sdk.gameplayStart();
    }
  }

  getLayout() {
    const w = this.width;
    const h = this.height;
    const padX = Math.max(8, Math.min(18, w * 0.025));

    // 下方经典 7 格抓取合成槽（占高 ~16%）
    const trayH = Math.max(72, Math.min(86, h * 0.145));
    const trayY = h - trayH - 6;
    const gap = Math.max(4, Math.min(8, w * 0.015));
    const slotW = Math.min(62, (w - padX * 2 - 16 - gap * (TRAY_CAPACITY - 1)) / TRAY_CAPACITY);
    const slotH = Math.min(60, trayH - 22);
    const totalSlotW = slotW * TRAY_CAPACITY + gap * (TRAY_CAPACITY - 1);
    const slotStartX = (w - totalSlotW) / 2;
    const slotY = trayY + (trayH - slotH) / 2 + 5;

    const trayRects = Array.from({ length: TRAY_CAPACITY }, (_, i) => ({
      x: slotStartX + i * (slotW + gap),
      y: slotY,
      w: slotW,
      h: slotH,
      cx: slotStartX + i * (slotW + gap) + slotW / 2,
      cy: slotY + slotH / 2,
    }));

    // 上方超大旋转 3D 实景星球（占高 ~83%）
    const planetAreaH = trayY - 8;
    const planetCx = w / 2;
    const planetCy = 4 + planetAreaH * 0.51;
    const planetR = Math.max(106, Math.min((w - padX * 2) * 0.47, planetAreaH * 0.46));

    // 物品圆润立体徽章半径
    const itemR = Math.max(18, Math.min(26, planetR * 0.145));

    return {
      planet: { cx: planetCx, cy: planetCy, r: planetR },
      itemR,
      trayPanel: { x: slotStartX - 8, y: trayY, w: totalSlotW + 16, h: trayH },
      trayRects,
    };
  }

  /** 将物品本地坐标转换到屏幕世界坐标 */
  getItemWorldPos(/** @type {PlanetItem} */ it) {
    const p = this.getLayout().planet;
    const cos = Math.cos(this.angle);
    const sin = Math.sin(this.angle);
    const rx = it.lx * cos - it.ly * sin;
    const ry = it.lx * sin + it.ly * cos;
    return {
      x: p.cx + rx * p.r,
      y: p.cy + ry * p.r,
    };
  }

  /** 将迷雾本地坐标转换到屏幕世界坐标 */
  getFogWorldPos(/** @type {FogCloud} */ fog) {
    const p = this.getLayout().planet;
    const driftX = Math.cos(this.time * 0.45 + fog.driftPhase) * 0.05;
    const driftY = Math.sin(this.time * 0.38 + fog.driftPhase) * 0.05;
    const fx = fog.lx + driftX;
    const fy = fog.ly + driftY;
    const cos = Math.cos(this.angle * 0.4); // 迷雾缓漂速度与星球略错开，更有氛围感
    const sin = Math.sin(this.angle * 0.4);
    return {
      x: p.cx + (fx * cos - fy * sin) * p.r,
      y: p.cy + (fx * sin + fy * cos) * p.r,
      r: fog.radiusNorm * p.r,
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
    const h = Math.max(420, Math.floor(rect.height));
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    this.width = w;
    this.height = h;
    this.dpr = dpr;
    this.canvas.width = Math.floor(w * dpr);
    this.canvas.height = Math.floor(h * dpr);
    this.canvas.style.width = `${w}px`;
    this.canvas.style.height = `${h}px`;
  }

  /** @param {number} level */
  loadLevel(level) {
    this.level = Math.max(1, Math.floor(level));
    const gen = generateLevel(this.level);
    this.config = gen.config;
    this.items = gen.items;
    this.fogs = gen.fogs;
    this.getPlanetImg(gen.config.targetPlanetId);

    this.tray = [];
    this.skillCounts = { mountain: 0, hourglass: 0, rocket: 0 };
    this.flights = [];
    this.particles = [];
    this.shockwaves = [];
    this.floatingTexts = [];
    this.smashAnim = null;

    this.angle = 0;
    this.spinVel = gen.config.spinSpeed;
    this.pointerDown = false;
    this.isDragging = false;
    this.status = 'playing';
    this.paused = false;
    this.active = true;
    this.busyAd = false;
    this.timeLeft = gen.config.timeLimit;
    this.elapsedSeconds = 0;
    this.lastHudSec = -1;
    this.fogRespawnTimer = 0;
    this.combo = 0;
    this.maxCombo = 0;
    this.comboDecay = 0;
    this.shakeMag = 0;
    this.shakeFxTimer = 0;
    this.rattleCooldown = 0;
    this.fireworkTimer = 0;
    this.matchCheckTimer = 0;
    this.boosterUsed = { shake: false, undo: false, reviveTray: false, reviveTime: false };

    this.resize();
    this.emitHud();
    if (gen.config.tipText) {
      this.callbacks.onBanner?.(gen.config.tipText);
    }
    sdk.gameplayStart();
  }

  getAliveCount() {
    return this.items.filter((it) => it.alive).length + this.tray.length;
  }

  /** @returns {HudSnapshot} */
  getHud() {
    return {
      level: this.level,
      targetPlanetId: this.config?.targetPlanetId ?? 'earth',
      isBoss: Boolean(this.config?.isBoss),
      aliveItems: this.getAliveCount(),
      totalItems: this.config?.totalItems ?? this.items.length,
      timeLeft: Math.max(0, Math.ceil(this.timeLeft)),
      elapsedSeconds: Math.floor(this.elapsedSeconds),
      combo: this.combo,
      maxCombo: this.maxCombo,
      skillCounts: { ...this.skillCounts },
      canUndo: this.tray.length > 0 && this.flights.length === 0 && !this.boosterUsed.undo && this.status === 'playing',
      status: this.status,
      boosterUsed: { ...this.boosterUsed },
    };
  }

  emitHud() {
    this.callbacks.onHudChange?.(this.getHud());
  }

  /** 判断某物品是否被上层物品压盖 */
  isCoveredByUpperItem(/** @type {PlanetItem} */ target) {
    const layout = this.getLayout();
    const tPos = this.getItemWorldPos(target);
    const minDist = layout.itemR * 1.15;
    for (const other of this.items) {
      if (!other.alive || other.uid === target.uid) continue;
      if (other.layer < target.layer) continue;
      if (other.layer === target.layer && other.uid < target.uid) continue;
      const oPos = this.getItemWorldPos(other);
      if (Math.hypot(oPos.x - tPos.x, oPos.y - tPos.y) < minDist) return true;
    }
    return false;
  }

  /** 判断某物品是否正被星云迷雾遮盖 */
  isCoveredByFog(/** @type {PlanetItem} */ target) {
    const tPos = this.getItemWorldPos(target);
    for (const fog of this.fogs) {
      if (!fog.active) continue;
      const fPos = this.getFogWorldPos(fog);
      if (Math.hypot(fPos.x - tPos.x, fPos.y - tPos.y) < fPos.r * 0.86) return true;
    }
    return false;
  }

  /** @param {PointerEvent} e */
  getCanvasPoint(e) {
    const rect = this.canvas.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  }

  /** @param {PointerEvent} e */
  handlePointerDown(e) {
    if (!this.active || this.paused || this.status !== 'playing' || this.busyAd) return;
    const { x, y } = this.getCanvasPoint(e);
    const p = this.getLayout().planet;
    this.pointerDown = true;
    this.pointerId = e.pointerId;
    this.downX = x;
    this.downY = y;
    this.isDragging = false;
    this.lastAngle = Math.atan2(y - p.cy, x - p.cx);
  }

  /** @param {PointerEvent} e */
  handlePointerMove(e) {
    if (this.paused || !this.pointerDown || e.pointerId !== this.pointerId) return;
    const { x, y } = this.getCanvasPoint(e);
    if (!this.isDragging && Math.hypot(x - this.downX, y - this.downY) > 8) {
      this.isDragging = true;
    }
    if (this.isDragging) {
      const p = this.getLayout().planet;
      const a = Math.atan2(y - p.cy, x - p.cx);
      let d = a - this.lastAngle;
      while (d > Math.PI) d -= Math.PI * 2;
      while (d < -Math.PI) d += Math.PI * 2;
      this.angle += d;
      this.spinVel = d * 18;
      this.lastAngle = a;
    }
  }

  /** @param {PointerEvent} e */
  handlePointerUp(e) {
    if (!this.pointerDown || e.pointerId !== this.pointerId) return;
    const wasDrag = this.isDragging;
    const { x, y } = this.getCanvasPoint(e);
    this.pointerDown = false;
    this.isDragging = false;
    this.pointerId = -1;
    if (!wasDrag && !this.paused && this.status === 'playing' && !this.busyAd) {
      this.tryTapItem(x, y);
    }
  }

  /**
   * 尝试点击抓取星球表面的物品（从最高层向下命中）
   * @param {number} x
   * @param {number} y
   */
  tryTapItem(x, y) {
    const layout = this.getLayout();
    const hitR = layout.itemR * 1.18;

    const candidates = this.items
      .filter((it) => it.alive)
      .sort((a, b) => (b.layer - a.layer) || (b.uid - a.uid));

    for (const it of candidates) {
      const pos = this.getItemWorldPos(it);
      if (Math.hypot(x - pos.x, y - pos.y) <= hitR * it.scale) {
        if (this.isCoveredByFog(it)) {
          it.shakeTime = 0.25;
          audio.playBlocked();
          this.callbacks.onToast?.('被星云迷雾遮住了！合成 3 座 ⛰️ 大山砸碎它');
          return;
        }
        if (this.isCoveredByUpperItem(it)) {
          it.shakeTime = 0.25;
          audio.playBlocked();
          this.callbacks.onToast?.('先抓走压在上面的物品哦');
          return;
        }
        this.grabItemToTray(it);
        return;
      }
    }
  }

  /**
   * 将抓取的物品归拢插入 7 格槽并启动飞行动画
   * @param {PlanetItem} item
   */
  grabItemToTray(item) {
    if (this.tray.length >= TRAY_CAPACITY) {
      item.shakeTime = 0.25;
      audio.playBlocked();
      return;
    }

    const layout = this.getLayout();
    const src = this.getItemWorldPos(item);
    item.alive = false;

    // 同类自动归拢相邻排列
    let insertIdx = this.tray.length;
    for (let i = this.tray.length - 1; i >= 0; i--) {
      if (this.tray[i].itemId === item.itemId) {
        insertIdx = i + 1;
        break;
      }
    }
    this.tray.splice(insertIdx, 0, { uid: item.uid, itemId: item.itemId });
    const dst = layout.trayRects[insertIdx];

    audio.playGrab();
    this.flights.push({
      uid: item.uid,
      itemId: item.itemId,
      startX: src.x,
      startY: src.y,
      endX: dst.cx,
      endY: dst.cy,
      progress: 0,
      duration: 0.2,
      onArrive: () => {
        this.matchCheckTimer = 0.03;
        this.emitHud();
      },
    });
    this.emitHud();
  }

  /**
   * 检查 7 格槽中是否有 3 个相同物品 → 消除并若为技能物品则存入「主动技能背包」！
   */
  resolveTrayMatches() {
    if (this.flights.length > 0) return;

    /** @type {Map<ItemId, number[]>} */
    const groups = new Map();
    for (let i = 0; i < this.tray.length; i++) {
      const id = this.tray[i].itemId;
      const arr = groups.get(id) ?? [];
      arr.push(i);
      groups.set(id, arr);
    }

    // 修复 Bug：消除后不再提前 return，确保继续检查并立即执行下方胜利/失败判定！
    let matchedAny = false;
    const layout = this.getLayout();
    for (const [itemId, indices] of groups.entries()) {
      if (indices.length < 3) continue;
      const remove = indices.slice(0, 3);
      let sumX = 0;
      let sumY = 0;
      for (const idx of remove) {
        sumX += layout.trayRects[idx].cx;
        sumY += layout.trayRects[idx].cy;
      }
      const cx = sumX / 3;
      const cy = sumY / 3;

      for (let k = remove.length - 1; k >= 0; k--) {
        this.tray.splice(remove[k], 1);
      }

      const def = ITEM_MAP[itemId];
      this.combo++;
      if (this.combo > this.maxCombo) this.maxCombo = this.combo;
      this.comboDecay = 3.2;
      audio.playMatch(this.combo);
      this.spawnBurst(cx, cy, def.bgTop, 18, 150);
      this.floatingTexts.push({
        x: cx,
        y: cy - 26,
        text: this.combo >= 2 ? `${def.emoji} 消除 ×${this.combo}!` : `${def.emoji} ${def.name}消除!`,
        color: '#ffe066',
        life: 0,
        maxLife: 0.95,
      });

      if (def.skill) {
        this.skillCounts[def.skill] = (this.skillCounts[def.skill] || 0) + 1;
        this.callbacks.onBanner?.(`✨ 已合成 ${def.name}（×${this.skillCounts[def.skill]}）！点下方技能栏随时释放`);
      }

      matchedAny = true;
      break;
    }

    if (matchedAny) {
      this.emitHud();
      // 若槽内仍可能还有下一组 3 连，稍后再检查一次；同时立刻检查是否已全部清空！
      if (this.getAliveCount() > 0) {
        this.matchCheckTimer = 0.08;
      }
    }

    this.checkWinOrFull();
  }

  checkWinOrFull() {
    if (this.status !== 'playing' || this.flights.length > 0) return;
    const layout = this.getLayout();

    if (this.getAliveCount() === 0) {
      this.status = 'won';
      this.fireworkTimer = 0.05;
      const p = layout.planet;
      this.spawnBurst(p.cx, p.cy, '#ffe066', 36, 220);
      this.spawnBurst(p.cx, p.cy, '#58e2ff', 28, 190);
      audio.playWin();
      sdk.happytime();
      sdk.gameplayStop();
      const hud = this.getHud();
      this.callbacks.onHudChange?.(hud);
      this.callbacks.onWin?.(hud);
      return;
    }

    if (this.tray.length >= TRAY_CAPACITY) {
      this.status = 'fail_full';
      audio.playFail();
      sdk.gameplayStop();
      const hud = this.getHud();
      this.callbacks.onHudChange?.(hud);
      this.callbacks.onFail?.(hud);
    }
  }

  /**
   * 玩家主动点击底部固定技能槽释放技能（计数减 1，可无限叠加）
   * @param {SkillKind} kind
   */
  useSkill(kind) {
    if (this.status !== 'playing' || this.paused || this.busyAd) return;
    const count = this.skillCounts[kind] || 0;
    if (count <= 0) {
      audio.playBlocked();
      this.callbacks.onToast?.(`先在星球上集齐 3 个${ITEM_MAP[kind].name}即可合成！`);
      return;
    }
    this.skillCounts[kind] = count - 1;
    this.executeSkill(kind);
    this.emitHud();
  }

  /** @param {SkillKind} skill */
  executeSkill(skill) {
    const p = this.getLayout().planet;

    if (skill === 'mountain') {
      // ⛰️ 大山砸回星球：巨型山影砸落，震碎全部星云迷雾 + 震散压叠物品！
      this.smashAnim = { timer: 0.52, maxTimer: 0.52, targetX: p.cx, targetY: p.cy };
      audio.playMountainSmash();
      this.shakeMag = 9;
      let cleared = 0;
      for (const fog of this.fogs) {
        if (fog.active) {
          const fp = this.getFogWorldPos(fog);
          fog.active = false;
          this.spawnBurst(fp.x, fp.y, '#e8d4ff', 24, 180);
          cleared++;
        }
      }
      // 重置迷雾再生倒计时（间隔拉长）
      if (this.config && this.config.fogCount > 0) {
        this.fogRespawnTimer = this.config.fogRespawnSec;
      }
      // 轻轻震散剩余物品，让底层有机会露出
      this.reshuffleAlivePositions(0.85);
      this.shockwaves.push({ x: p.cx, y: p.cy, r: 16, maxR: p.r * 1.15, color: '#ffe066', life: 0, maxLife: 0.55 });
      this.floatingTexts.push({
        x: p.cx,
        y: p.cy - 20,
        text: cleared > 0 ? `⛰️ 震碎 ${cleared} 团星云迷雾！` : '⛰️ 大山震散！物品重排！',
        color: '#ffe899',
        life: 0,
        maxLife: 1.35,
      });
      this.callbacks.onBanner?.(cleared > 0 ? '⛰️ 迷雾已被大山震碎！' : '⛰️ 大山冲击震开了底下的物品！');
      return;
    }

    if (skill === 'hourglass') {
      // ⏳ 沙漏：倒计时 +30 秒
      this.timeLeft += 30;
      audio.playTimeBonus();
      this.shockwaves.push({ x: p.cx, y: p.cy, r: 12, maxR: p.r * 0.9, color: '#ffe066', life: 0, maxLife: 0.45 });
      this.spawnBurst(p.cx, p.cy, '#ffe066', 24, 175);
      this.floatingTexts.push({ x: p.cx, y: p.cy - 30, text: '⏳ 时间 +30s!', color: '#ffe066', life: 0, maxLife: 1.3 });
      this.callbacks.onBanner?.('⏳ 时光沙漏生效：倒计时 +30 秒！');
      return;
    }

    if (skill === 'rocket') {
      // 🚀 火箭：自动清掉 1 组 3 个同种物品（优先帮槽内已有 1~2 个的凑齐）
      audio.playRocket();
      /** @type {ItemId | null} */
      let targetId = null;
      if (this.tray.length > 0) {
        targetId = this.tray[0].itemId;
      } else {
        const alive = this.items.find((it) => it.alive);
        if (alive) targetId = alive.itemId;
      }
      if (!targetId) return;

      let need = 3;
      // 先从槽内移走
      for (let i = this.tray.length - 1; i >= 0 && need > 0; i--) {
        if (this.tray[i].itemId === targetId) {
          const tr = this.getLayout().trayRects[i];
          this.spawnBurst(tr.cx, tr.cy, '#58e2ff', 14, 130);
          this.tray.splice(i, 1);
          need--;
        }
      }
      // 再从星球表面清除
      for (const it of this.items) {
        if (need <= 0) break;
        if (it.alive && it.itemId === targetId) {
          it.alive = false;
          const pos = this.getItemWorldPos(it);
          this.spawnBurst(pos.x, pos.y, '#58e2ff', 16, 150);
          need--;
        }
      }
      const def = ITEM_MAP[targetId];
      this.shockwaves.push({ x: p.cx, y: p.cy, r: 10, maxR: p.r, color: '#58e2ff', life: 0, maxLife: 0.45 });
      this.floatingTexts.push({ x: p.cx, y: p.cy - 20, text: `🚀 清除 3 个${def.name}!`, color: '#9beeff', life: 0, maxLife: 1.2 });
      this.matchCheckTimer = 0.05;
      this.emitHud();
    }
  }

  /** 将存活物品重新舒展打散在星球圆盘内 @param {number} spread */
  reshuffleAlivePositions(spread = 1) {
    const alive = this.items.filter((it) => it.alive);
    alive.sort(() => Math.random() - 0.5);
    const layerSize = alive.length <= 18 ? 10 : 14;
    alive.forEach((it, i) => {
      const layer = Math.floor(i / layerSize);
      const a = i * 2.39996 + (Math.random() - 0.5) * 0.55;
      const maxR = layer === 0 ? 0.8 : layer === 1 ? 0.72 : 0.62;
      const r = Math.min(maxR, Math.max(0.14, Math.sqrt(((i % layerSize) + 0.65) / layerSize) * maxR * spread));
      it.lx = Math.cos(a) * r;
      it.ly = Math.sin(a) * r;
      it.vx = 0;
      it.vy = 0;
      it.vRot = 0;
      it.layer = layer;
      it.rot = (Math.random() - 0.5) * 0.45;
    });
  }

  /** 限 1 次广告道具：🫨 摇散物品 */
  async useShake() {
    if (this.boosterUsed.shake) {
      this.callbacks.onToast?.('本关摇散已用完');
      return false;
    }
    if (this.status !== 'playing' || this.busyAd) return false;
    this.busyAd = true;
    const ok = await sdk.requestAd('rewarded', '摇散星球物品');
    this.busyAd = false;
    if (!ok) return false;
    this.boosterUsed.shake = true;
    this.shakeFxTimer = 0.42;
    this.shakeMag = 7;
    audio.playShake();
    this.reshuffleAlivePositions(1);
    this.callbacks.onToast?.('已把底层物品摇翻出来了！');
    this.emitHud();
    return true;
  }

  /** 限 1 次广告道具：↩️ 撤回最后抓进槽的 1 件 */
  async useUndo() {
    if (this.boosterUsed.undo) {
      this.callbacks.onToast?.('本关撤回已用完');
      return false;
    }
    if (this.status !== 'playing' || this.busyAd || this.tray.length === 0 || this.flights.length > 0) {
      this.callbacks.onToast?.('当前没有可撤回的物品');
      return false;
    }
    this.busyAd = true;
    const ok = await sdk.requestAd('rewarded', '撤回上一步');
    this.busyAd = false;
    if (!ok) return false;
    this.boosterUsed.undo = true;
    const popped = this.tray.pop();
    if (popped) {
      const target = this.items.find((it) => it.uid === popped.uid);
      if (target) {
        target.alive = true;
        target.layer = Math.max(0, ...this.items.filter((x) => x.alive).map((x) => x.layer)) + 1;
      }
    }
    audio.playTap();
    this.callbacks.onToast?.('已将 1 件物品弹回星球');
    this.emitHud();
    return true;
  }

  /** 限 1 次复活（槽满）：退回 3 件物品到星球表面 */
  async reviveClearThree() {
    if (this.boosterUsed.reviveTray || this.busyAd) return false;
    this.busyAd = true;
    const ok = await sdk.requestAd('rewarded', '退回 3 件物品复活');
    this.busyAd = false;
    if (!ok) return false;
    this.boosterUsed.reviveTray = true;
    let moved = 0;
    while (moved < 3 && this.tray.length > 0) {
      const popped = this.tray.pop();
      if (!popped) break;
      const it = this.items.find((x) => x.uid === popped.uid);
      if (it) {
        it.alive = true;
        const a = Math.random() * Math.PI * 2;
        it.lx = Math.cos(a) * 0.52;
        it.ly = Math.sin(a) * 0.52;
        it.layer = 3;
      }
      moved++;
    }
    this.status = 'playing';
    audio.playShake();
    sdk.gameplayStart();
    this.callbacks.onToast?.(`已退回 ${moved} 件物品，继续冲刺！`);
    this.emitHud();
    return true;
  }

  /** 限 1 次复活（超时）：倒计时 +30 秒 */
  async reviveAddTime() {
    if (this.boosterUsed.reviveTime || this.busyAd) return false;
    this.busyAd = true;
    const ok = await sdk.requestAd('rewarded', '加时 30 秒复活');
    this.busyAd = false;
    if (!ok) return false;
    this.boosterUsed.reviveTime = true;
    this.timeLeft = 30;
    this.status = 'playing';
    audio.playTimeBonus();
    sdk.gameplayStart();
    this.callbacks.onToast?.('已续命 +30 秒，加油！');
    this.emitHud();
    return true;
  }

  /**
   * 响应手机加速度计晃动体感（《抓大鹅》同款：让星球表面物品物理翻滚松动）
   * @param {number} ax 屏幕 X 方向加速度
   * @param {number} ay 屏幕 Y 方向加速度
   * @param {number} [strength]
   */
  applyPhoneShake(ax, ay, strength = 1) {
    if (!this.active || this.paused || this.status !== 'playing' || this.busyAd) return;
    const mag = Math.min(2.2, Math.max(0.4, strength));
    const cos = Math.cos(-this.angle);
    const sin = Math.sin(-this.angle);
    const localAx = ax * cos - ay * sin;
    const localAy = ax * sin + ay * cos;

    const alive = this.items.filter((it) => it.alive);
    if (alive.length === 0) return;

    let maxLayer = 0;
    for (const it of alive) {
      if (it.layer > maxLayer) maxLayer = it.layer;
    }

    for (const it of alive) {
      const lf = 0.72 + it.layer * 0.28;
      it.vx += (localAx * 0.36 + (Math.random() - 0.5) * 0.75) * mag * lf;
      it.vy += (localAy * 0.36 + (Math.random() - 0.5) * 0.75) * mag * lf;
      it.vRot += (Math.random() - 0.5) * 4.5 * mag;
    }

    // 用力晃动时，轻轻顶起 1~2 个压在底层的物品，让压盖关系真实松动
    if (mag >= 1.35 && maxLayer > 0) {
      const bottom = alive.filter((it) => it.layer === 0);
      const liftCount = Math.min(2, bottom.length);
      for (let i = 0; i < liftCount; i++) {
        const pick = bottom[Math.floor(Math.random() * bottom.length)];
        if (pick) pick.layer = Math.min(maxLayer + 1, pick.layer + 1);
      }
    }

    this.shakeMag = Math.max(this.shakeMag, Math.min(4.5, mag * 2.2));
    if (this.rattleCooldown <= 0) {
      audio.playRattle();
      this.rattleCooldown = 0.3;
    }
  }

  /**
   * 轻量 2D 物理步进：阻尼滑动 + 星球边缘反弹 + 相邻层柔和碰撞推挤
   * @param {number} dt
   */
  updateItemPhysics(dt) {
    this.rattleCooldown = Math.max(0, this.rattleCooldown - dt);
    const alive = this.items.filter((it) => it.alive);
    let moving = false;
    for (const it of alive) {
      if (Math.hypot(it.vx, it.vy) > 0.015 || Math.abs(it.vRot) > 0.05) {
        moving = true;
        break;
      }
    }
    if (!moving) return;

    const damp = Math.pow(0.035, dt);
    const maxR = 0.81;
    for (const it of alive) {
      it.lx += it.vx * dt;
      it.ly += it.vy * dt;
      it.rot += it.vRot * dt;
      it.vx *= damp;
      it.vy *= damp;
      it.vRot *= damp;
      if (Math.hypot(it.vx, it.vy) < 0.01) {
        it.vx = 0;
        it.vy = 0;
      }
      if (Math.abs(it.vRot) < 0.03) {
        it.vRot = 0;
      }
      const dist = Math.hypot(it.lx, it.ly);
      if (dist > maxR) {
        const nx = it.lx / dist;
        const ny = it.ly / dist;
        it.lx = nx * maxR;
        it.ly = ny * maxR;
        const dot = it.vx * nx + it.vy * ny;
        if (dot > 0) {
          it.vx -= 1.45 * dot * nx;
          it.vy -= 1.45 * dot * ny;
        }
      }
    }

    const minSep = 0.21;
    for (let i = 0; i < alive.length; i++) {
      const a = alive[i];
      for (let j = i + 1; j < alive.length; j++) {
        const b = alive[j];
        if (Math.abs(a.layer - b.layer) > 1) continue;
        const dx = b.lx - a.lx;
        const dy = b.ly - a.ly;
        const d = Math.hypot(dx, dy);
        if (d > 0.0001 && d < minSep) {
          const push = (minSep - d) * 0.22;
          const nx = dx / d;
          const ny = dy / d;
          a.lx -= nx * push;
          a.ly -= ny * push;
          b.lx += nx * push;
          b.ly += ny * push;
          const dvx = (b.vx - a.vx) * 0.12;
          const dvy = (b.vy - a.vy) * 0.12;
          a.vx += dvx;
          a.vy += dvy;
          b.vx -= dvx;
          b.vy -= dvy;
        }
      }
    }
  }

  /** @param {number} x @param {number} y @param {string} color @param {number} count @param {number} speed */
  spawnBurst(x, y, color, count, speed) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = speed * (0.35 + Math.random() * 0.75);
      this.particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, size: 2.2 + Math.random() * 3.6, color, life: 0, maxLife: 0.35 + Math.random() * 0.3 });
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
    if (this.paused) return;
    this.time += dt;

    // 1. 倒计时与迷雾再生
    if (this.status === 'playing') {
      this.elapsedSeconds += dt;
      this.timeLeft = Math.max(0, this.timeLeft - dt);
      if (this.timeLeft <= 0) {
        this.status = 'fail_time';
        audio.playFail();
        sdk.gameplayStop();
        const hud = this.getHud();
        this.callbacks.onHudChange?.(hud);
        this.callbacks.onFail?.(hud);
      }

      const curSec = Math.ceil(this.timeLeft);
      if (curSec !== this.lastHudSec) {
        this.lastHudSec = curSec;
        this.emitHud();
      }

      // 迷雾砸碎后隔较长时间慢慢再生 1 团
      if (this.config && this.config.fogCount > 0 && this.fogRespawnTimer > 0) {
        this.fogRespawnTimer -= dt;
        if (this.fogRespawnTimer <= 0) {
          const inactive = this.fogs.find((f) => !f.active);
          if (inactive && this.items.filter((it) => it.alive).length > 6) {
            inactive.active = true;
            const a = Math.random() * Math.PI * 2;
            inactive.lx = Math.cos(a) * 0.36;
            inactive.ly = Math.sin(a) * 0.36;
            this.callbacks.onBanner?.('✨ 边缘又飘来了一团星云迷雾！');
          }
          this.fogRespawnTimer = this.config.fogRespawnSec;
        }
      }
    }

    // 2. 平稳自转 + 轻拨惯性
    const baseSpin = this.config?.spinSpeed ?? 0.14;
    if (!this.isDragging) {
      this.spinVel += (baseSpin - this.spinVel) * Math.min(1, dt * 2.2);
      this.angle += this.spinVel * dt;
    }

    if (this.shakeMag > 0.1) this.shakeMag *= Math.pow(0.001, dt);
    else this.shakeMag = 0;
    if (this.shakeFxTimer > 0) this.shakeFxTimer = Math.max(0, this.shakeFxTimer - dt);

    if (this.comboDecay > 0) {
      this.comboDecay -= dt;
      if (this.comboDecay <= 0) this.combo = 0;
    }

    for (const it of this.items) {
      if (it.shakeTime > 0) it.shakeTime = Math.max(0, it.shakeTime - dt);
    }

    this.updateItemPhysics(dt);

    // 3. 飞行动画
    for (let i = this.flights.length - 1; i >= 0; i--) {
      const f = this.flights[i];
      f.progress += dt / f.duration;
      if (f.progress >= 1) {
        this.flights.splice(i, 1);
        f.onArrive();
      }
    }

    if (this.matchCheckTimer > 0) {
      this.matchCheckTimer -= dt;
      if (this.matchCheckTimer <= 0) this.resolveTrayMatches();
    } else if (this.status === 'playing' && this.flights.length === 0 && this.getAliveCount() === 0) {
      // 安全兜底：确保任何情况下清零都立即触发通关弹窗
      this.checkWinOrFull();
    }

    // 4. 大山砸落动画
    if (this.smashAnim) {
      this.smashAnim.timer -= dt;
      if (this.smashAnim.timer <= 0) this.smashAnim = null;
    }

    // 5. 冲击波、粒子与飘字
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
      pt.vy = pt.vy * 0.93 + 28 * dt;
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
        this.spawnBurst(this.width * (0.2 + Math.random() * 0.6), this.height * (0.16 + Math.random() * 0.36), colors[Math.floor(Math.random() * colors.length)], 20, 175);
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
    this.renderPlanetStage(ctx, layout);
    this.renderTray(ctx, layout);
    this.renderEffects(ctx);
    this.renderFlights(ctx, layout);
    this.renderSmashAnim(ctx);
    this.renderFloatingTexts(ctx);

    ctx.restore();
  }

  /** @param {CanvasRenderingContext2D} ctx */
  renderStarfield(ctx) {
    ctx.clearRect(0, 0, this.width, this.height);
    for (const st of this.stars) {
      const a = st.a * (0.5 + 0.5 * Math.sin(this.time * st.sp + st.x * 18));
      ctx.fillStyle = `rgba(220, 238, 255, ${a.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(st.x * this.width, st.y * this.height, st.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  /**
   * 绘制 3D 立体手办小物件（透明 PNG 优先，未加载时回退矢量缓存；技能物自带呼吸金光）
   * @param {CanvasRenderingContext2D} ctx
   * @param {ItemId} itemId
   * @param {number} cx
   * @param {number} cy
   * @param {number} r
   * @param {number} rot
   * @param {boolean} dimmed
   */
  drawItemToken(ctx, itemId, cx, cy, r, rot, dimmed) {
    const img = this.getItemImg(itemId);
    const hasImg = img.complete && img.naturalWidth > 0;
    const isSkill = Boolean(ITEM_MAP[itemId]?.skill);
    const sz = hasImg ? r * 2.65 : r * 2.45;
    ctx.save();
    ctx.translate(cx, cy);

    if (!dimmed && isSkill) {
      const pulse = 0.72 + 0.28 * Math.sin(this.time * 4.5 + cx * 0.04);
      const glow = ctx.createRadialGradient(0, 0, r * 0.32, 0, 0, r * 1.48);
      glow.addColorStop(0, `rgba(255, 224, 112, ${(0.52 * pulse).toFixed(3)})`);
      glow.addColorStop(1, 'rgba(255, 210, 80, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.48, 0, Math.PI * 2);
      ctx.fill();
    }

    // 柔和接触阴影增强“物品真实落在星球表面”的立体景深
    ctx.fillStyle = dimmed ? 'rgba(0, 0, 0, 0.2)' : 'rgba(0, 0, 0, 0.34)';
    ctx.beginPath();
    ctx.ellipse(2.5, 4.5, r * 0.88, r * 0.62, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.rotate(rot);
    if (dimmed) ctx.globalAlpha = 0.48;
    if (hasImg) {
      ctx.drawImage(img, -sz / 2, -sz / 2, sz, sz);
    } else {
      const sprite = getItemSprite(itemId);
      ctx.drawImage(sprite, -sz / 2, -sz / 2, sz, sz);
    }
    ctx.restore();
  }

  /**
   * @param {CanvasRenderingContext2D} ctx
   * @param {ReturnType<PlanetJamGame['getLayout']>} layout
   */
  renderPlanetStage(ctx, layout) {
    const p = layout.planet;
    const pid = this.config?.targetPlanetId ?? 'earth';
    const pDef = PLANET_MAP[pid];

    // 1. 外圈大气辉光
    const halo = ctx.createRadialGradient(p.cx, p.cy, p.r * 0.65, p.cx, p.cy, p.r * 1.24);
    halo.addColorStop(0, pDef.glow);
    halo.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(p.cx, p.cy, p.r * 1.24, 0, Math.PI * 2);
    ctx.fill();

    // 2. 旋转的 3D 实景星球底图（高清真球体！）
    const img = this.getPlanetImg(pid);
    ctx.save();
    ctx.beginPath();
    ctx.arc(p.cx, p.cy, p.r, 0, Math.PI * 2);
    ctx.clip();
    ctx.translate(p.cx, p.cy);
    ctx.rotate(this.angle);
    if (img.complete && img.naturalWidth > 0) {
      const sz = p.r * 2.55;
      ctx.drawImage(img, -sz / 2, -sz / 2, sz, sz);
    } else {
      ctx.fillStyle = '#1f4e9e';
      ctx.fillRect(-p.r, -p.r, p.r * 2, p.r * 2);
    }
    ctx.restore();

    // 立体微暗边增加“碗面托起万物”的景深
    const rimShade = ctx.createRadialGradient(p.cx, p.cy, p.r * 0.68, p.cx, p.cy, p.r);
    rimShade.addColorStop(0, 'rgba(0,0,0,0)');
    rimShade.addColorStop(1, 'rgba(4, 8, 28, 0.42)');
    ctx.fillStyle = rimShade;
    ctx.beginPath();
    ctx.arc(p.cx, p.cy, p.r, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(180, 224, 255, 0.42)';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(p.cx, p.cy, p.r, 0, Math.PI * 2);
    ctx.stroke();

    // 3. 按 layer 由低到高渲染散落物品
    const sorted = this.items.filter((it) => it.alive).sort((a, b) => (a.layer - b.layer) || (a.uid - b.uid));
    for (const it of sorted) {
      const pos = this.getItemWorldPos(it);
      const shakeX = it.shakeTime > 0 ? Math.sin(it.shakeTime * 55) * 4.5 : 0;
      const covered = this.isCoveredByUpperItem(it);
      this.drawItemToken(ctx, it.itemId, pos.x + shakeX, pos.y, layout.itemR * it.scale, it.rot, covered);
    }

    // 4. 漂移星云迷雾（第 5 关起，纯多层柔和云雾，零 Emoji 避免 iOS 白框豆腐块）
    for (const fog of this.fogs) {
      if (!fog.active) continue;
      const fp = this.getFogWorldPos(fog);
      ctx.save();
      const baseG = ctx.createRadialGradient(fp.x, fp.y, fp.r * 0.08, fp.x, fp.y, fp.r);
      baseG.addColorStop(0, 'rgba(176, 128, 255, 0.9)');
      baseG.addColorStop(0.55, 'rgba(92, 56, 168, 0.82)');
      baseG.addColorStop(1, 'rgba(44, 24, 96, 0)');
      ctx.fillStyle = baseG;
      ctx.beginPath();
      ctx.arc(fp.x, fp.y, fp.r, 0, Math.PI * 2);
      ctx.fill();

      for (let k = 0; k < 4; k++) {
        const a = this.time * (0.45 + k * 0.12) + fog.driftPhase + (k * Math.PI) / 2;
        const ox = fp.x + Math.cos(a) * fp.r * 0.28;
        const oy = fp.y + Math.sin(a * 1.15) * fp.r * 0.24;
        const pr = fp.r * (0.44 + (k % 2) * 0.1);
        const pg = ctx.createRadialGradient(ox, oy, pr * 0.08, ox, oy, pr);
        pg.addColorStop(0, k % 2 === 0 ? 'rgba(218, 178, 255, 0.56)' : 'rgba(130, 88, 232, 0.52)');
        pg.addColorStop(1, 'rgba(62, 34, 132, 0)');
        ctx.fillStyle = pg;
        ctx.beginPath();
        ctx.arc(ox, oy, pr, 0, Math.PI * 2);
        ctx.fill();
      }

      for (let s = 0; s < 5; s++) {
        const sa = fog.driftPhase + s * 1.256 + this.time * 0.3;
        const sd = fp.r * (0.22 + (s % 3) * 0.18);
        const sx = fp.x + Math.cos(sa) * sd;
        const sy = fp.y + Math.sin(sa) * sd;
        const twinkle = 0.4 + 0.6 * Math.sin(this.time * 3.8 + s * 2.1);
        ctx.fillStyle = `rgba(248, 236, 255, ${twinkle.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(sx, sy, 1.4 + (s % 2) * 0.8, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.fillStyle = 'rgba(245, 234, 255, 0.85)';
      ctx.font = '700 12px system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.shadowColor = 'rgba(24, 10, 56, 0.8)';
      ctx.shadowBlur = 5;
      ctx.fillText('星云迷雾', fp.x, fp.y);
      ctx.restore();
    }
  }

  /**
   * 绘制下方经典 7 格自动归拢抓取槽
   * @param {CanvasRenderingContext2D} ctx
   * @param {ReturnType<PlanetJamGame['getLayout']>} layout
   */
  renderTray(ctx, layout) {
    const tp = layout.trayPanel;
    ctx.save();
    roundRectPath(ctx, tp.x, tp.y, tp.w, tp.h, 16);
    ctx.fillStyle = 'rgba(14, 20, 48, 0.82)';
    ctx.fill();
    ctx.strokeStyle = this.tray.length >= 6 ? 'rgba(255, 108, 132, 0.72)' : 'rgba(130, 190, 255, 0.28)';
    ctx.lineWidth = this.tray.length >= 6 ? 2 : 1.2;
    ctx.stroke();

    ctx.fillStyle = 'rgba(192, 220, 255, 0.72)';
    ctx.font = '600 9.5px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`抓取槽 (${this.tray.length}/${TRAY_CAPACITY}) · 3 个相同自动合成`, tp.x + 12, tp.y + 12);
    ctx.restore();

    for (let i = 0; i < TRAY_CAPACITY; i++) {
      const r = layout.trayRects[i];
      ctx.save();
      roundRectPath(ctx, r.x, r.y, r.w, r.h, 11);
      ctx.fillStyle = 'rgba(8, 12, 30, 0.65)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.14)';
      ctx.lineWidth = 1.1;
      ctx.stroke();
      ctx.restore();

      const slot = this.tray[i];
      if (!slot) continue;
      if (this.flights.some((f) => f.uid === slot.uid)) continue;
      this.drawItemToken(ctx, slot.itemId, r.cx, r.cy, Math.min(r.w, r.h) * 0.42, 0, false);
    }
  }

  /**
   * @param {CanvasRenderingContext2D} ctx
   * @param {ReturnType<PlanetJamGame['getLayout']>} layout
   */
  renderFlights(ctx, layout) {
    for (const f of this.flights) {
      const p = easeInOutQuad(Math.min(1, f.progress));
      const x = f.startX + (f.endX - f.startX) * p;
      const y = f.startY + (f.endY - f.startY) * p - Math.sin(p * Math.PI) * 34;
      this.drawItemToken(ctx, f.itemId, x, y, layout.itemR * 1.05, 0, false);
    }
  }

  /** ⛰️ 大山从天而降砸碎迷雾特效（优先使用 3D 立体雪山 PNG） @param {CanvasRenderingContext2D} ctx */
  renderSmashAnim(ctx) {
    if (!this.smashAnim) return;
    const p = 1 - Math.max(0, this.smashAnim.timer / this.smashAnim.maxTimer);
    const scale = p < 0.4 ? 2.6 - p * 3.4 : 1.24 - (p - 0.4) * 0.6;
    const alpha = p < 0.7 ? 1 : Math.max(0, 1 - (p - 0.7) / 0.3);
    const img = this.getItemImg('mountain');
    const drawTarget = img.complete && img.naturalWidth > 0 ? img : getItemSprite('mountain');
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(this.smashAnim.targetX, this.smashAnim.targetY);
    ctx.scale(scale, scale);
    ctx.drawImage(drawTarget, -68, -68, 136, 136);
    ctx.restore();
  }

  /** @param {CanvasRenderingContext2D} ctx */
  renderEffects(ctx) {
    for (const sw of this.shockwaves) {
      const a = Math.max(0, 1 - sw.life / sw.maxLife);
      ctx.save();
      ctx.globalAlpha = a * 0.85;
      ctx.strokeStyle = sw.color;
      ctx.lineWidth = Math.max(1.5, 6 * a);
      ctx.beginPath();
      ctx.arc(sw.x, sw.y, sw.r, 0, Math.PI * 2);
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
  renderFloatingTexts(ctx) {
    for (const ft of this.floatingTexts) {
      const a = Math.max(0, 1 - ft.life / ft.maxLife);
      ctx.save();
      ctx.globalAlpha = a;
      ctx.font = '800 15px system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.shadowColor = 'rgba(0,0,0,0.85)';
      ctx.shadowBlur = 8;
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
      ctx.restore();
    }
  }
}
