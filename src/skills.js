// @ts-check
/**
 * 5 大主动技能执行器（星控消消乐 · Planet Jam v5.0.0 — 全双语）
 */

import * as audio from './audio.js?v=5.0.0';
import { ITEM_MAP } from './planets.js?v=5.0.0';
import { applyActiveShake } from './physics.js?v=5.0.0';
import { pickText, t } from './i18n.js?v=5.0.0';

/** @typedef {import('./planets.js').ItemId} ItemId */
/** @typedef {import('./planets.js').SkillKind} SkillKind */

/**
 * 执行指定主动技能
 * @param {any} game PlanetJamGame 实例
 * @param {SkillKind} skill
 */
export function executeSkillEffect(game, skill) {
  const p = game.getLayout().planet;

  if (skill === 'mountain') {
    game.skillAnim = { kind: 'mountain', timer: 0.52, maxTimer: 0.52, x: p.cx, y: p.cy };
    audio.playMountainSmash();
    game.shakeMag = 9;
    let cleared = 0;
    for (const fog of game.fogs) {
      if (fog.active) {
        const fp = game.getFogWorldPos(fog);
        fog.active = false;
        game.spawnBurst(fp.x, fp.y, '#e8d4ff', 24, 180);
        cleared++;
      }
    }
    if (game.config && game.config.fogCount > 0) game.fogRespawnTimer = game.config.fogRespawnSec;
    applyActiveShake(game.items, (Math.random() - 0.5) * 4, -2.5, 1.5, game.activeMinLayer);
    game.shockwaves.push({ x: p.cx, y: p.cy, r: 16, maxR: p.r * 1.15, color: '#ffe066', life: 0, maxLife: 0.55 });
    game.floatingTexts.push({
      x: p.cx, y: p.cy - 20,
      text: cleared > 0 ? t('floatFogClear', { n: cleared }) : t('floatFogJolt'),
      color: '#ffe899', life: 0, maxLife: 1.35,
    });
    game.callbacks.onBanner?.(cleared > 0 ? t('bannerFogSmash') : t('bannerFogJolt'));
    return;
  }

  if (skill === 'fireball') {
    game.skillAnim = { kind: 'fireball', timer: 0.55, maxTimer: 0.55, x: p.cx, y: p.cy };
    audio.playFireball();
    game.shakeMag = 8;
    let melted = 0;
    for (const it of game.items) {
      if (it.alive && it.frozen) {
        it.frozen = false;
        const pos = game.getItemWorldPos(it);
        game.spawnBurst(pos.x, pos.y, '#7ee8ff', 14, 135);
        game.spawnBurst(pos.x, pos.y, '#ff9a42', 10, 120);
        melted++;
      }
    }
    game.shockwaves.push({ x: p.cx, y: p.cy, r: 14, maxR: p.r * 1.12, color: '#ff8a38', life: 0, maxLife: 0.5 });
    game.floatingTexts.push({
      x: p.cx, y: p.cy - 20,
      text: melted > 0 ? t('floatIceMelt', { n: melted }) : t('floatIceNone'),
      color: '#ffc670', life: 0, maxLife: 1.35,
    });
    game.callbacks.onBanner?.(melted > 0 ? t('bannerIceMelt', { n: melted }) : t('bannerIceNone'));
    return;
  }

  if (skill === 'bolt') {
    game.skillAnim = { kind: 'bolt', timer: 0.48, maxTimer: 0.48, x: p.cx, y: p.cy };
    audio.playBolt();
    game.shakeMag = 7;
    let revealed = 0;
    let cutPairs = 0;
    const seenPairs = new Set();
    for (const it of game.items) {
      if (!it.alive) continue;
      if (it.mystery) {
        it.mystery = false;
        it.shakeHits = 2;
        const pos = game.getItemWorldPos(it);
        game.spawnBurst(pos.x, pos.y, '#88f4ff', 14, 145);
        revealed++;
      }
      if (it.pairId > 0) {
        if (!seenPairs.has(it.pairId)) { seenPairs.add(it.pairId); cutPairs++; }
        it.pairId = 0;
        const pos = game.getItemWorldPos(it);
        game.spawnBurst(pos.x, pos.y, '#d088ff', 10, 120);
      }
    }
    game.shockwaves.push({ x: p.cx, y: p.cy, r: 12, maxR: p.r * 1.15, color: '#68eeff', life: 0, maxLife: 0.45 });
    const parts = [];
    if (revealed > 0) parts.push(t('boltReveal', { n: revealed }));
    if (cutPairs > 0) parts.push(t('boltCut', { n: cutPairs }));
    const msg = parts.length > 0 ? parts.join(' + ') + '!' : t('boltEmpty');
    game.floatingTexts.push({ x: p.cx, y: p.cy - 20, text: msg, color: '#a8f6ff', life: 0, maxLife: 1.35 });
    game.callbacks.onBanner?.(t('bannerBoltMix', { msg }));
    return;
  }

  if (skill === 'hourglass') {
    game.timeLeft += 30;
    audio.playTimeBonus();
    game.shockwaves.push({ x: p.cx, y: p.cy, r: 12, maxR: p.r * 0.9, color: '#ffe066', life: 0, maxLife: 0.45 });
    game.spawnBurst(p.cx, p.cy, '#ffe066', 24, 175);
    game.floatingTexts.push({ x: p.cx, y: p.cy - 30, text: t('floatTimePlus'), color: '#ffe066', life: 0, maxLife: 1.3 });
    game.callbacks.onBanner?.(t('bannerTimePlus'));
    return;
  }

  if (skill === 'rocket') {
    audio.playRocket();
    /** @type {ItemId | null} */
    let targetId = null;
    if (game.tray.length > 0) {
      targetId = game.tray[0].itemId;
    } else {
      const alive = game.items.find((/** @type {any} */ it) => it.alive && it.pairId === 0);
      const fallback = game.items.find((/** @type {any} */ it) => it.alive);
      targetId = (alive ?? fallback)?.itemId ?? null;
    }
    if (!targetId) return;

    let need = 3;
    for (let i = game.tray.length - 1; i >= 0 && need > 0; i--) {
      if (game.tray[i].itemId === targetId) {
        const tr = game.getLayout().trayRects[i];
        game.spawnBurst(tr.cx, tr.cy, '#58e2ff', 14, 130);
        game.tray.splice(i, 1);
        need--;
      }
    }
    for (const it of game.items) {
      if (need <= 0) break;
      if (it.alive && it.itemId === targetId) {
        if (it.pairId > 0) {
          const pid = it.pairId;
          it.pairId = 0;
          for (const o of game.items) { if (o.pairId === pid) o.pairId = 0; }
        }
        it.alive = false;
        it.frozen = false;
        it.mystery = false;
        const pos = game.getItemWorldPos(it);
        game.spawnBurst(pos.x, pos.y, '#58e2ff', 16, 150);
        need--;
      }
    }
    const def = ITEM_MAP[targetId];
    game.shockwaves.push({ x: p.cx, y: p.cy, r: 10, maxR: p.r, color: '#58e2ff', life: 0, maxLife: 0.45 });
    game.floatingTexts.push({ x: p.cx, y: p.cy - 20, text: t('floatRocket', { name: pickText(def.name, def.enName) }), color: '#9beeff', life: 0, maxLife: 1.2 });
    game.matchCheckTimer = 0.05;
    game.emitHud();
  }
}
