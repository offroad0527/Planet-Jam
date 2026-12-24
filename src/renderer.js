// @ts-check
/**
 * 纯渲染模块（星控消消乐 · Planet Jam v5.0.0）
 * - 方案 A 视野：仅绘制活跃层 + 正下方 1 层衬底（更深层隐藏在星球内部逐批冒出）
 * - 真实大/中/小实体比例渲染（it.sizeMult）
 * - 盲盒 '?' 随盒自然旋转（按玩家确认不固定角度）
 * - 全双语 Canvas 文本
 */

import { ITEM_MAP, PLANET_MAP } from './planets.js?v=5.0.0';
import { getItemSprite } from './itemSprites.js?v=5.0.0';
import { t } from './i18n.js?v=5.0.0';

/** @typedef {import('./planets.js').ItemId} ItemId */
/** @typedef {import('./levelGen.js').PlanetItem} PlanetItem */

/**
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} x @param {number} y @param {number} w @param {number} h @param {number} r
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

/** @param {number} tVal */
function easeInOutQuad(tVal) {
  return tVal < 0.5 ? 2 * tVal * tVal : 1 - Math.pow(-2 * tVal + 2, 2) / 2;
}

/** @param {CanvasRenderingContext2D} ctx @param {any} game */
export function renderFrame(ctx, game) {
  ctx.save();
  ctx.scale(game.dpr, game.dpr);
  if (game.shakeMag > 0.2) {
    ctx.translate((Math.random() - 0.5) * game.shakeMag * 2, (Math.random() - 0.5) * game.shakeMag * 2);
  }
  renderStarfield(ctx, game);
  const layout = game.getLayout();
  renderPlanetStage(ctx, game, layout);
  renderTray(ctx, game, layout);
  renderEffects(ctx, game);
  renderFlights(ctx, game, layout);
  renderSkillAnim(ctx, game);
  renderFloatingTexts(ctx, game);
  ctx.restore();
}

