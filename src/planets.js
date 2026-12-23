// @ts-check
/**
 * 真实感天体程序化渲染与 Y 轴左右自转模块（星控消消乐 · Planet Jam）
 * - 零外链素材：为 9 种经典天体生成 2× 宽无缝平铺表面纹理长条（离屏 Canvas 缓存）
 * - 通过水平滚动纹理 + 固定球面明暗/高光，在 Canvas 2D 中实现真实 3D 星球绕轴左右自转
 * - 方向 A：饱满 1/3 球面碎片（外圆弧 + 轻微能量裂纹），视觉质心严格居中，轮廓稳定不风车打转
 */

/**
 * @typedef {'mars' | 'earth' | 'saturn' | 'jupiter' | 'neptune' | 'moon' | 'sun' | 'uranus' | 'blackhole' | 'prism'} PlanetId
 * @typedef {{
 *   id: PlanetId;
 *   name: string;
 *   enName: string;
 *   desc: string;
 *   base: string;
 *   mid: string;
 *   dark: string;
 *   glow: string;
 *   accent: string;
 *   rim: string;
 *   ringColor?: string;
 *   ringColor2?: string;
 *   tilt?: number;
 *   spinRate: number;
 *   special?: 'blackhole' | 'prism';
 * }} PlanetDef
 */

/** @type {PlanetDef[]} */
export const PLANETS = [
  {
    id: 'mars',
    name: '火星',
    enName: 'Mars',
    desc: '铁红沙海与白色极冠覆盖的荒漠行星，夜空中最耀眼的锈红星辰。',
    base: '#f08956',
    mid: '#c94c2c',
    dark: '#5e1a0f',
    glow: 'rgba(235, 98, 56, 0.72)',
    accent: '#ffd0b0',
    rim: '#ff9e74',
    spinRate: 0.11,
  },
  {
    id: 'earth',
    name: '地球',
    enName: 'Earth',
    desc: '蔚蓝海洋、翠绿大陆与白色云带交织的生命家园。',
    base: '#5cbdff',
    mid: '#1f78e8',
    dark: '#082962',
    glow: 'rgba(72, 178, 255, 0.72)',
    accent: '#d2f5ff',
    rim: '#7ed5ff',
    spinRate: 0.13,
  },
  {
    id: 'saturn',
    name: '土星',
    enName: 'Saturn',
    desc: '身披暖金气旋带与璀璨冰岩光环的星海舞者。',
    base: '#f8dfa6',
    mid: '#cfa155',
    dark: '#634315',
    glow: 'rgba(242, 198, 112, 0.68)',
    accent: '#fff0c8',
    rim: '#ffe0a1',
    ringColor: 'rgba(246, 218, 154, 0.85)',
    ringColor2: 'rgba(196, 158, 92, 0.6)',
    tilt: -0.34,
    spinRate: 0.15,
  },
  {
    id: 'jupiter',
    name: '木星',
    enName: 'Jupiter',
    desc: '条纹汹涌的巨无霸气态行星，标志性的大红斑永不平息。',
    base: '#f2ccb0',
    mid: '#c97e4a',
    dark: '#5b2e16',
    glow: 'rgba(224, 146, 86, 0.68)',
    accent: '#ffe4cf',
    rim: '#f5b282',
    spinRate: 0.19,
  },
  {
    id: 'neptune',
    name: '海王星',
    enName: 'Neptune',
    desc: '太阳系最深邃的钴蓝风暴世界，常年刮起超音速冰雾。',
    base: '#6da5ff',
    mid: '#2852e0',
    dark: '#0a1659',
    glow: 'rgba(66, 116, 255, 0.74)',
    accent: '#cce0ff',
    rim: '#82b0ff',
    spinRate: 0.14,
  },
  {
    id: 'moon',
    name: '月球',
    enName: 'Moon',
    desc: '遍布古老环形山与静谧月海的银灰卫士。',
    base: '#e2e6f0',
    mid: '#a6aec2',
    dark: '#464d61',
    glow: 'rgba(206, 218, 240, 0.6)',
    accent: '#f5f8ff',
    rim: '#d4dceb',
    spinRate: 0.08,
  },
  {
    id: 'sun',
    name: '太阳',
    enName: 'Sun',
    desc: '熊熊燃烧的炽金恒星，耀斑日冕照亮整片星河。',
    base: '#fff4a8',
    mid: '#ffaa1d',
    dark: '#9b3d00',
    glow: 'rgba(255, 192, 48, 0.82)',
    accent: '#fff9cf',
    rim: '#ffd966',
    spinRate: 0.1,
  },
  {
    id: 'uranus',
    name: '天王星',
    enName: 'Uranus',
    desc: '冰青色的淡雅气态巨人，携着竖倾细环静静滑行。',
    base: '#d4fbff',
    mid: '#6ad9e0',
    dark: '#1c6b78',
    glow: 'rgba(116, 224, 232, 0.7)',
    accent: '#e8feff',
    rim: '#9ef0f5',
    ringColor: 'rgba(196, 250, 255, 0.66)',
    tilt: 0.42,
    spinRate: 0.12,
  },
  {
    id: 'blackhole',
    name: '黑洞',
    enName: 'Black Hole',
    desc: '连光线也无法逃逸的奇点天体，合成后会撕开时空裂隙吐出 1 组额外星碎！',
    base: '#c78cff',
    mid: '#6a26c9',
    dark: '#070210',
    glow: 'rgba(182, 92, 255, 0.82)',
    accent: '#f3d4ff',
    rim: '#d299ff',
    ringColor: 'rgba(255, 152, 240, 0.85)',
    ringColor2: 'rgba(168, 92, 255, 0.72)',
    tilt: -0.22,
    spinRate: 0.24,
    special: 'blackhole',
  },
  {
    id: 'prism',
    name: '光体星球',
    enName: 'Prism Nova',
    desc: '七彩极光凝聚的传奇光体，合成瞬间爆发彩虹射线随机净化整组星碎！',
    base: '#fff8d6',
    mid: '#5ce6ff',
    dark: '#6c3bff',
    glow: 'rgba(255, 140, 232, 0.88)',
    accent: '#ffffff',
    rim: '#ffe999',
    ringColor: 'rgba(255, 214, 102, 0.82)',
    ringColor2: 'rgba(102, 245, 255, 0.82)',
    tilt: 0.28,
    spinRate: 0.28,
    special: 'prism',
  },
];

