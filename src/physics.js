// @ts-check
/**
 * 方案 A 活跃层 + 实体质量/体积碰撞 + 手机真实倾斜重力物理（星控消消乐 · Planet Jam v5.0.0）
 * - 更深未解锁层隐藏在星球内部，仅活跃层与正下方 1 层衬底随星球优雅慢转
 * - 按大(1.28×,m=1.6)/中(1.02×,m=1.0)/小(0.78×,m=0.58) 真实比例区分碰撞体积与晃动惯性
 */

/** @typedef {import('./levelGen.js').PlanetItem} PlanetItem */

/**
 * 计算当前最底活跃解锁层索引
 * @param {PlanetItem[]} items
 * @returns {number}
 */
export function getActiveMinLayer(items) {
  let maxLayer = 0;
  let found = false;
  for (const it of items) {
    if (!it.alive) continue;
    if (!found || it.layer > maxLayer) {
      maxLayer = it.layer;
      found = true;
    }
  }
  if (!found || maxLayer <= 1) return 0;

  let topCount = 0;
  for (const it of items) {
    if (it.alive && it.layer === maxLayer) topCount++;
  }
  return topCount <= 10 ? Math.max(0, maxLayer - 2) : Math.max(0, maxLayer - 1);
}

/**
 * 步进滚筒 + 倾斜重力物理
 * @param {PlanetItem[]} items
 * @param {number} dt
 * @param {number} spinVel
 * @param {number} prevActiveMin
 * @param {number} [tiltGx] 归一化手机 X 倾斜重力 (-1..1)
 * @param {number} [tiltGy] 归一化手机 Y 倾斜重力 (-1..1)
 * @returns {{ activeMin: number; newlyUnlockedCount: number }}
 */
export function stepTumblerPhysics(items, dt, spinVel, prevActiveMin, tiltGx = 0, tiltGy = 0) {
  const activeMin = getActiveMinLayer(items);
  let newlyUnlockedCount = 0;

  if (activeMin < prevActiveMin) {
    for (const it of items) {
      if (!it.alive) continue;
      if (it.layer >= activeMin && it.layer < prevActiveMin) {
        it.unlockPop = 1.0;
        const d = Math.max(0.05, Math.hypot(it.x, it.y));
        const invM = 1 / Math.sqrt(it.mass || 1);
        it.vx += ((it.x / d) * 0.24 + (Math.random() - 0.5) * 0.14) * invM;
        it.vy += ((it.y / d) * 0.24 - 0.08) * invM;
        newlyUnlockedCount++;
      }
    }
  }

  /** @type {PlanetItem[]} */
  const active = [];
  const dB = spinVel * dt;
  const cosB = Math.cos(dB);
  const sinB = Math.sin(dB);
  const dA = spinVel * 0.85 * dt;
  const cosA = Math.cos(dA);
  const sinA = Math.sin(dA);

  for (const it of items) {
    if (!it.alive) continue;
    if (it.shakeTime > 0) it.shakeTime = Math.max(0, it.shakeTime - dt);
    if (it.unlockPop > 0) it.unlockPop = Math.max(0, it.unlockPop - dt * 3.2);

    if (it.layer < activeMin) {
      // 衬底与隐藏层：随星球 1:1 缓慢公转待命，不参与碰撞与重力
      const rx = it.x * cosB - it.y * sinB;
      const ry = it.x * sinB + it.y * cosB;
      it.x = rx;
      it.y = ry;
      it.rot += dB * 0.55;
      it.vx = 0;
      it.vy = 0;
      it.vRot = 0;
      continue;
    }
    active.push(it);
  }

  const damp = Math.pow(0.18, dt);
  const baseGx = tiltGx * 0.55;
  const baseGy = 0.16 + tiltGy * 0.55;

  for (const it of active) {
    const mass = it.mass || 1;
    const sz = it.sizeMult || 1;
    const agi = 0.8 + 0.25 / mass; // 小件更轻快，大件更沉稳

    // 1. 跟随缓慢自转的星球
    const rx = it.x * cosA - it.y * sinA;
    const ry = it.x * sinA + it.y * cosA;
    it.x = rx;
    it.y = ry;
    it.rot += dA * 0.45;

    // 2. 真实倾斜重力
    it.vx += baseGx * agi * dt;
    it.vy += baseGy * agi * dt;

    it.x += it.vx * dt;
    it.y += it.vy * dt;
    it.rot += it.vRot * dt;

    it.vx *= damp;
    it.vy *= damp;
    it.vRot *= damp;

    if (Math.abs(it.vx) < 0.004) it.vx = 0;
    if (Math.abs(it.vy) < 0.004) it.vy = 0;
    if (Math.abs(it.vRot) < 0.015) it.vRot = 0;

    // 3. 球碗边缘按实体大小反弹
    const maxR = Math.max(0.55, 0.82 - sz * 0.055);
    const dist = Math.hypot(it.x, it.y);
    if (dist > maxR) {
      const nx = it.x / dist;
      const ny = it.y / dist;
      it.x = nx * maxR;
      it.y = ny * maxR;
      const vn = it.vx * nx + it.vy * ny;
      if (vn > 0) {
        it.vx -= 1.42 * vn * nx;
        it.vy -= 1.42 * vn * ny;
      }
      const vt = -it.vx * ny + it.vy * nx;
      it.vRot += vt * 0.72 * dt;
    }
  }

  // 4. 按大/中/小真实半径与质量加权的柔和碰撞
  const baseSep = active.length >= 44 ? 0.082 : 0.095;
  for (let i = 0; i < active.length; i++) {
    const a = active[i];
    const aSz = a.sizeMult || 1;
    const aM = a.mass || 1;
    for (let j = i + 1; j < active.length; j++) {
      const b = active[j];
      const bSz = b.sizeMult || 1;
      const bM = b.mass || 1;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const minSep = (aSz + bSz) * baseSep;
      const d = Math.hypot(dx, dy);
      if (d > 0.0001 && d < minSep) {
        const push = (minSep - d) * 0.34;
        const totM = aM + bM;
        const wA = bM / totM;
        const wB = aM / totM;
        const nx = dx / d;
        const ny = dy / d;
        a.x -= nx * push * wA;
        a.y -= ny * push * wA;
        b.x += nx * push * wB;
        b.y += ny * push * wB;
        const dvx = (b.vx - a.vx) * 0.2;
        const dvy = (b.vy - a.vy) * 0.2;
        a.vx += dvx * wA;
        a.vy += dvy * wA;
        b.vx -= dvx * wB;
        b.vy -= dvy * wB;
      }
    }
  }

  return { activeMin, newlyUnlockedCount };
}