/** @param {CanvasRenderingContext2D} ctx @param {any} game */
function renderStarfield(ctx, game) {
  ctx.clearRect(0, 0, game.width, game.height);
  for (const st of game.stars) {
    const a = st.a * (0.5 + 0.5 * Math.sin(game.time * st.sp + st.x * 18));
    ctx.fillStyle = `rgba(220, 238, 255, ${a.toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(st.x * game.width, st.y * game.height, st.r, 0, Math.PI * 2);
    ctx.fill();
  }
}

/**
 * @param {CanvasRenderingContext2D} ctx @param {any} game @param {ItemId} itemId
 * @param {number} cx @param {number} cy @param {number} r @param {number} rot
 * @param {boolean} dimmed @param {boolean} frozen @param {boolean} mystery
 * @param {number} shakeHits @param {boolean} previewLayer
 */
function drawItemToken(ctx, game, itemId, cx, cy, r, rot, dimmed, frozen = false, mystery = false, shakeHits = 0, previewLayer = false) {
  const img = game.getItemImg(itemId);
  const hasImg = img.complete && img.naturalWidth > 0;
  const isSkill = Boolean(ITEM_MAP[itemId]?.skill);
  const sz = hasImg ? r * 2.62 : r * 2.42;

  ctx.save();
  ctx.translate(cx, cy);

  if (!previewLayer && !dimmed && !mystery && isSkill) {
    const pulse = 0.72 + 0.28 * Math.sin(game.time * 4.5 + cx * 0.04);
    const glow = ctx.createRadialGradient(0, 0, r * 0.3, 0, 0, r * 1.48);
    glow.addColorStop(0, `rgba(255, 224, 112, ${(0.5 * pulse).toFixed(3)})`);
    glow.addColorStop(1, 'rgba(255, 210, 80, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.48, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = previewLayer ? 'rgba(0,0,0,0.16)' : dimmed ? 'rgba(0,0,0,0.2)' : 'rgba(0,0,0,0.34)';
  ctx.beginPath();
  ctx.ellipse(2.2, 4.2, r * 0.88, r * 0.62, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.rotate(rot);

  if (mystery) {
    ctx.globalAlpha = previewLayer ? 0.48 : dimmed ? 0.74 : 1;
    const rad = r * 1.04;
    const mg = ctx.createRadialGradient(-rad * 0.3, -rad * 0.35, rad * 0.1, 0, 0, rad * 1.15);
    mg.addColorStop(0, '#8d5cff');
    mg.addColorStop(0.65, '#46228e');
    mg.addColorStop(1, '#200f48');
    roundRectPath(ctx, -rad, -rad, rad * 2, rad * 2, rad * 0.42);
    ctx.fillStyle = mg;
    ctx.fill();
    ctx.strokeStyle = shakeHits >= 1 ? '#ffd878' : 'rgba(214, 180, 255, 0.88)';
    ctx.lineWidth = shakeHits >= 1 ? 2.4 : 1.7;
    ctx.stroke();

    if (shakeHits >= 1) {
      ctx.strokeStyle = 'rgba(255, 232, 130, 0.92)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-rad * 0.55, -rad * 0.7);
      ctx.lineTo(-rad * 0.1, -rad * 0.15);
      ctx.lineTo(rad * 0.3, -rad * 0.38);
      ctx.moveTo(-rad * 0.1, -rad * 0.15);
      ctx.lineTo(rad * 0.2, rad * 0.45);
      ctx.stroke();
    }

    ctx.fillStyle = '#fff0ff';
    ctx.font = `900 ${Math.round(r * 1.24)}px system-ui, -apple-system, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = 'rgba(190, 120, 255, 0.9)';
    ctx.shadowBlur = 7;
    ctx.fillText('?', 0, 1);
    ctx.restore();
    return;
  }

  if (previewLayer) ctx.globalAlpha = 0.46;
  else if (dimmed) ctx.globalAlpha = 0.68;

  if (hasImg) ctx.drawImage(img, -sz / 2, -sz / 2, sz, sz);
  else ctx.drawImage(getItemSprite(itemId), -sz / 2, -sz / 2, sz, sz);

  if (frozen) {
    ctx.globalAlpha = previewLayer ? 0.45 : 0.92;
    const ir = r * 1.1;
    const ig = ctx.createLinearGradient(-ir, -ir, ir, ir);
    ig.addColorStop(0, 'rgba(220, 248, 255, 0.72)');
    ig.addColorStop(0.5, 'rgba(110, 212, 255, 0.42)');
    ig.addColorStop(1, 'rgba(56, 152, 232, 0.68)');
    roundRectPath(ctx, -ir, -ir, ir * 2, ir * 2, ir * 0.36);
    ctx.fillStyle = ig;
    ctx.fill();
    ctx.strokeStyle = 'rgba(235, 252, 255, 0.92)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.75)';
    ctx.lineWidth = 2.1;
    ctx.beginPath();
    ctx.moveTo(-ir * 0.55, -ir * 0.12);
    ctx.lineTo(-ir * 0.08, -ir * 0.6);
    ctx.moveTo(-ir * 0.42, ir * 0.32);
    ctx.lineTo(ir * 0.32, -ir * 0.42);
    ctx.stroke();
  }
  ctx.restore();
}