/** @type {Record<PlanetId, PlanetDef>} */
export const PLANET_MAP = /** @type {Record<PlanetId, PlanetDef>} */ (
  Object.fromEntries(PLANETS.map((p) => [p.id, p]))
);

/** @type {Map<string, HTMLCanvasElement>} */
const stripCache = new Map();

/** @param {number} seed */
function seeded(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/**
 * @param {number} w
 * @param {number} h
 */
function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

/**
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} tileW
 * @param {number} x
 * @param {number} y
 * @param {number} rx
 * @param {number} ry
 * @param {number} rot
 * @param {string | CanvasGradient} fill
 */
function drawWrappedEllipse(ctx, tileW, x, y, rx, ry, rot, fill) {
  ctx.fillStyle = fill;
  for (let shift = -1; shift <= 1; shift++) {
    ctx.beginPath();
    ctx.ellipse(x + shift * tileW, y, rx, ry, rot, 0, Math.PI * 2);
    ctx.fill();
  }
}

/**
 * 生成单颗星球的 2× 宽无缝纹理长条（离屏缓存）
 * @param {PlanetId} planetId
 * @returns {HTMLCanvasElement}
 */
export function getPlanetTextureStrip(planetId) {
  const cached = stripCache.get(planetId);
  if (cached) return cached;

  const def = PLANET_MAP[planetId] ?? PLANETS[0];
  const tileW = 192;
  const h = 128;
  const canvas = makeCanvas(tileW * 2, h);
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  const tile = makeCanvas(tileW, h);
  const tctx = tile.getContext('2d');
  if (!tctx) return canvas;

  const seed = planetId.split('').reduce((a, ch) => a * 37 + ch.charCodeAt(0), 13);
  const rand = seeded(seed);

  const bg = tctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, def.dark);
  bg.addColorStop(0.25, def.mid);
  bg.addColorStop(0.5, def.base);
  bg.addColorStop(0.75, def.mid);
  bg.addColorStop(1, def.dark);
  tctx.fillStyle = bg;
  tctx.fillRect(0, 0, tileW, h);

  switch (planetId) {
    case 'mars': {
      for (let i = 0; i < 14; i++) {
        drawWrappedEllipse(
          tctx,
          tileW,
          rand() * tileW,
          h * (0.18 + rand() * 0.64),
          14 + rand() * 24,
          6 + rand() * 11,
          (rand() - 0.5) * 0.4,
          i % 2 === 0 ? 'rgba(92, 24, 12, 0.34)' : 'rgba(255, 178, 126, 0.24)',
        );
      }
      for (let i = 0; i < 7; i++) {
        const x = rand() * tileW;
        const y = h * (0.2 + rand() * 0.6);
        const r = 4 + rand() * 7;
        drawWrappedEllipse(tctx, tileW, x, y, r, r * 0.85, 0, 'rgba(66, 16, 8, 0.36)');
        drawWrappedEllipse(tctx, tileW, x - 1, y - 1, r * 0.72, r * 0.62, 0, 'rgba(255, 168, 120, 0.22)');
      }
      tctx.fillStyle = 'rgba(255, 244, 238, 0.78)';
      tctx.fillRect(0, 0, tileW, 11);
      tctx.fillRect(0, h - 9, tileW, 9);
      break;
    }
    case 'earth': {
      for (let i = 0; i < 8; i++) {
        drawWrappedEllipse(
          tctx,
          tileW,
          rand() * tileW,
          h * (0.15 + rand() * 0.7),
          22 + rand() * 26,
          12 + rand() * 12,
          0,
          'rgba(10, 62, 148, 0.35)',
        );
      }
      const continents = [
        [28, 44, 24, 16],
        [46, 62, 14, 12],
        [102, 38, 28, 15],
        [114, 68, 18, 19],
        [156, 48, 20, 14],
        [168, 76, 12, 10],
      ];
      for (const [cx, cy, rx, ry] of continents) {
        drawWrappedEllipse(tctx, tileW, cx, cy, rx, ry, -0.2, '#3db86a');
        drawWrappedEllipse(tctx, tileW, cx + rx * 0.2, cy - ry * 0.15, rx * 0.55, ry * 0.45, 0.2, '#73d46e');
        drawWrappedEllipse(tctx, tileW, cx - rx * 0.25, cy + ry * 0.25, rx * 0.32, ry * 0.28, 0, '#d2c282');
      }
      for (let i = 0; i < 14; i++) {
        drawWrappedEllipse(
          tctx,
          tileW,
          rand() * tileW,
          h * (0.14 + rand() * 0.72),
          14 + rand() * 24,
          3.5 + rand() * 4.5,
          (rand() - 0.5) * 0.2,
          'rgba(255, 255, 255, 0.58)',
        );
      }
      tctx.fillStyle = 'rgba(242, 250, 255, 0.85)';
      tctx.fillRect(0, 0, tileW, 11);
      tctx.fillRect(0, h - 10, tileW, 10);
      break;
    }
    case 'saturn': {
      /** @type {Array<[number, number, string]>} */
      const bands = [
        [0.0, 0.14, 'rgba(138, 100, 46, 0.65)'],
        [0.14, 0.1, 'rgba(248, 224, 168, 0.55)'],
        [0.24, 0.12, 'rgba(196, 148, 72, 0.48)'],
        [0.36, 0.16, 'rgba(255, 242, 200, 0.68)'],
        [0.52, 0.11, 'rgba(176, 126, 56, 0.45)'],
        [0.63, 0.14, 'rgba(245, 214, 148, 0.52)'],
        [0.77, 0.23, 'rgba(128, 88, 34, 0.55)'],
      ];
      for (const [y0, bh, col] of bands) {
        tctx.fillStyle = col;
        tctx.fillRect(0, y0 * h, tileW, bh * h);
      }
      for (let i = 0; i < 8; i++) {
        drawWrappedEllipse(
          tctx,
          tileW,
          rand() * tileW,
          h * (0.2 + rand() * 0.6),
          20 + rand() * 18,
          4 + rand() * 3,
          0,
          'rgba(255, 248, 224, 0.3)',
        );
      }
      break;
    }
    case 'jupiter': {
      /** @type {Array<[number, number, string]>} */
      const bands = [
        [0.0, 0.13, '#825232'],
        [0.13, 0.1, '#e8d0b8'],
        [0.23, 0.11, '#b86838'],
        [0.34, 0.13, '#f6e4cf'],
        [0.47, 0.11, '#c9723c'],
        [0.58, 0.12, '#ebd2b8'],
        [0.7, 0.11, '#9c5630'],
        [0.81, 0.19, '#6e4228'],
      ];
      for (const [y0, bh, col] of bands) {
        tctx.fillStyle = col;
        tctx.fillRect(0, y0 * h, tileW, bh * h);
      }
      drawWrappedEllipse(tctx, tileW, tileW * 0.42, h * 0.62, 18, 10, 0, '#d94d2e');
      drawWrappedEllipse(tctx, tileW, tileW * 0.42, h * 0.62, 12, 6.2, 0, '#f2875a');
      drawWrappedEllipse(tctx, tileW, tileW * 0.42, h * 0.62, 6, 3.2, 0, '#ffd0a6');
      for (let i = 0; i < 6; i++) {
        drawWrappedEllipse(
          tctx,
          tileW,
          rand() * tileW,
          h * (0.28 + rand() * 0.44),
          10 + rand() * 14,
          3.2,
          0,
          'rgba(255,245,232,0.45)',
        );
      }
      break;
    }
    case 'neptune': {
      for (let i = 0; i < 7; i++) {
        tctx.fillStyle = i % 2 === 0 ? 'rgba(92, 152, 255, 0.34)' : 'rgba(14, 34, 128, 0.42)';
        tctx.fillRect(0, i * (h / 7), tileW, h / 7);
      }
      drawWrappedEllipse(tctx, tileW, tileW * 0.55, h * 0.54, 17, 10, 0, 'rgba(12, 24, 96, 0.72)');
      for (let i = 0; i < 10; i++) {
        drawWrappedEllipse(
          tctx,
          tileW,
          rand() * tileW,
          h * (0.2 + rand() * 0.6),
          14 + rand() * 20,
          2.6 + rand() * 2.5,
          0,
          'rgba(204, 232, 255, 0.48)',
        );
      }
      break;
    }
    case 'moon': {
      for (let i = 0; i < 9; i++) {
        drawWrappedEllipse(
          tctx,
          tileW,
          rand() * tileW,
          h * (0.22 + rand() * 0.56),
          18 + rand() * 22,
          12 + rand() * 14,
          rand() * 0.6,
          'rgba(78, 86, 108, 0.46)',
        );
      }
      for (let i = 0; i < 14; i++) {
        const x = rand() * tileW;
        const y = h * (0.14 + rand() * 0.72);
        const r = 4 + rand() * 8;
        drawWrappedEllipse(tctx, tileW, x + 1, y + 1, r, r, 0, 'rgba(245, 248, 255, 0.35)');
        drawWrappedEllipse(tctx, tileW, x, y, r * 0.9, r * 0.9, 0, 'rgba(92, 98, 118, 0.52)');
        drawWrappedEllipse(tctx, tileW, x - 0.8, y - 0.8, r * 0.65, r * 0.65, 0, 'rgba(182, 190, 208, 0.34)');
      }
      break;
    }
    case 'sun': {
      for (let i = 0; i < 24; i++) {
        const x = rand() * tileW;
        const y = h * (0.08 + rand() * 0.84);
        const r = 8 + rand() * 16;
        drawWrappedEllipse(
          tctx,
          tileW,
          x,
          y,
          r,
          r * 0.82,
          0,
          i % 3 === 0 ? 'rgba(255, 250, 196, 0.58)' : 'rgba(214, 78, 0, 0.34)',
        );
      }
      drawWrappedEllipse(tctx, tileW, tileW * 0.35, h * 0.48, 6, 4.5, 0.2, 'rgba(130, 38, 0, 0.65)');
      drawWrappedEllipse(tctx, tileW, tileW * 0.74, h * 0.58, 5, 3.8, -0.1, 'rgba(130, 38, 0, 0.55)');
      break;
    }
    case 'uranus': {
      for (let i = 0; i < 6; i++) {
        tctx.fillStyle = i % 2 === 0 ? 'rgba(220, 255, 255, 0.22)' : 'rgba(42, 146, 162, 0.28)';
        tctx.fillRect(0, i * (h / 6), tileW, h / 6);
      }
      for (let i = 0; i < 8; i++) {
        drawWrappedEllipse(
          tctx,
          tileW,
          rand() * tileW,
          h * (0.18 + rand() * 0.64),
          22 + rand() * 18,
          3.8,
          0,
          'rgba(240, 255, 255, 0.34)',
        );
      }
      break;
    }
    case 'blackhole': {
      tctx.fillStyle = '#090214';
      tctx.fillRect(0, 0, tileW, h);
      for (let i = 0; i < 16; i++) {
        drawWrappedEllipse(
          tctx,
          tileW,
          rand() * tileW,
          h * (0.12 + rand() * 0.76),
          20 + rand() * 24,
          4 + rand() * 5,
          -0.18,
          i % 2 === 0 ? 'rgba(208, 108, 255, 0.48)' : 'rgba(255, 164, 240, 0.34)',
        );
      }
      break;
    }
    case 'prism': {
      // 无缝循环七彩极光棱镜纹理
      const rainbow = tctx.createLinearGradient(0, 0, tileW, 0);
      rainbow.addColorStop(0.0, '#ff5ea8');
      rainbow.addColorStop(0.16, '#ffb84d');
      rainbow.addColorStop(0.33, '#fff066');
      rainbow.addColorStop(0.5, '#59ffa4');
      rainbow.addColorStop(0.67, '#4fd8ff');
      rainbow.addColorStop(0.84, '#9a66ff');
      rainbow.addColorStop(1.0, '#ff5ea8');
      tctx.fillStyle = rainbow;
      tctx.fillRect(0, 0, tileW, h);
      // 柔和斜向极光亮带
      for (let i = 0; i < 12; i++) {
        drawWrappedEllipse(
          tctx,
          tileW,
          rand() * tileW,
          h * (0.15 + rand() * 0.7),
          16 + rand() * 20,
          4 + rand() * 5,
          -0.32,
          i % 2 === 0 ? 'rgba(255, 255, 255, 0.56)' : 'rgba(255, 255, 210, 0.34)',
        );
      }
      // 菱形晶芒高光点
      for (let i = 0; i < 10; i++) {
        const px = rand() * tileW;
        const py = h * (0.18 + rand() * 0.64);
        drawWrappedEllipse(tctx, tileW, px, py, 3.2, 3.2, 0, '#ffffff');
      }
      break;
    }
  }

  ctx.drawImage(tile, 0, 0);
  ctx.drawImage(tile, tileW, 0);

  stripCache.set(planetId, canvas);
  return canvas;
}

