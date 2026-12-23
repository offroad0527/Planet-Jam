// @ts-check
/**
 * 单线 S 型通天星河航线（星控消消乐 · Planet Jam v4.0.0）
 * - 唯一单线闯关：第 1~4 关纯解压，第 5 关解锁迷雾+⛰️大山，每 10 关超难星域大关
 * - 节点直接使用高清 3D 实景天体图
 */

import { PLANETS } from './planets.js?v=4.0.0';

/**
 * @typedef {{
 *   unlocked: number;
 *   bestTimes: Record<string, number>;
 *   onSelectLevel: (level: number) => void;
 *   onLockedLevel?: (level: number) => void;
 * }} MapRenderOptions
 */

const SECTOR_NAMES = [
  '近地轨道',
  '小行星带',
  '巨星环带',
  '深空星云',
  '脉冲星域',
  '猎户悬臂',
  '银河核心',
  '奇点边境',
];

/** @param {number} sec */
export function formatTime(sec) {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

/** @param {number} idx */
function nodeXPercent(idx) {
  return 50 + Math.sin(idx * 0.96 - 0.65) * 28;
}

/** @param {number} seed */
function seeded(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/**
 * @param {HTMLElement} scrollEl
 * @param {HTMLElement} canvasEl
 * @param {MapRenderOptions} opts
 */
export function renderRouteMap(scrollEl, canvasEl, opts) {
  const { unlocked, bestTimes, onSelectLevel, onLockedLevel } = opts;
  const totalNodes = Math.max(20, unlocked + 12);
  const stepY = 86;
  const topPad = 94;
  const bottomPad = 112;
  const totalH = topPad + bottomPad + (totalNodes - 1) * stepY;
  const mapW = 360;

  canvasEl.style.height = `${totalH}px`;
  canvasEl.innerHTML = '';

  const points = Array.from({ length: totalNodes }, (_, i) => {
    const level = i + 1;
    const xPct = nodeXPercent(i);
    return { level, xPct, xPx: (xPct / 100) * mapW, yPx: totalH - bottomPad - i * stepY };
  });

  const svgNS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(svgNS, 'svg');
  svg.setAttribute('class', 'route-svg');
  svg.setAttribute('viewBox', `0 0 ${mapW} ${totalH}`);
  svg.setAttribute('preserveAspectRatio', 'none');

  const defs = document.createElementNS(svgNS, 'defs');
  /** @param {string} id @param {string} col */
  const addGrad = (id, col) => {
    const rg = document.createElementNS(svgNS, 'radialGradient');
    rg.setAttribute('id', id);
    const s1 = document.createElementNS(svgNS, 'stop');
    s1.setAttribute('offset', '0%');
    s1.setAttribute('stop-color', col);
    const s2 = document.createElementNS(svgNS, 'stop');
    s2.setAttribute('offset', '100%');
    s2.setAttribute('stop-color', 'rgba(0,0,0,0)');
    rg.appendChild(s1);
    rg.appendChild(s2);
    defs.appendChild(rg);
  };
  addGrad('nebA', 'rgba(56, 178, 255, 0.34)');
  addGrad('nebB', 'rgba(156, 92, 255, 0.28)');
  svg.appendChild(defs);

  const rand = seeded(42);
  for (let y = totalH - 120; y > 60; y -= 220) {
    const ell = document.createElementNS(svgNS, 'ellipse');
    ell.setAttribute('cx', String(40 + rand() * 280));
    ell.setAttribute('cy', String(y));
    ell.setAttribute('rx', String(115 + rand() * 60));
    ell.setAttribute('ry', String(72 + rand() * 42));
    ell.setAttribute('fill', rand() > 0.5 ? 'url(#nebA)' : 'url(#nebB)');
    svg.appendChild(ell);
  }

  for (let i = 0; i < Math.floor(totalH / 13); i++) {
    const st = document.createElementNS(svgNS, 'circle');
    st.setAttribute('cx', (rand() * mapW).toFixed(1));
    st.setAttribute('cy', (rand() * totalH).toFixed(1));
    st.setAttribute('r', (0.8 + rand() * 2.0).toFixed(1));
    st.setAttribute('fill', rand() > 0.78 ? '#ffeeb8' : '#e0f0ff');
    st.setAttribute('opacity', (0.36 + rand() * 0.62).toFixed(2));
    svg.appendChild(st);
  }

  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i];
    const b = points[i + 1];
    const d = `M ${a.xPx.toFixed(1)} ${a.yPx.toFixed(1)} C ${a.xPx.toFixed(1)} ${(a.yPx - stepY * 0.5).toFixed(1)}, ${b.xPx.toFixed(1)} ${(b.yPx + stepY * 0.5).toFixed(1)}, ${b.xPx.toFixed(1)} ${b.yPx.toFixed(1)}`;
    const isLit = a.level < unlocked;

    const glow = document.createElementNS(svgNS, 'path');
    glow.setAttribute('d', d);
    glow.setAttribute('fill', 'none');
    glow.setAttribute('stroke', isLit ? 'rgba(82, 208, 255, 0.5)' : 'rgba(120, 160, 230, 0.14)');
    glow.setAttribute('stroke-width', isLit ? '13' : '8');
    glow.setAttribute('stroke-linecap', 'round');
    svg.appendChild(glow);

    const core = document.createElementNS(svgNS, 'path');
    core.setAttribute('d', d);
    core.setAttribute('fill', 'none');
    core.setAttribute('stroke', isLit ? '#72dcff' : 'rgba(210, 228, 255, 0.28)');
    core.setAttribute('stroke-width', isLit ? '3.6' : '2.2');
    core.setAttribute('stroke-linecap', 'round');
    if (!isLit) core.setAttribute('stroke-dasharray', '5 8');
    svg.appendChild(core);
  }
  canvasEl.appendChild(svg);

  for (let startLv = 1; startLv <= totalNodes; startLv += 5) {
    const pt = points[startLv - 1];
    if (!pt) continue;
    const secIdx = Math.floor((startLv - 1) / 5);
    const banner = document.createElement('div');
    banner.className = 'sector-banner';
    banner.style.top = `${pt.yPx + 46}px`;
    banner.textContent = `第 ${secIdx + 1} 星域 · ${SECTOR_NAMES[secIdx % SECTOR_NAMES.length]}`;
    canvasEl.appendChild(banner);
  }

  const peak = document.createElement('div');
  peak.className = 'route-peak';
  peak.style.top = '24px';
  peak.textContent = '✨ 迷雾(5) · 冰封(6) · 盲盒(11) · 双子锁链(20)';
  canvasEl.appendChild(peak);

  /** @type {HTMLElement | null} */
  let currentEl = null;
  for (const pt of points) {
    const isCleared = pt.level < unlocked;
    const isCurrent = pt.level === unlocked;
    const isLocked = pt.level > unlocked;
    const isBoss = pt.level % 10 === 0;
    const isFogGate = pt.level % 5 === 0 && !isBoss;
    const planet = PLANETS[(pt.level - 1) % PLANETS.length];

    const wrap = document.createElement('div');
    wrap.className = 'route-node-wrap';
    wrap.style.left = `${pt.xPct}%`;
    wrap.style.top = `${pt.yPx}px`;

    if (isCurrent) {
      const orbit = document.createElement('div');
      orbit.className = 'route-orbit';
      wrap.appendChild(orbit);
    }

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'route-node';
    if (isCleared) btn.classList.add('cleared');
    if (isCurrent) btn.classList.add('current');
    if (isLocked) btn.classList.add('locked');

    if (!isLocked) {
      const img = document.createElement('img');
      img.className = 'node-planet-img';
      img.src = planet.image;
      img.alt = planet.name;
      btn.style.boxShadow = `0 0 18px ${isBoss ? 'rgba(255, 108, 132, 0.85)' : planet.glow}`;
      btn.appendChild(img);

      const num = document.createElement('span');
      num.className = 'node-num';
      num.textContent = String(pt.level);
      btn.appendChild(num);

      btn.addEventListener('click', () => onSelectLevel(pt.level));
    } else {
      btn.innerHTML = `<span class="lock-glyph">${isBoss ? '👑' : '🔒'}</span><span class="lock-num">${pt.level}</span>`;
      btn.addEventListener('click', () => onLockedLevel?.(pt.level));
    }
    wrap.appendChild(btn);

    if (isCurrent) {
      const ship = document.createElement('span');
      ship.className = 'route-ship';
      ship.textContent = '🚀';
      wrap.appendChild(ship);
      currentEl = wrap;
    }

    const best = bestTimes[String(pt.level)];
    if (isCleared && typeof best === 'number' && best > 0) {
      const t = document.createElement('span');
      t.className = 'route-time';
      t.textContent = `⏱ ${formatTime(best)}`;
      wrap.appendChild(t);
    } else if (pt.level === 20) {
      const tag = document.createElement('span');
      tag.className = 'route-tag chain';
      tag.textContent = '双子锁链';
      wrap.appendChild(tag);
    } else if (isBoss) {
      const tag = document.createElement('span');
      tag.className = 'route-tag boss';
      tag.textContent = '超难 Boss';
      wrap.appendChild(tag);
    } else if (pt.level === 6) {
      const tag = document.createElement('span');
      tag.className = 'route-tag ice';
      tag.textContent = '冰封+火球';
      wrap.appendChild(tag);
    } else if (pt.level === 11) {
      const tag = document.createElement('span');
      tag.className = 'route-tag mystery';
      tag.textContent = '盲盒+电磁';
      wrap.appendChild(tag);
    } else if (isFogGate) {
      const tag = document.createElement('span');
      tag.className = 'route-tag fog';
      tag.textContent = pt.level === 5 ? '迷雾+大山' : '混合挑战';
      wrap.appendChild(tag);
    } else if (isCurrent) {
      const tag = document.createElement('span');
      tag.className = 'route-tag';
      tag.textContent = `当前 · ${planet.name}`;
      wrap.appendChild(tag);
    }

    canvasEl.appendChild(wrap);
  }

  window.requestAnimationFrame(() => {
    const viewH = scrollEl.clientHeight || 520;
    scrollEl.scrollTop = currentEl ? Math.max(0, currentEl.offsetTop - viewH * 0.62) : Math.max(0, totalH - viewH);
  });
}