/** @param {CanvasRenderingContext2D} ctx @param {any} game @param {any} layout */
function renderPlanetStage(ctx, game, layout) {
  const p = layout.planet;
  const pid = game.config?.targetPlanetId ?? 'earth';
  const pDef = PLANET_MAP[pid];

  const halo = ctx.createRadialGradient(p.cx, p.cy, p.r * 0.65, p.cx, p.cy, p.r * 1.24);
  halo.addColorStop(0, pDef.glow);
  halo.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(p.cx, p.cy, p.r * 1.24, 0, Math.PI * 2);
  ctx.fill();

  const img = game.getPlanetImg(pid);
  ctx.save();
  ctx.beginPath();
  ctx.arc(p.cx, p.cy, p.r, 0, Math.PI * 2);
  ctx.clip();
  ctx.translate(p.cx, p.cy);
  ctx.rotate(game.angle);
  if (img.complete && img.naturalWidth > 0) {
    const sz = p.r * 2.55;
    ctx.drawImage(img, -sz / 2, -sz / 2, sz, sz);
  } else {
    ctx.fillStyle = '#1f4e9e';
    ctx.fillRect(-p.r, -p.r, p.r * 2, p.r * 2);
  }
  ctx.restore();

  const rimShade = ctx.createRadialGradient(p.cx, p.cy, p.r * 0.68, p.cx, p.cy, p.r);
  rimShade.addColorStop(0, 'rgba(0,0,0,0)');
  rimShade.addColorStop(1, 'rgba(4, 8, 28, 0.44)');
  ctx.fillStyle = rimShade;
  ctx.beginPath();
  ctx.arc(p.cx, p.cy, p.r, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = 'rgba(180, 224, 255, 0.44)';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(p.cx, p.cy, p.r, 0, Math.PI * 2);
  ctx.stroke();

  // 方案 A：仅渲染活跃层 + 正下方 1 层衬底（更深层隐藏待逐批冒出！）
  /** @type {PlanetItem[]} */
  const visible = game.items
    .filter((/** @type {PlanetItem} */ it) => it.alive && it.layer >= game.activeMinLayer - 1)
    .sort((/** @type {PlanetItem} */ a, /** @type {PlanetItem} */ b) => (a.layer - b.layer) || (a.uid - b.uid));

  /** @type {Map<number, PlanetItem[]>} */
  const pairGroups = new Map();
  for (const it of visible) {
    if (it.pairId > 0) {
      const arr = pairGroups.get(it.pairId) ?? [];
      arr.push(it);
      pairGroups.set(it.pairId, arr);
    }
  }
  for (const pair of pairGroups.values()) {
    if (pair.length < 2) continue;
    const aPos = game.getItemWorldPos(pair[0]);
    const bPos = game.getItemWorldPos(pair[1]);
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 118, 222, 0.85)';
    ctx.lineWidth = 5;
    ctx.setLineDash([8, 5]);
    ctx.lineDashOffset = -game.time * 24;
    ctx.beginPath();
    ctx.moveTo(aPos.x, aPos.y);
    ctx.lineTo(bPos.x, bPos.y);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 240, 255, 0.92)';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.setLineDash([]);
    const mx = (aPos.x + bPos.x) / 2;
    const my = (aPos.y + bPos.y) / 2;
    ctx.fillStyle = '#3a1458';
    ctx.strokeStyle = '#ff9ef0';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(mx, my, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fff0ff';
    ctx.beginPath();
    ctx.arc(mx, my, 2.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  for (const it of visible) {
    const pos = game.getItemWorldPos(it);
    const shakeX = it.shakeTime > 0 ? Math.sin(it.shakeTime * 55) * 4.5 : 0;
    const previewLayer = it.layer < game.activeMinLayer;
    const covered = !previewLayer && game.isCoveredByUpperItem(it);
    const popScale = it.unlockPop > 0 ? 1 + Math.sin(it.unlockPop * Math.PI) * 0.2 : 1;
    const depthScale = previewLayer ? 0.88 : 1;
    const sizeMult = it.sizeMult || 1;
    drawItemToken(
      ctx, game, it.itemId, pos.x + shakeX, pos.y,
      layout.itemR * sizeMult * it.scale * depthScale * popScale,
      it.rot, covered, it.frozen, it.mystery, it.shakeHits, previewLayer
    );
  }

  for (const fog of game.fogs) {
    if (!fog.active) continue;
    const fp = game.getFogWorldPos(fog);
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
      const a = game.time * (0.45 + k * 0.12) + fog.driftPhase + (k * Math.PI) / 2;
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
      const sa = fog.driftPhase + s * 1.256 + game.time * 0.3;
      const sd = fp.r * (0.22 + (s % 3) * 0.18);
      const twinkle = 0.4 + 0.6 * Math.sin(game.time * 3.8 + s * 2.1);
      ctx.fillStyle = `rgba(248, 236, 255, ${twinkle.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(fp.x + Math.cos(sa) * sd, fp.y + Math.sin(sa) * sd, 1.4 + (s % 2) * 0.8, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = 'rgba(245, 234, 255, 0.88)';
    ctx.font = '700 12px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = 'rgba(24, 10, 56, 0.8)';
    ctx.shadowBlur = 5;
    ctx.fillText(t('fogLabel'), fp.x, fp.y);
    ctx.restore();
  }
}

/** @param {CanvasRenderingContext2D} ctx @param {any} game @param {any} layout */
function renderTray(ctx, game, layout) {
  const tp = layout.trayPanel;
  ctx.save();
  roundRectPath(ctx, tp.x, tp.y, tp.w, tp.h, 16);
  ctx.fillStyle = 'rgba(14, 20, 48, 0.82)';
  ctx.fill();
  const warn = game.tray.length >= 6;
  const pulse = warn ? 0.55 + 0.45 * Math.sin(game.time * 9) : 0;
  ctx.strokeStyle = warn ? `rgba(255, 92, 122, ${(0.55 + 0.45 * pulse).toFixed(3)})` : 'rgba(130, 190, 255, 0.28)';
  ctx.lineWidth = warn ? 2.4 : 1.2;
  ctx.stroke();

  ctx.fillStyle = warn ? 'rgba(255, 190, 200, 0.92)' : 'rgba(192, 220, 255, 0.72)';
  ctx.font = '600 9.5px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(t('trayHeader', { cur: game.tray.length, cap: game.trayCapacity }), tp.x + 12, tp.y + 12);
  ctx.restore();

  for (let i = 0; i < game.trayCapacity; i++) {
    const r = layout.trayRects[i];
    ctx.save();
    roundRectPath(ctx, r.x, r.y, r.w, r.h, 11);
    ctx.fillStyle = 'rgba(8, 12, 30, 0.65)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.14)';
    ctx.lineWidth = 1.1;
    ctx.stroke();
    ctx.restore();

    const slot = game.tray[i];
    if (!slot) continue;
    if (game.flights.some((/** @type {any} */ f) => f.uid === slot.uid)) continue;
    drawItemToken(ctx, game, slot.itemId, r.cx, r.cy, Math.min(r.w, r.h) * 0.42, 0, false);
  }
}

/** @param {CanvasRenderingContext2D} ctx @param {any} game @param {any} layout */
function renderFlights(ctx, game, layout) {
  for (const f of game.flights) {
    const p = easeInOutQuad(Math.min(1, f.progress));
    const x = f.startX + (f.endX - f.startX) * p;
    const y = f.startY + (f.endY - f.startY) * p - Math.sin(p * Math.PI) * 34;
    drawItemToken(ctx, game, f.itemId, x, y, layout.itemR * 1.02, 0, false);
  }
}

/** @param {CanvasRenderingContext2D} ctx @param {any} game */
function renderSkillAnim(ctx, game) {
  const anim = game.skillAnim;
  if (!anim) return;
  const p = 1 - Math.max(0, anim.timer / anim.maxTimer);
  const alpha = p < 0.7 ? 1 : Math.max(0, 1 - (p - 0.7) / 0.3);
  const scale = anim.kind === 'mountain'
    ? (p < 0.4 ? 2.6 - p * 3.4 : 1.24 - (p - 0.4) * 0.6)
    : (0.7 + p * 1.5);
  const img = game.getItemImg(anim.kind);
  const drawTarget = img.complete && img.naturalWidth > 0 ? img : getItemSprite('mountain');
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(anim.x, anim.y);
  ctx.scale(scale, scale);
  ctx.drawImage(drawTarget, -68, -68, 136, 136);
  ctx.restore();
}

/** @param {CanvasRenderingContext2D} ctx @param {any} game */
function renderEffects(ctx, game) {
  for (const sw of game.shockwaves) {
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
  for (const pt of game.particles) {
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

/** @param {CanvasRenderingContext2D} ctx @param {any} game */
function renderFloatingTexts(ctx, game) {
  for (const ft of game.floatingTexts) {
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