/**
 * @param {CanvasRenderingContext2D} ctx
 * @param {PlanetId} planetId
 * @param {number} cx
 * @param {number} cy
 * @param {number} r
 * @param {number} spinPhase
 */
function paintSpinningSphereSurface(ctx, planetId, cx, cy, r, spinPhase) {
  const def = PLANET_MAP[planetId] ?? PLANETS[0];
  const strip = getPlanetTextureStrip(planetId);
  const tileW = strip.width / 2;
  const scrollNorm = ((spinPhase * def.spinRate) % 1 + 1) % 1;
  const sx = scrollNorm * tileW;

  ctx.drawImage(strip, sx, 0, tileW * 0.62, strip.height, cx - r, cy - r, r * 2, r * 2);

  if (planetId === 'blackhole') {
    const bh = ctx.createRadialGradient(cx, cy, r * 0.3, cx, cy, r * 0.85);
    bh.addColorStop(0, '#000000');
    bh.addColorStop(0.55, '#06010f');
    bh.addColorStop(0.75, 'rgba(220, 128, 255, 0.7)');
    bh.addColorStop(1, 'rgba(120, 40, 220, 0)');
    ctx.fillStyle = bh;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.85, 0, Math.PI * 2);
    ctx.fill();
  }

  if (planetId !== 'sun') {
    const shade = ctx.createRadialGradient(
      cx - r * 0.36,
      cy - r * 0.34,
      r * 0.14,
      cx + r * 0.12,
      cy + r * 0.12,
      r * 1.18,
    );
    shade.addColorStop(0, 'rgba(255, 255, 255, 0.24)');
    shade.addColorStop(0.42, 'rgba(255, 255, 255, 0)');
    shade.addColorStop(0.76, 'rgba(4, 8, 24, 0.34)');
    shade.addColorStop(1, 'rgba(2, 4, 16, 0.72)');
    ctx.fillStyle = shade;
    ctx.fillRect(cx - r - 2, cy - r - 2, r * 2 + 4, r * 2 + 4);
  } else {
    const sunCore = ctx.createRadialGradient(cx - r * 0.2, cy - r * 0.2, r * 0.05, cx, cy, r * 1.05);
    sunCore.addColorStop(0, 'rgba(255, 255, 232, 0.42)');
    sunCore.addColorStop(0.65, 'rgba(255, 190, 40, 0)');
    sunCore.addColorStop(1, 'rgba(196, 62, 0, 0.35)');
    ctx.fillStyle = sunCore;
    ctx.fillRect(cx - r - 2, cy - r - 2, r * 2 + 4, r * 2 + 4);
  }

  const rimGrad = ctx.createRadialGradient(cx, cy, r * 0.76, cx, cy, r);
  rimGrad.addColorStop(0, 'rgba(255,255,255,0)');
  rimGrad.addColorStop(1, def.rim);
  ctx.save();
  ctx.globalAlpha = 0.28;
  ctx.fillStyle = rimGrad;
  ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
  ctx.restore();
}

