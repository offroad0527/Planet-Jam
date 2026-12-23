// @ts-check
/**
 * 滚筒重力滑落 + 分层锁底物理引擎（星控消消乐 · Planet Jam v4.1.0）
 * - 深埋底层与星球 1:1 绑定自转，稳稳嵌在球面上绝不甩飞
 * - 最上面 1~2 个活跃层（layer >= activeMinLayer）随星球公转带动（88% 转速），
 *   同时叠加柔和向下重力与碗壁滚落碰撞，边转边滚不塌死在底边！
 */

/** @typedef {import('./levelGen.js').PlanetItem} PlanetItem */

/**
 * 计算当前最底可活动解锁层索引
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
  return topCount <= 8 ? Math.max(0, maxLayer - 2) : Math.max(0, maxLayer - 1);
}

/**
 * 步进滚筒重力物理（返回更新后的 activeMin 与本帧新解锁数量）
 * @param {PlanetItem[]} items
 * @param {number} dt
 * @param {number} spinVel 当前星球自转/拨动角速度
 * @param {number} prevActiveMin
 * @returns {{ activeMin: number; newlyUnlockedCount: number }}
 */
export function stepTumblerPhysics(items, dt, spinVel, prevActiveMin) {
  const activeMin = getActiveMinLayer(items);
  let newlyUnlockedCount = 0;

  if (activeMin < prevActiveMin) {
    for (const it of items) {
      if (!it.alive) continue;
      if (it.layer >= activeMin && it.layer < prevActiveMin) {
        it.unlockPop = 1.0;
        const d = Math.max(0.05, Math.hypot(it.x, it.y));
        it.vx += (it.x / d) * 0.28 + (Math.random() - 0.5) * 0.16;
        it.vy += (it.y / d) * 0.28 - 0.12;
        newlyUnlockedCount++;
      }
    }
  }

  /** @type {PlanetItem[]} */
  const active = [];
  const dB = spinVel * dt;
  const cosB = Math.cos(dB);
  const sinB = Math.sin(dB);
  const dA = spinVel * 0.88 * dt;
  const cosA = Math.cos(dA);
  const sinA = Math.sin(dA);

  for (const it of items) {
    if (!it.alive) continue;
    if (it.shakeTime > 0) it.shakeTime = Math.max(0, it.shakeTime - dt);
    if (it.unlockPop > 0) it.unlockPop = Math.max(0, it.unlockPop - dt * 3.5);

    if (it.layer < activeMin) {
      // 深埋层：1:1 跟随星球一起自转，稳稳嵌在星球表面绝不脱节
      const rx = it.x * cosB - it.y * sinB;
      const ry = it.x * sinB + it.y * cosB;
      it.x = rx;
      it.y = ry;
      it.rot += dB * 0.65;
      it.vx = 0;
      it.vy = 0;
      it.vRot = 0;
      continue;
    }
    active.push(it);
  }

  const damp = Math.pow(0.14, dt);
  const maxR = 0.81;

  for (const it of active) {
    // 1. 先跟随星球同步公转（88% 转速），整堆 3D 物件明显随星球转动！
    const rx = it.x * cosA - it.y * sinA;
    const ry = it.x * sinA + it.y * cosA;
    it.x = rx;
    it.y = ry;
    it.rot += dA * 0.45;

    // 2. 柔和向下重力：转到上半球的物件自然顺势往下滚落，不会全塌死在底边
    it.vy += 0.19 * dt;

    it.x += it.vx * dt;
    it.y += it.vy * dt;
    it.rot += it.vRot * dt;

    it.vx *= damp;
    it.vy *= damp;
    it.vRot *= damp;

    // 防止微微抖不停
    if (Math.abs(it.vx) < 0.004) it.vx = 0;
    if (Math.abs(it.vy) < 0.004) it.vy = 0;
    if (Math.abs(it.vRot) < 0.015) it.vRot = 0;

    // 3. 圆形星球碗壁反弹 + 沿壁滚转
    const dist = Math.hypot(it.x, it.y);
    if (dist > maxR) {
      const nx = it.x / dist;
      const ny = it.y / dist;
      it.x = nx * maxR;
      it.y = ny * maxR;
      const vn = it.vx * nx + it.vy * ny;
      if (vn > 0) {
        it.vx -= 1.35 * vn * nx;
        it.vy -= 1.35 * vn * ny;
      }
      const vt = -it.vx * ny + it.vy * nx;
      it.vRot += vt * 0.65 * dt;
    }
  }

  // 4. 活跃层之间柔和碰撞推挤（防止全部塌成一团死角）
  const minSep = active.length >= 48 ? 0.145 : active.length >= 30 ? 0.168 : 0.198;
  for (let i = 0; i < active.length; i++) {
    const a = active[i];
    for (let j = i + 1; j < active.length; j++) {
      const b = active[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      if (d > 0.0001 && d < minSep) {
        const push = (minSep - d) * 0.28;
        const nx = dx / d;
        const ny = dy / d;
        a.x -= nx * push;
        a.y -= ny * push;
        b.x += nx * push;
        b.y += ny * push;
        const dvx = (b.vx - a.vx) * 0.14;
        const dvy = (b.vy - a.vy) * 0.14;
        a.vx += dvx;
        a.vy += dvy;
        b.vx -= dvx;
        b.vy -= dvy;
      }
    }
  }

  return { activeMin, newlyUnlockedCount };
}

/**
 * 鼠标/手指拖拽旋转星球时，给活跃层叠加顺滑的转动切向冲量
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
    const rx = it.x * cos - it.y * sin;
    const ry = it.x * sin + it.y * cos;
    it.x = rx;
    it.y = ry;
    it.rot += clamped * 0.55;
    it.vx += (-it.y * clamped * 2.2);
    it.vy += (it.x * clamped * 2.2);
    it.vRot += clamped * 2.2;
  }
}

/**
 * 手机晃动 / 空格键 / 点击摇晃按钮：只摇动活跃解锁层（深埋层稳稳不动！），并可震开星尘盲盒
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
    const layerBoost = 0.85 + Math.max(0, it.layer - activeMin) * 0.28;
    it.vx += (ax * 0.34 + (Math.random() - 0.5) * 0.92) * mag * layerBoost;
    it.vy += (ay * 0.34 + (Math.random() - 0.5) * 0.92) * mag * layerBoost;
    it.vRot += (Math.random() - 0.5) * 5.2 * mag;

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