/**
 * 鼠标/手指拖拽旋转星球时，带起活跃层顺滑旋转与滚落
 * @param {PlanetItem[]} items
 * @param {number} deltaAngle
 * @param {number} activeMin
 */
export function applyDragSwirl(items, deltaAngle, activeMin) {
  const clamped = Math.max(-0.35, Math.min(0.35, deltaAngle));
  const dA = clamped * 0.92;
  const cos = Math.cos(dA);
  const sin = Math.sin(dA);
  for (const it of items) {
    if (!it.alive || it.layer < activeMin) continue;
    const invM = 1 / Math.sqrt(it.mass || 1);
    const rx = it.x * cos - it.y * sin;
    const ry = it.x * sin + it.y * cos;
    it.x = rx;
    it.y = ry;
    it.rot += clamped * 0.52;
    it.vx += (-it.y * clamped * 2.0) * invM;
    it.vy += (it.x * clamped * 2.0) * invM;
    it.vRot += clamped * 2.2 * invM;
  }
}

/**
 * 晃动手机 / 空格键：按质量区别抖动活跃层（小件轻快滚出缝隙，大件沉稳晃动），并震开盲盒
 * @param {PlanetItem[]} items
 * @param {number} ax
 * @param {number} ay
 * @param {number} strength
 * @param {number} activeMin
 * @returns {PlanetItem[]} 本次被摇开的星尘盲盒列表
 */
export function applyActiveShake(items, ax, ay, strength, activeMin) {
  const mag = Math.min(2.2, Math.max(0.45, strength));
  /** @type {PlanetItem[]} */
  const revealed = [];

  for (const it of items) {
    if (!it.alive || it.layer < activeMin) continue;
    const invM = 1 / Math.sqrt(it.mass || 1);
    const layerBoost = 0.85 + Math.max(0, it.layer - activeMin) * 0.25;
    it.vx += (ax * 0.36 + (Math.random() - 0.5) * 0.96) * mag * layerBoost * invM;
    it.vy += (ay * 0.36 + (Math.random() - 0.5) * 0.96) * mag * layerBoost * invM;
    it.vRot += (Math.random() - 0.5) * 5.6 * mag * invM;

    if (it.mystery) {
      it.shakeHits += mag >= 1.1 ? 1 : 0.6;
      it.shakeTime = 0.22;
      if (it.shakeHits >= 2) {
        it.mystery = false;
        revealed.push(it);
      }
    }
  }

  return revealed;
}
