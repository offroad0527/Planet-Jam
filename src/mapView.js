// @ts-check
/**
 * 精品 S 型通天星河航线（选关主页地图）v1.0.0
 * - 节点直接使用高清 3D 立体天体实景图 ./assets/planets/<id>.jpg
 * - 保留双层发光 S 型星轨、多层星云、每 5 关星域章节、1~3 颗金星与最佳用时
 */

import { PLANETS } from './planets.js?v=2.0.0';

/**
 * @typedef {import('./levelGen.js').GameMode} GameMode
 * @typedef {{
 *   mode: GameMode;
 *   unlocked: number;
 *   bestTimes: Record<string, number>;
 *   onSelectLevel: (level: number) => void;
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

/**
 * @param {GameMode} mode
 * @param {number} sec
 */
function calcStars(mode, sec) {
  if (!sec || sec <= 0) return 0;
  const target = mode === 'easy' ? 45 : mode === 'medium' ? 95 : 160;
  if (sec <= target) return 3;
  if (sec <= target * 1.7) return 2;
  return 1;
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
  const { mode, unlocked, bestTimes, onSelectLevel } = opts;
  const totalNodes = Math.max(20, unlocked + 12);
  const stepY = 86;
  const topPad = 94;
  const bottomPad = 112;
  const totalH = topPad + bottomPad + (totalNodes - 1) * stepY;
  const mapW = 360;

  canvasEl.style.height = `${totalH}px`;
  canvasEl.innerHTML = '';

  const themeColors =
    mode === 'easy'
      ? { nebula1: 'rgba(56, 178, 255, 0.36)', nebula2: 'rgba(72, 232, 200, 0.28)', rail: '#72dcff', railGlow: 'rgba(82, 208, 255, 0.5)' }
      : mode === 'medium'
        ? { nebula1: 'rgba(182, 92, 255, 0.36)', nebula2: 'rgba(255, 198, 72, 0.28)', rail: '#ffd370', railGlow: 'rgba(255, 204, 88, 0.5)' }
        : { nebula1: 'rgba(255, 92, 134, 0.38)', nebula2: 'rgba(148, 66, 255, 0.3)', rail: '#ff8da8', railGlow: 'rgba(255, 110, 148, 0.52)' };

  const points = Array.from({ length: totalNodes }, (_, i) => {
    const level = i + 1;
    const xPct = nodeXPercent(i);
    const xPx = (xPct / 100) * mapW;
    const yPx = totalH - bottomPad - i * stepY;
    return { level, xPct, xPx, yPx };
  });

  const svgNS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(svgNS, 'svg');
  svg.setAttribute('class', 'route-svg');
  svg.setAttribute('viewBox', `0 0 ${mapW} ${totalH}`);
  svg.setAttribute('preserveAspectRatio', 'none');

  const defs = document.createElementNS(svgNS, 'defs');
  const makeGlowGrad = (/** @type {string} */ id, /** @type {string} */ col) => {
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
  makeGlowGrad('nebA', themeColors.nebula1);
  makeGlowGrad('nebB', themeColors.nebula2);
  svg.appendChild(defs);

  const rand = seeded(mode === 'easy' ? 11 : mode === 'medium' ? 22 : 33);
  for (let y = totalH - 120; y > 60; y -= 220) {
    const ell = document.createElementNS(svgNS, 'ellipse');
    ell.setAttribute('cx', String(40 + rand() * 280));
    ell.setAttribute('cy', String(y));
    ell.setAttribute('rx', String(115 + rand() * 60));
    ell.setAttribute('ry', String(72 + rand() * 42));
    ell.setAttribute('fill', rand() > 0.5 ? 'url(#nebA)' : 'url(#nebB)');
    svg.appendChild(ell);
  }

  for (let y = totalH - 260; y > 140; y -= 420) {
    const cx = rand() > 0.5 ? 64 : 296;
    const g = document.createElementNS(svgNS, 'g');
    g.setAttribute('opacity', '0.22');
    const c = document.createElementNS(svgNS, 'circle');
    c.setAttribute('cx', String(cx));
    c.setAttribute('cy', String(y));
    c.setAttribute('r', '44');
    c.setAttribute('fill', themeColors.rail);
    const e = document.createElementNS(svgNS, 'ellipse');
    e.setAttribute('cx', String(cx));
    e.setAttribute('cy', String(y));
    e.setAttribute('rx', '82');
    e.setAttribute('ry', '18');
    e.setAttribute('fill', 'none');
    e.setAttribute('stroke', '#ffffff');
    e.setAttribute('stroke-width', '3');
    e.setAttribute('transform', `rotate(-18 ${cx} ${y})`);
    g.appendChild(c);
    g.appendChild(e);
    svg.appendChild(g);
  }

  const starCount = Math.floor(totalH / 12);
  for (let i = 0; i < starCount; i++) {
    const st = document.createElementNS(svgNS, 'circle');
    st.setAttribute('cx', (rand() * mapW).toFixed(1));
    st.setAttribute('cy', (rand() * totalH).toFixed(1));
    st.setAttribute('r', (0.8 + rand() * 2.0).toFixed(1));
    st.setAttribute('fill', rand() > 0.78 ? '#ffeeb8' : '#e0f0ff');
    st.setAttribute('opacity', (0.38 + rand() * 0.62).toFixed(2));
    svg.appendChild(st);
  }

  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i];
    const b = points[i + 1];
    const cy1 = a.yPx - stepY * 0.5;
    const cy2 = b.yPx + stepY * 0.5;
    const d = `M ${a.xPx.toFixed(1)} ${a.yPx.toFixed(1)} C ${a.xPx.toFixed(1)} ${cy1.toFixed(1)}, ${b.xPx.toFixed(1)} ${cy2.toFixed(1)}, ${b.xPx.toFixed(1)} ${b.yPx.toFixed(1)}`;
    const isLit = a.level < unlocked;

    const glowPath = document.createElementNS(svgNS, 'path');
    glowPath.setAttribute('d', d);
    glowPath.setAttribute('fill', 'none');
    glowPath.setAttribute('stroke', isLit ? themeColors.railGlow : 'rgba(120, 160, 230, 0.14)');
    glowPath.setAttribute('stroke-width', isLit ? '13' : '8');
    glowPath.setAttribute('stroke-linecap', 'round');
    svg.appendChild(glowPath);

    const corePath = document.createElementNS(svgNS, 'path');
    corePath.setAttribute('d', d);
    corePath.setAttribute('fill', 'none');
    corePath.setAttribute('stroke', isLit ? themeColors.rail : 'rgba(210, 228, 255, 0.28)');
    corePath.setAttribute('stroke-width', isLit ? '3.6' : '2.2');
    corePath.setAttribute('stroke-linecap', 'round');
    if (!isLit) corePath.setAttribute('stroke-dasharray', '5 8');
    svg.appendChild(corePath);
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
  peak.textContent = '✨ 通天星轨 · 持续向深空延伸';
  canvasEl.appendChild(peak);

  /** @type {HTMLElement | null} */
  let currentEl = null;
  for (const pt of points) {
    const isCleared = pt.level < unlocked;
    const isCurrent = pt.level === unlocked;
    const isLocked = pt.level > unlocked;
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
    btn.disabled = isLocked;
    btn.setAttribute('aria-label', `第 ${pt.level} 关 · ${planet.name}`);

    if (!isLocked) {
      const img = document.createElement('img');
      img.className = 'node-planet-img';
      img.src = planet.image;
      img.alt = planet.name;
      btn.style.boxShadow = `0 0 18px ${planet.glow}`;
      btn.appendChild(img);

      const num = document.createElement('span');
      num.className = 'node-num';
      num.textContent = String(pt.level);
      btn.appendChild(num);

      btn.addEventListener('click', () => onSelectLevel(pt.level));
    } else {
      btn.innerHTML = `<span class="lock-glyph">🔒</span><span class="lock-num">${pt.level}</span>`;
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
      const stars = calcStars(mode, best);
      const meta = document.createElement('div');
      meta.className = 'route-meta';
      const starSpan = document.createElement('span');
      starSpan.className = 'route-stars';
      starSpan.textContent = '★'.repeat(stars) + '☆'.repeat(3 - stars);
      const t = document.createElement('span');
      t.className = 'route-time';
      t.textContent = formatTime(best);
      meta.appendChild(starSpan);
      meta.appendChild(t);
      wrap.appendChild(meta);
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
    const targetTop = currentEl
      ? Math.max(0, currentEl.offsetTop - viewH * 0.62)
      : Math.max(0, totalH - viewH);
    scrollEl.scrollTop = targetTop;
  });
}