/**
 * @param {CanvasRenderingContext2D} ctx
 * @param {PlanetDef} def
 * @param {number} cx
 * @param {number} cy
 * @param {number} r
 * @param {'back' | 'front'} half
 */
function paintRingHalf(ctx, def, cx, cy, r, half) {
  if (!def.ringColor) return;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(def.tilt ?? -0.32);

  const a0 = half === 'back' ? Math.PI * 1.0 : 0;
  const a1 = half === 'back' ? Math.PI * 2.0 : Math.PI;

  ctx.strokeStyle = def.ringColor;
  ctx.globalAlpha = half === 'back' ? 0.5 : 0.92;
  ctx.lineWidth = Math.max(2, r * (def.id === 'blackhole' ? 0.2 : 0.16));
  ctx.beginPath();
  ctx.ellipse(0, 0, r * 1.46, r * 0.34, 0, a0, a1);
  ctx.stroke();

  if (def.ringColor2) {
    ctx.strokeStyle = def.ringColor2;
    ctx.lineWidth = Math.max(1.2, r * 0.09);
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.24, r * 0.26, 0, a0, a1);
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * 实时绘制一颗完整左右自转的发光星球
 * @param {CanvasRenderingContext2D} ctx
 * @param {PlanetId} planetId
 * @param {number} cx
 * @param {number} cy
 * @param {number} r
 * @param {number} spinPhase
 * @param {number} [alpha]
 */
export function drawSpinningPlanet(ctx, planetId, cx, cy, r, spinPhase, alpha = 1) {
  const def = PLANET_MAP[planetId] ?? PLANETS[0];
  ctx.save();
  ctx.globalAlpha = alpha;

  const halo = ctx.createRadialGradient(cx, cy, r * 0.55, cx, cy, r * 1.46);
  if (planetId === 'prism') {
    const hue = ((spinPhase * 95) % 360 + 360) % 360;
    halo.addColorStop(0, `hsla(${hue.toFixed(0)}, 100%, 74%, 0.85)`);
    halo.addColorStop(0.55, `hsla(${((hue + 110) % 360).toFixed(0)}, 100%, 66%, 0.38)`);
  } else {
    halo.addColorStop(0, def.glow);
  }
  halo.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 1.46, 0, Math.PI * 2);
  ctx.fill();

  paintRingHalf(ctx, def, cx, cy, r, 'back');

  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.clip();
  paintSpinningSphereSurface(ctx, planetId, cx, cy, r, spinPhase);
  ctx.restore();

  ctx.strokeStyle = def.rim;
  ctx.globalAlpha = alpha * 0.52;
  ctx.lineWidth = Math.max(1, r * 0.045);
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.globalAlpha = alpha;

  paintRingHalf(ctx, def, cx, cy, r, 'front');

  if (planetId === 'prism') {
    // 十字流光星芒
    const sparkR = r * (0.42 + 0.14 * Math.sin(spinPhase * 5.2));
    const sx = cx - r * 0.34;
    const sy = cy - r * 0.32;
    ctx.save();
    ctx.strokeStyle = '#ffffff';
    ctx.globalAlpha = alpha * 0.9;
    ctx.lineWidth = Math.max(1.5, r * 0.06);
    ctx.beginPath();
    ctx.moveTo(sx - sparkR, sy);
    ctx.lineTo(sx + sparkR, sy);
    ctx.moveTo(sx, sy - sparkR);
    ctx.lineTo(sx, sy + sparkR);
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}

/**
 * 方向 A 饱满 1/3 球面拼块路径（外圆弧 + 轻微能量折线裂纹）
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} cx
 * @param {number} cy
 * @param {number} r
 * @param {0 | 1 | 2} variant
 * @param {boolean} [tight]
 */
function traceFullShardPath(ctx, cx, cy, r, variant, tight = false) {
  const span = (Math.PI * 2) / 3;
  const gap = tight ? 0.035 : 0.06;
  const a0 = -Math.PI / 2 + variant * span + gap / 2;
  const a1 = a0 + span - gap;
  const mid = (a0 + a1) / 2;

  ctx.beginPath();
  ctx.arc(cx, cy, r, a0, a1, false);
  const p1 = { x: cx + Math.cos(a1) * r * 0.48, y: cy + Math.sin(a1) * r * 0.48 };
  const pCenter = { x: cx + Math.cos(mid) * (tight ? 1 : r * 0.05), y: cy + Math.sin(mid) * (tight ? 1 : r * 0.05) };
  const p2 = { x: cx + Math.cos(a0) * r * 0.48, y: cy + Math.sin(a0) * r * 0.48 };
  ctx.lineTo(p1.x, p1.y);
  ctx.lineTo(pCenter.x, pCenter.y);
  ctx.lineTo(p2.x, p2.y);
  ctx.closePath();
  return { a0, a1, mid };
}

/**
 * 实时绘制一块居中的、饱满的、内部左右自转的 1/3 球面星球碎片（方向 A）
 * @param {CanvasRenderingContext2D} ctx
 * @param {PlanetId} planetId
 * @param {0 | 1 | 2} variant
 * @param {number} cx
 * @param {number} cy
 * @param {number} r
 * @param {number} spinPhase
 * @param {number} [brightness]
 */
export function drawSpinningShard(ctx, planetId, variant, cx, cy, r, spinPhase, brightness = 1) {
  const def = PLANET_MAP[planetId] ?? PLANETS[0];
  const v = /** @type {0 | 1 | 2} */ (((variant % 3) + 3) % 3);
  const span = (Math.PI * 2) / 3;
  const mid = -Math.PI / 2 + v * span + span / 2;

  const sphereX = cx - Math.cos(mid) * r * 0.48;
  const sphereY = cy - Math.sin(mid) * r * 0.48;

  ctx.save();

  const halo = ctx.createRadialGradient(cx, cy, r * 0.1, cx, cy, r * 1.06);
  if (planetId === 'prism') {
    const hue = ((spinPhase * 110) % 360 + 360) % 360;
    halo.addColorStop(0, `hsla(${hue.toFixed(0)}, 100%, 72%, 0.85)`);
  } else {
    halo.addColorStop(0, def.glow);
  }
  halo.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 1.06, 0, Math.PI * 2);
  ctx.fill();

  if (planetId === 'blackhole' && brightness > 0.5) {
    // 紫黑引力波脉冲环提示高危特殊星
    const wave = (spinPhase * 0.9) % 1;
    ctx.save();
    ctx.strokeStyle = `rgba(216, 128, 255, ${(0.55 * (1 - wave) * brightness).toFixed(3)})`;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(cx, cy, r * (0.48 + wave * 0.56), 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  ctx.save();
  traceFullShardPath(ctx, sphereX, sphereY, r, v, false);
  ctx.clip();
  paintSpinningSphereSurface(ctx, planetId, sphereX, sphereY, r, spinPhase);

  if (brightness < 0.99) {
    ctx.fillStyle = `rgba(6, 10, 28, ${Math.min(0.68, (1 - brightness) * 1.05).toFixed(3)})`;
    ctx.fillRect(cx - r * 1.6, cy - r * 1.6, r * 3.2, r * 3.2);
  }
  ctx.restore();

  if (def.ringColor && brightness > 0.45) {
    ctx.save();
    ctx.strokeStyle = def.ringColor;
    ctx.globalAlpha = 0.65 * brightness;
    ctx.lineWidth = Math.max(1.5, r * 0.11);
    ctx.beginPath();
    ctx.ellipse(sphereX, sphereY, r * 1.28, r * 0.3, def.tilt ?? -0.32, mid - 0.55, mid + 0.55);
    ctx.stroke();
    ctx.restore();
  }

  ctx.save();
  traceFullShardPath(ctx, sphereX, sphereY, r, v, false);
  ctx.strokeStyle = def.accent;
  ctx.globalAlpha = 0.86 * brightness;
  ctx.lineWidth = Math.max(1.6, r * 0.068);
  ctx.shadowColor = def.mid;
  ctx.shadowBlur = brightness > 0.85 ? 8 : 2;
  ctx.stroke();
  ctx.restore();

  ctx.restore();
}

/**
 * 绘制顶部目标星球槽：半透明自转星球轮廓 + 已点亮的 1/3 拼合扇区 + 外圈 3 段凹槽
 * @param {CanvasRenderingContext2D} ctx
 * @param {PlanetId} planetId
 * @param {number} cx
 * @param {number} cy
 * @param {number} radius
 * @param {number[]} filledVariants
 * @param {number} spinPhase
 * @param {number} [glowPulse]
 */
export function drawTargetPlanet(ctx, planetId, cx, cy, radius, filledVariants, spinPhase, glowPulse = 0) {
  const def = PLANET_MAP[planetId] ?? PLANETS[0];

  ctx.save();

  const ringR = radius * 1.22;
  const gap = 0.18;
  const segSpan = (Math.PI * 2) / 3;
  for (let i = 0; i < 3; i++) {
    const a0 = -Math.PI / 2 + i * segSpan + gap / 2;
    const a1 = a0 + segSpan - gap;
    const active = filledVariants.includes(i) || i < filledVariants.length;
    ctx.beginPath();
    ctx.arc(cx, cy, ringR, a0, a1);
    ctx.lineCap = 'round';
    ctx.lineWidth = Math.max(2.8, radius * 0.17);
    if (active) {
      ctx.strokeStyle = def.accent;
      ctx.shadowColor = def.mid;
      ctx.shadowBlur = 9 + glowPulse * 10;
    } else {
      ctx.strokeStyle = 'rgba(255,255,255,0.18)';
      ctx.shadowBlur = 0;
    }
    ctx.stroke();
  }
  ctx.shadowBlur = 0;

  drawSpinningPlanet(ctx, planetId, cx, cy, radius, spinPhase, 0.28 + glowPulse * 0.12);

  ctx.strokeStyle = def.rim;
  ctx.globalAlpha = 0.45;
  ctx.lineWidth = 1.3;
  ctx.setLineDash([4, 3]);
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.globalAlpha = 1;

  const fillCount = Math.min(3, filledVariants.length);
  for (let k = 0; k < fillCount; k++) {
    const v = /** @type {0 | 1 | 2} */ ((((filledVariants[k] ?? k) % 3) + 3) % 3);
    ctx.save();
    traceFullShardPath(ctx, cx, cy, radius * 1.02, v, true);
    ctx.clip();
    paintSpinningSphereSurface(ctx, planetId, cx, cy, radius * 1.02, spinPhase);
    ctx.restore();

    ctx.save();
    traceFullShardPath(ctx, cx, cy, radius * 1.02, v, true);
    ctx.strokeStyle = def.accent;
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore();
}
