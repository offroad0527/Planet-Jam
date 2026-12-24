// @ts-check
/**
 * 星控消消乐（Planet Jam）v5.0.0 核心调度引擎
 * - 真实倾斜重力（setTiltGravity）+ 大/中/小实体比例命中与遮挡
 * - 轻触震动反馈 + 全双语提示
 */

import * as audio from './audio.js?v=5.0.0';
import * as sdk from './sdk.js?v=5.0.0';
import { ITEMS, ITEM_MAP, PLANET_MAP } from './planets.js?v=5.0.0';
import { generateLevel } from './levelGen.js?v=5.0.0';
import { applyActiveShake, applyDragSwirl, getActiveMinLayer, stepTumblerPhysics } from './physics.js?v=5.0.0';
import { executeSkillEffect } from './skills.js?v=5.0.0';
import { renderFrame } from './renderer.js?v=5.0.0';
import { pickText, t } from './i18n.js?v=5.0.0';

/**
 * @typedef {import('./planets.js').PlanetId} PlanetId
 * @typedef {import('./planets.js').ItemId} ItemId
 * @typedef {import('./planets.js').SkillKind} SkillKind
 * @typedef {import('./levelGen.js').LevelConfig} LevelConfig
 * @typedef {import('./levelGen.js').PlanetItem} PlanetItem
 * @typedef {import('./levelGen.js').FogCloud} FogCloud
 * @typedef {import('./levelGen.js').IntroModalInfo} IntroModalInfo
 * @typedef {import('./levelGen.js').SectorKey} SectorKey
 * @typedef {{ shake: boolean; undo: boolean; reviveTray: boolean; reviveTime: boolean }} BoosterUsed
 * @typedef {{
 *   level: number;
 *   targetPlanetId: PlanetId;
 *   sectorKey: SectorKey;
 *   isBoss: boolean;
 *   aliveItems: number;
 *   totalItems: number;
 *   timeLeft: number;
 *   elapsedSeconds: number;
 *   combo: number;
 *   maxCombo: number;
 *   skillSlots: [SkillKind, SkillKind, SkillKind];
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
 *   onIntro?: (intro: IntroModalInfo) => void;
 * }} GameCallbacks
 */

const TRAY_CAPACITY = 7;

/** @param {number} tVal */
function easeOutCubic(tVal) {
  return 1 - Math.pow(1 - tVal, 3);
}

/** @param {number} ms */
function vibrate(ms) {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') navigator.vibrate(ms);
  } catch {
    // ignore
  }
}

export class PlanetJamGame {
  /** @param {HTMLCanvasElement} canvas @param {GameCallbacks} callbacks */
  constructor(canvas, callbacks = {}) {
    this.canvas = canvas;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Canvas 2D context unavailable');
    this.ctx = context;
    this.callbacks = callbacks;

    this.width = 420;
    this.height = 680;
    this.dpr = 1;
    this.trayCapacity = TRAY_CAPACITY;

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
    this.skillCounts = { mountain: 0, fireball: 0, bolt: 0, hourglass: 0, rocket: 0 };

    /** @type {any[]} */
    this.flights = [];
    /** @type {any[]} */
    this.particles = [];
    /** @type {any[]} */
    this.shockwaves = [];
    /** @type {any[]} */
    this.floatingTexts = [];
    /** @type {{ kind: SkillKind; timer: number; maxTimer: number; x: number; y: number } | null} */
    this.skillAnim = null;

    /** @type {Map<string, HTMLImageElement>} */
    this.imgCache = new Map();
    /** @type {Map<ItemId, HTMLImageElement>} */
    this.itemImgCache = new Map();
    for (const it of ITEMS) this.getItemImg(it.id);

    this.angle = 0;
    this.spinVel = 0.09;
    this.activeMinLayer = 0;
    this.tiltGx = 0;
    this.tiltGy = 0;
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
    this.rattleCooldown = 0;
    this.fireworkTimer = 0;
    this.matchCheckTimer = 0;

    /** @type {BoosterUsed} */
    this.boosterUsed = { shake: false, undo: false, reviveTray: false, reviveTime: false };
    this.stars = Array.from({ length: 78 }, () => ({
      x: Math.random(), y: Math.random(), r: 0.6 + Math.random() * 1.5,
      a: 0.2 + Math.random() * 0.72, sp: 0.7 + Math.random() * 1.8,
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
      img.src = PLANET_MAP[pid]?.image ?? './assets/planets/earth.jpg?v=5.0.0';
      this.imgCache.set(pid, img);
    }
    return img;
  }

  /** @param {ItemId} itemId */
  getItemImg(itemId) {
    let img = this.itemImgCache.get(itemId);
    if (!img) {
      img = new Image();
      img.src = ITEM_MAP[itemId]?.image ?? `./assets/items/${itemId}.png?v=5.0.0`;
      this.itemImgCache.set(itemId, img);
    }
    return img;
  }

  /** @param {number} gx @param {number} gy */
  setTiltGravity(gx, gy) {
    const cx = Math.max(-1, Math.min(1, gx));
    const cy = Math.max(-1, Math.min(1, gy));
    this.tiltGx += (cx - this.tiltGx) * 0.22;
    this.tiltGy += (cy - this.tiltGy) * 0.22;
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
    if (flag) { this.pointerDown = false; this.isDragging = false; sdk.gameplayStop(); }
    else if (this.status === 'playing' && this.active) sdk.gameplayStart();
  }

  getLayout() {
    const w = this.width;
    const h = this.height;
    const padX = Math.max(8, Math.min(18, w * 0.025));
    const trayH = Math.max(72, Math.min(86, h * 0.145));
    const trayY = h - trayH - 6;
    const gap = Math.max(4, Math.min(8, w * 0.015));
    const slotW = Math.min(62, (w - padX * 2 - 16 - gap * (TRAY_CAPACITY - 1)) / TRAY_CAPACITY);
    const slotH = Math.min(60, trayH - 22);
    const totalSlotW = slotW * TRAY_CAPACITY + gap * (TRAY_CAPACITY - 1);
    const slotStartX = (w - totalSlotW) / 2;
    const slotY = trayY + (trayH - slotH) / 2 + 5;

    const trayRects = Array.from({ length: TRAY_CAPACITY }, (_, i) => ({
      x: slotStartX + i * (slotW + gap), y: slotY, w: slotW, h: slotH,
      cx: slotStartX + i * (slotW + gap) + slotW / 2, cy: slotY + slotH / 2,
    }));

    const planetAreaH = trayY - 8;
    const planetCx = w / 2;
    const planetCy = 4 + planetAreaH * 0.51;
    const planetR = Math.max(106, Math.min((w - padX * 2) * 0.47, planetAreaH * 0.46));
    const total = this.config?.totalItems ?? 24;
    const ratio = total >= 140 ? 0.106 : total >= 96 ? 0.114 : total >= 60 ? 0.126 : 0.14;
    const itemR = Math.max(14, Math.min(24, planetR * ratio));

    return {
      planet: { cx: planetCx, cy: planetCy, r: planetR },
      itemR,
      trayPanel: { x: slotStartX - 8, y: trayY, w: totalSlotW + 16, h: trayH },
      trayRects,
    };
  }

  /** @param {PlanetItem} it */
  getItemWorldPos(it) {
    const p = this.getLayout().planet;
    return { x: p.cx + it.x * p.r, y: p.cy + it.y * p.r };
  }

  /** @param {FogCloud} fog */
  getFogWorldPos(fog) {
    const p = this.getLayout().planet;
    const fx = fog.lx + Math.cos(this.time * 0.45 + fog.driftPhase) * 0.05;
    const fy = fog.ly + Math.sin(this.time * 0.38 + fog.driftPhase) * 0.05;
    const cos = Math.cos(this.angle * 0.4);
    const sin = Math.sin(this.angle * 0.4);
    return { x: p.cx + (fx * cos - fy * sin) * p.r, y: p.cy + (fx * sin + fy * cos) * p.r, r: fog.radiusNorm * p.r };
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
    this.width = w; this.height = h; this.dpr = dpr;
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
    this.activeMinLayer = getActiveMinLayer(this.items);
    this.getPlanetImg(gen.config.targetPlanetId);

    this.tray = [];
    this.skillCounts = { mountain: 0, fireball: 0, bolt: 0, hourglass: 0, rocket: 0 };
    this.flights = []; this.particles = []; this.shockwaves = []; this.floatingTexts = [];
    this.skillAnim = null;

    this.angle = 0; this.spinVel = gen.config.spinSpeed;
    this.tiltGx = 0; this.tiltGy = 0;
    this.pointerDown = false; this.isDragging = false;
    this.status = 'playing'; this.paused = false; this.active = true; this.busyAd = false;
    this.timeLeft = gen.config.timeLimit; this.elapsedSeconds = 0; this.lastHudSec = -1;
    this.fogRespawnTimer = 0; this.combo = 0; this.maxCombo = 0; this.comboDecay = 0;
    this.shakeMag = 0; this.rattleCooldown = 0; this.fireworkTimer = 0; this.matchCheckTimer = 0;
    this.boosterUsed = { shake: false, undo: false, reviveTray: false, reviveTime: false };

    this.resize();
    this.emitHud();
    if (gen.config.introModal) {
      this.setPaused(true);
      this.callbacks.onIntro?.(gen.config.introModal);
    } else if (gen.config.tipKey) {
      this.callbacks.onBanner?.(t(gen.config.tipKey));
      sdk.gameplayStart();
    } else {
      sdk.gameplayStart();
    }
  }

  getAliveCount() {
    return this.items.filter((it) => it.alive).length + this.tray.length;
  }

  /** @returns {HudSnapshot} */
  getHud() {
    return {
      level: this.level,
      targetPlanetId: this.config?.targetPlanetId ?? 'earth',
      sectorKey: this.config?.sectorKey ?? 'nebula',
      isBoss: Boolean(this.config?.isBoss),
      aliveItems: this.getAliveCount(),
      totalItems: this.config?.totalItems ?? this.items.length,
      timeLeft: Math.max(0, Math.ceil(this.timeLeft)),
      elapsedSeconds: Math.floor(this.elapsedSeconds),
      combo: this.combo, maxCombo: this.maxCombo,
      skillSlots: this.config?.skillSlots ?? ['mountain', 'hourglass', 'rocket'],
      skillCounts: { ...this.skillCounts },
      canUndo: this.tray.length > 0 && this.flights.length === 0 && !this.boosterUsed.undo && this.status === 'playing',
      status: this.status,
      boosterUsed: { ...this.boosterUsed },
    };
  }

  emitHud() { this.callbacks.onHudChange?.(this.getHud()); }

  /** @param {PlanetItem} target */
  isCoveredByUpperItem(target) {
    const tPos = this.getItemWorldPos(target);
    const baseR = this.getLayout().itemR;
    const tSz = target.sizeMult || 1;
    for (const other of this.items) {
      if (!other.alive || other.uid === target.uid) continue;
      if (other.layer <= target.layer) continue;
      const oPos = this.getItemWorldPos(other);
      const minDist = baseR * (tSz + (other.sizeMult || 1)) * 0.46;
      if (Math.hypot(oPos.x - tPos.x, oPos.y - tPos.y) < minDist) return true;
    }
    return false;
  }

  /** @param {PlanetItem} target */
  isCoveredByFog(target) {
    const tPos = this.getItemWorldPos(target);
    for (const fog of this.fogs) {
      if (!fog.active) continue;
      const fPos = this.getFogWorldPos(fog);
      if (Math.hypot(fPos.x - tPos.x, fPos.y - tPos.y) < fPos.r * 0.84) return true;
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
    this.pointerDown = true; this.pointerId = e.pointerId;
    this.downX = x; this.downY = y; this.isDragging = false;
    this.lastAngle = Math.atan2(y - p.cy, x - p.cx);
  }

  /** @param {PointerEvent} e */
  handlePointerMove(e) {
    if (this.paused || !this.pointerDown || e.pointerId !== this.pointerId) return;
    const { x, y } = this.getCanvasPoint(e);
    if (!this.isDragging && Math.hypot(x - this.downX, y - this.downY) > 8) this.isDragging = true;
    if (this.isDragging) {
      const p = this.getLayout().planet;
      const a = Math.atan2(y - p.cy, x - p.cx);
      let d = a - this.lastAngle;
      while (d > Math.PI) d -= Math.PI * 2;
      while (d < -Math.PI) d += Math.PI * 2;
      this.angle += d;
      this.spinVel = Math.max(-5, Math.min(5, d * 18));
      applyDragSwirl(this.items, d, this.activeMinLayer);
      this.lastAngle = a;
    }
  }

  /** @param {PointerEvent} e */
  handlePointerUp(e) {
    if (!this.pointerDown || e.pointerId !== this.pointerId) return;
    const wasDrag = this.isDragging;
    const { x, y } = this.getCanvasPoint(e);
    this.pointerDown = false; this.isDragging = false; this.pointerId = -1;
    if (!wasDrag && !this.paused && this.status === 'playing' && !this.busyAd) this.tryTapItem(x, y);
  }

  /** @param {PlanetItem} it */
  canGrabSingle(it) {
    if (it.layer < this.activeMinLayer) return { ok: false, reason: t('toastDeepLocked') };
    if (this.isCoveredByFog(it)) return { ok: false, reason: t('toastFogBlock') };
    if (it.mystery) return { ok: false, reason: t('toastBoxBlock') };
    if (it.frozen) return { ok: false, reason: t('toastIceBlock') };
    if (this.isCoveredByUpperItem(it)) return { ok: false, reason: t('toastCoverBlock') };
    return { ok: true, reason: '' };
  }

  /** @param {number} x @param {number} y */
  tryTapItem(x, y) {
    const baseR = this.getLayout().itemR;
    const candidates = this.items
      .filter((it) => it.alive && it.layer >= this.activeMinLayer - 1)
      .sort((a, b) => (b.layer - a.layer) || (b.uid - a.uid));
    for (const it of candidates) {
      const pos = this.getItemWorldPos(it);
      const hitR = baseR * (it.sizeMult || 1) * 1.15 * it.scale;
      if (Math.hypot(x - pos.x, y - pos.y) > hitR) continue;
      const check = this.canGrabSingle(it);
      if (!check.ok) {
        it.shakeTime = 0.25; audio.playBlocked(); this.callbacks.onToast?.(check.reason); return;
      }

      if (it.pairId > 0) {
        const partner = this.items.find((o) => o.alive && o.uid !== it.uid && o.pairId === it.pairId);
        if (partner) {
          if (this.tray.length + 2 > TRAY_CAPACITY) {
            it.shakeTime = 0.25; partner.shakeTime = 0.25;
            audio.playBlocked(); this.callbacks.onToast?.(t('toastChainFull')); return;
          }
          const pCheck = this.canGrabSingle(partner);
          if (!pCheck.ok) {
            it.shakeTime = 0.25; partner.shakeTime = 0.25;
            audio.playBlocked(); this.callbacks.onToast?.(t('toastChainBlock')); return;
          }
          it.pairId = 0; partner.pairId = 0;
          audio.playChainGrab(); vibrate(12);
          const pPos = this.getItemWorldPos(partner);
          this.spawnBurst((pos.x + pPos.x) / 2, (pos.y + pPos.y) / 2, '#ff9ef0', 18, 150);
          this.grabItemToTray(it); this.grabItemToTray(partner);
          return;
        }
      }

      this.grabItemToTray(it);
      return;
    }
  }

  /** @param {PlanetItem} item */
  grabItemToTray(item) {
    if (this.tray.length >= TRAY_CAPACITY) { item.shakeTime = 0.25; audio.playBlocked(); return; }
    const layout = this.getLayout();
    const src = this.getItemWorldPos(item);
    item.alive = false;

    let insertIdx = this.tray.length;
    for (let i = this.tray.length - 1; i >= 0; i--) {
      if (this.tray[i].itemId === item.itemId) { insertIdx = i + 1; break; }
    }
    this.tray.splice(insertIdx, 0, { uid: item.uid, itemId: item.itemId });
    const dst = layout.trayRects[insertIdx];

    audio.playGrab(); vibrate(8);
    this.flights.push({
      uid: item.uid, itemId: item.itemId,
      startX: src.x, startY: src.y, endX: dst.cx, endY: dst.cy,
      progress: 0, duration: 0.2,
      onArrive: () => { this.matchCheckTimer = 0.03; this.emitHud(); },
    });
    this.emitHud();
  }

  resolveTrayMatches() {
    if (this.flights.length > 0) return;
    /** @type {Map<ItemId, number[]>} */
    const groups = new Map();
    for (let i = 0; i < this.tray.length; i++) {
      const id = this.tray[i].itemId;
      const arr = groups.get(id) ?? [];
      arr.push(i); groups.set(id, arr);
    }

    let matchedAny = false;
    const layout = this.getLayout();
    for (const [itemId, indices] of groups.entries()) {
      if (indices.length < 3) continue;
      const remove = indices.slice(0, 3);
      const cx = remove.reduce((s, idx) => s + layout.trayRects[idx].cx, 0) / 3;
      const cy = remove.reduce((s, idx) => s + layout.trayRects[idx].cy, 0) / 3;
      for (let k = remove.length - 1; k >= 0; k--) this.tray.splice(remove[k], 1);

      const def = ITEM_MAP[itemId];
      const itemName = pickText(def.name, def.enName);
      this.combo++;
      if (this.combo > this.maxCombo) this.maxCombo = this.combo;
      this.comboDecay = 3.2;
      audio.playMatch(this.combo); vibrate(14);
      this.spawnBurst(cx, cy, def.bgTop, 18, 150);
      this.floatingTexts.push({
        x: cx, y: cy - 26,
        text: this.combo >= 2 ? t('floatMatch', { name: itemName, combo: this.combo }) : t('floatMatchOne', { name: itemName }),
        color: '#ffe066', life: 0, maxLife: 0.95,
      });

      const frozenOne = this.items.find((it) => it.alive && it.frozen && it.layer >= this.activeMinLayer)
        ?? this.items.find((it) => it.alive && it.frozen);
      if (frozenOne) {
        frozenOne.frozen = false;
        const fp = this.getItemWorldPos(frozenOne);
        this.spawnBurst(fp.x, fp.y, '#9beeff', 14, 130);
        audio.playIceCrack();
      }

      if (def.skill) {
        this.skillCounts[def.skill] = (this.skillCounts[def.skill] || 0) + 1;
        this.callbacks.onBanner?.(t('bannerSkillGot', { name: itemName, cnt: this.skillCounts[def.skill] }));
      }
      matchedAny = true;
      break;
    }

    if (matchedAny) { this.emitHud(); if (this.getAliveCount() > 0) this.matchCheckTimer = 0.08; }
    this.checkWinOrFull();
  }

  checkWinOrFull() {
    if (this.status !== 'playing' || this.flights.length > 0) return;
    if (this.getAliveCount() === 0) {
      this.status = 'won'; this.fireworkTimer = 0.05;
      const p = this.getLayout().planet;
      this.spawnBurst(p.cx, p.cy, '#ffe066', 36, 220);
      this.spawnBurst(p.cx, p.cy, '#58e2ff', 28, 190);
      audio.playWin(); vibrate(30); sdk.happytime(); sdk.gameplayStop();
      const hud = this.getHud();
      this.callbacks.onHudChange?.(hud); this.callbacks.onWin?.(hud);
      return;
    }
    if (this.tray.length >= TRAY_CAPACITY) {
      this.status = 'fail_full'; audio.playFail(); sdk.gameplayStop();
      const hud = this.getHud();
      this.callbacks.onHudChange?.(hud); this.callbacks.onFail?.(hud);
    }
  }

  /** @param {SkillKind} kind */
  useSkill(kind) {
    if (this.status !== 'playing' || this.paused || this.busyAd) return;
    const count = this.skillCounts[kind] || 0;
    if (count <= 0) {
      audio.playBlocked();
      const def = ITEM_MAP[kind];
      this.callbacks.onToast?.(t('toastNeedSkill', { name: pickText(def.name, def.enName) }));
      return;
    }
    this.skillCounts[kind] = count - 1;
    vibrate(20);
    executeSkillEffect(this, kind);
    this.emitHud();
  }

  /** @param {number} ax @param {number} ay @param {number} [strength] */
  applyPhoneShake(ax, ay, strength = 1) {
    if (!this.active || this.paused || this.status !== 'playing' || this.busyAd) return;
    const revealed = applyActiveShake(this.items, ax, ay, strength, this.activeMinLayer);
    if (revealed.length > 0) {
      audio.playBolt(); vibrate(18);
      for (const it of revealed) {
        const pos = this.getItemWorldPos(it);
        this.spawnBurst(pos.x, pos.y, '#c89eff', 14, 140);
      }
      this.callbacks.onToast?.(t('toastBoxPop', { n: revealed.length }));
    }
    this.shakeMag = Math.max(this.shakeMag, Math.min(4.2, strength * 2.0));
    if (this.rattleCooldown <= 0) { audio.playRattle(); this.rattleCooldown = 0.28; }
  }

  async useShake() {
    if (this.boosterUsed.shake) { this.callbacks.onToast?.(t('toastShakeUsed')); return false; }
    if (this.status !== 'playing' || this.busyAd) return false;
    this.busyAd = true;
    const ok = await sdk.requestAd('rewarded', t('shakeName'));
    this.busyAd = false;
    if (!ok) return false;
    this.boosterUsed.shake = true; this.shakeMag = 8; audio.playShake();
    const alive = this.items.filter((it) => it.alive && it.layer >= this.activeMinLayer);
    alive.forEach((it, i) => {
      const a = i * 2.39996 + Math.random() * 0.6;
      const r = Math.min(0.75, 0.16 + Math.sqrt((i + 0.5) / Math.max(1, alive.length)) * 0.58);
      it.x = Math.cos(a) * r; it.y = Math.sin(a) * r;
      it.vx = (Math.random() - 0.5) * 1.2; it.vy = -0.35 + (Math.random() - 0.5) * 0.8;
      if (it.mystery) { it.mystery = false; it.shakeHits = 2; }
    });
    this.callbacks.onToast?.(t('toastShakeDone'));
    this.emitHud(); return true;
  }

  async useUndo() {
    if (this.boosterUsed.undo) { this.callbacks.onToast?.(t('toastUndoUsed')); return false; }
    if (this.status !== 'playing' || this.busyAd || this.tray.length === 0 || this.flights.length > 0) {
      this.callbacks.onToast?.(t('toastUndoNone')); return false;
    }
    this.busyAd = true;
    const ok = await sdk.requestAd('rewarded', t('undoName'));
    this.busyAd = false;
    if (!ok) return false;
    this.boosterUsed.undo = true;
    const popped = this.tray.pop();
    if (popped) {
      const target = this.items.find((it) => it.uid === popped.uid);
      if (target) {
        target.alive = true;
        target.layer = Math.max(this.activeMinLayer, ...this.items.filter((x) => x.alive).map((x) => x.layer));
      }
    }
    audio.playTap(); this.callbacks.onToast?.(t('toastUndoDone'));
    this.emitHud(); return true;
  }

  async reviveClearThree() {
    if (this.boosterUsed.reviveTray || this.busyAd) return false;
    this.busyAd = true;
    const ok = await sdk.requestAd('rewarded', t('reviveTray'));
    this.busyAd = false;
    if (!ok) return false;
    this.boosterUsed.reviveTray = true;
    let moved = 0;
    const maxL = Math.max(this.activeMinLayer, ...this.items.filter((x) => x.alive).map((x) => x.layer));
    while (moved < 3 && this.tray.length > 0) {
      const popped = this.tray.pop();
      if (!popped) break;
      const it = this.items.find((x) => x.uid === popped.uid);
      if (it) {
        it.alive = true; it.layer = maxL;
        const a = Math.random() * Math.PI * 2;
        it.x = Math.cos(a) * 0.45; it.y = Math.sin(a) * 0.45; it.vx = 0; it.vy = -0.2;
      }
      moved++;
    }
    this.status = 'playing'; audio.playShake(); sdk.gameplayStart();
    this.callbacks.onToast?.(t('toastReviveTray', { n: moved }));
    this.emitHud(); return true;
  }

  async reviveAddTime() {
    if (this.boosterUsed.reviveTime || this.busyAd) return false;
    this.busyAd = true;
    const ok = await sdk.requestAd('rewarded', t('reviveTime'));
    this.busyAd = false;
    if (!ok) return false;
    this.boosterUsed.reviveTime = true; this.timeLeft = 30;
    this.status = 'playing'; audio.playTimeBonus(); sdk.gameplayStart();
    this.callbacks.onToast?.(t('toastReviveTime'));
    this.emitHud(); return true;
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
      if (this.active) { this.update(dt); renderFrame(this.ctx, this); }
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  /** @param {number} dt */
  update(dt) {
    if (this.paused) return;
    this.time += dt;
    this.rattleCooldown = Math.max(0, this.rattleCooldown - dt);

    if (this.status === 'playing') {
      this.elapsedSeconds += dt;
      this.timeLeft = Math.max(0, this.timeLeft - dt);
      if (this.timeLeft <= 0) {
        this.status = 'fail_time'; audio.playFail(); sdk.gameplayStop();
        const hud = this.getHud();
        this.callbacks.onHudChange?.(hud); this.callbacks.onFail?.(hud);
      }
      const curSec = Math.ceil(this.timeLeft);
      if (curSec !== this.lastHudSec) { this.lastHudSec = curSec; this.emitHud(); }

      if (this.config && this.config.fogCount > 0 && this.fogRespawnTimer > 0) {
        this.fogRespawnTimer -= dt;
        if (this.fogRespawnTimer <= 0) {
          const inactive = this.fogs.find((f) => !f.active);
          if (inactive && this.items.filter((it) => it.alive).length > 8) {
            inactive.active = true;
            const a = Math.random() * Math.PI * 2;
            inactive.lx = Math.cos(a) * 0.36; inactive.ly = Math.sin(a) * 0.36;
            this.callbacks.onBanner?.(t('bannerFogBack'));
          }
          this.fogRespawnTimer = this.config.fogRespawnSec;
        }
      }
    }

    const baseSpin = this.config?.spinSpeed ?? 0.095;
    if (!this.isDragging) {
      this.spinVel += (baseSpin - this.spinVel) * Math.min(1, dt * 2.0);
      this.angle += this.spinVel * dt;
    }

    const phys = stepTumblerPhysics(this.items, dt, this.spinVel, this.activeMinLayer, this.tiltGx, this.tiltGy);
    if (phys.newlyUnlockedCount > 0) audio.playTap();
    this.activeMinLayer = phys.activeMin;

    if (this.shakeMag > 0.1) this.shakeMag *= Math.pow(0.001, dt);
    else this.shakeMag = 0;
    if (this.comboDecay > 0) { this.comboDecay -= dt; if (this.comboDecay <= 0) this.combo = 0; }

    for (let i = this.flights.length - 1; i >= 0; i--) {
      const f = this.flights[i]; f.progress += dt / f.duration;
      if (f.progress >= 1) { this.flights.splice(i, 1); f.onArrive(); }
    }

    if (this.matchCheckTimer > 0) {
      this.matchCheckTimer -= dt;
      if (this.matchCheckTimer <= 0) this.resolveTrayMatches();
    } else if (this.status === 'playing' && this.flights.length === 0 && this.getAliveCount() === 0) {
      this.checkWinOrFull();
    }

    if (this.skillAnim) { this.skillAnim.timer -= dt; if (this.skillAnim.timer <= 0) this.skillAnim = null; }

    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const sw = this.shockwaves[i]; sw.life += dt;
      if (sw.life >= sw.maxLife) this.shockwaves.splice(i, 1);
      else sw.r = sw.maxR * easeOutCubic(sw.life / sw.maxLife);
    }
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i]; pt.life += dt;
      if (pt.life >= pt.maxLife) { this.particles.splice(i, 1); continue; }
      pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.vx *= 0.93; pt.vy = pt.vy * 0.93 + 28 * dt;
    }
    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i]; ft.life += dt; ft.y -= 34 * dt;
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
}
