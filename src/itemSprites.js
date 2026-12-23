// @ts-check
/**
 * 15 种 2.5D 立体手绘矢量小物件离屏缓存模块（星控消消乐 · Planet Jam v3.0.1）
 * - 完全不依赖 Emoji 字体，100% 解决 iOS Safari 渐变画笔下 Emoji 透明消失的问题！
 * - 3 种技能物品（mountain / hourglass / rocket）自带柔和金色光环，一眼辨识
 */

/** @typedef {import('./planets.js').ItemId} ItemId */

/** @type {Map<string, HTMLCanvasElement>} */
const cache = new Map();

/**
 * 创建圆角矩形路径
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} x
 * @param {number} y
 * @param {number} w
 * @param {number} h
 * @param {number} r
 */
function rr(ctx, x, y, w, h, r) {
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
 * @param {number} r
 * @param {string} color
 */
function drawSkillHalo(ctx, cx, cy, r, color) {
  const g = ctx.createRadialGradient(cx, cy, r * 0.35, cx, cy, r * 1.16);
  g.addColorStop(0, color);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 1.16, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.strokeStyle = 'rgba(255, 224, 102, 0.85)';
  ctx.lineWidth = 3;
  ctx.setLineDash([7, 5]);
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.96, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

/**
 * 绘制五角星路径
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} cx
 * @param {number} cy
 * @param {number} spikes
 * @param {number} outerR
 * @param {number} innerR
 */
function starPath(ctx, cx, cy, spikes, outerR, innerR) {
  let rot = (Math.PI / 2) * 3;
  const step = Math.PI / spikes;
  ctx.beginPath();
  ctx.moveTo(cx, cy - outerR);
  for (let i = 0; i < spikes; i++) {
    ctx.lineTo(cx + Math.cos(rot) * outerR, cy + Math.sin(rot) * outerR);
    rot += step;
    ctx.lineTo(cx + Math.cos(rot) * innerR, cy + Math.sin(rot) * innerR);
    rot += step;
  }
  ctx.closePath();
}

/**
 * 绘制指定物件的 2.5D 矢量造型（画布坐标 0..128）
 * @param {CanvasRenderingContext2D} ctx
 * @param {ItemId} itemId
 */
function paintItem(ctx, itemId) {
  const cx = 64;
  const cy = 64;

  // 通用柔和底影增强与 3D 星球背景的分离度
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.52)';
  ctx.shadowBlur = 10;
  ctx.shadowOffsetY = 5;

  switch (itemId) {
    case 'mountain': {
      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;
      drawSkillHalo(ctx, cx, cy, 52, 'rgba(255, 214, 102, 0.65)');
      // 后峰（深灰蓝）
      const bg = ctx.createLinearGradient(34, 30, 64, 96);
      bg.addColorStop(0, '#9ba8b8');
      bg.addColorStop(1, '#434d5e');
      ctx.beginPath();
      ctx.moveTo(16, 94);
      ctx.lineTo(48, 36);
      ctx.lineTo(80, 94);
      ctx.closePath();
      ctx.fillStyle = bg;
      ctx.fill();
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = '#ffffff';
      ctx.lineJoin = 'round';
      ctx.stroke();
      // 前主峰（暖岩灰）
      const fg = ctx.createLinearGradient(64, 24, 92, 98);
      fg.addColorStop(0, '#b5a79a');
      fg.addColorStop(1, '#574a42');
      ctx.beginPath();
      ctx.moveTo(32, 98);
      ctx.lineTo(74, 24);
      ctx.lineTo(114, 98);
      ctx.closePath();
      ctx.fillStyle = fg;
      ctx.fill();
      ctx.stroke();
      // 雪顶锯齿
      ctx.beginPath();
      ctx.moveTo(74, 24);
      ctx.lineTo(56, 56);
      ctx.lineTo(66, 50);
      ctx.lineTo(74, 59);
      ctx.lineTo(84, 50);
      ctx.lineTo(93, 56);
      ctx.closePath();
      ctx.fillStyle = '#f4f9ff';
      ctx.fill();
      // 小峰雪顶
      ctx.beginPath();
      ctx.moveTo(48, 36);
      ctx.lineTo(36, 58);
      ctx.lineTo(45, 53);
      ctx.lineTo(51, 59);
      ctx.lineTo(60, 56);
      ctx.closePath();
      ctx.fillStyle = '#e6f2ff';
      ctx.fill();
      break;
    }

    case 'hourglass': {
      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;
      drawSkillHalo(ctx, cx, cy, 52, 'rgba(255, 224, 92, 0.72)');
      // 玻璃腰身
      const glass = ctx.createLinearGradient(42, 24, 86, 104);
      glass.addColorStop(0, '#e8fbff');
      glass.addColorStop(1, '#79d0eb');
      ctx.beginPath();
      ctx.moveTo(38, 28);
      ctx.lineTo(90, 28);
      ctx.bezierCurveTo(90, 52, 72, 58, 70, 64);
      ctx.bezierCurveTo(72, 70, 90, 76, 90, 100);
      ctx.lineTo(38, 100);
      ctx.bezierCurveTo(38, 76, 56, 70, 58, 64);
      ctx.bezierCurveTo(56, 58, 38, 52, 38, 28);
      ctx.closePath();
      ctx.fillStyle = glass;
      ctx.fill();
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = '#ffffff';
      ctx.stroke();
      // 上下金沙
      ctx.fillStyle = '#ffbf2e';
      ctx.beginPath();
      ctx.moveTo(46, 38);
      ctx.lineTo(82, 38);
      ctx.quadraticCurveTo(76, 56, 64, 59);
      ctx.quadraticCurveTo(52, 56, 46, 38);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(44, 96);
      ctx.quadraticCurveTo(64, 70, 84, 96);
      ctx.closePath();
      ctx.fill();
      // 下落细沙线
      ctx.strokeStyle = '#ffe066';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(64, 58);
      ctx.lineTo(64, 86);
      ctx.stroke();
      // 上下木金盖板
      const cap = ctx.createLinearGradient(30, 18, 98, 32);
      cap.addColorStop(0, '#ffe48a');
      cap.addColorStop(1, '#c47612');
      ctx.fillStyle = cap;
      rr(ctx, 30, 18, 68, 14, 7);
      ctx.fill();
      ctx.strokeStyle = '#fff8d6';
      ctx.lineWidth = 2.5;
      ctx.stroke();
      rr(ctx, 30, 96, 68, 14, 7);
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'rocket': {
      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;
      drawSkillHalo(ctx, cx, cy, 52, 'rgba(92, 224, 255, 0.72)');
      ctx.translate(cx, cy);
      ctx.rotate(-0.62);
      // 尾焰
      const fl = ctx.createLinearGradient(0, 26, 0, 56);
      fl.addColorStop(0, '#fff7a8');
      fl.addColorStop(0.5, '#ff8e2b');
      fl.addColorStop(1, '#ff3b30');
      ctx.beginPath();
      ctx.moveTo(-12, 26);
      ctx.quadraticCurveTo(0, 62, 12, 26);
      ctx.closePath();
      ctx.fillStyle = fl;
      ctx.fill();
      // 左右红翼
      ctx.fillStyle = '#ff4d5a';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.moveTo(-16, 6);
      ctx.lineTo(-34, 28);
      ctx.lineTo(-14, 26);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(16, 6);
      ctx.lineTo(34, 28);
      ctx.lineTo(14, 26);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // 银白箭身
      const body = ctx.createLinearGradient(-18, -42, 18, 28);
      body.addColorStop(0, '#ffffff');
      body.addColorStop(1, '#c8d6eb');
      ctx.beginPath();
      ctx.moveTo(0, -46);
      ctx.quadraticCurveTo(24, -18, 16, 26);
      ctx.lineTo(-16, 26);
      ctx.quadraticCurveTo(-24, -18, 0, -46);
      ctx.closePath();
      ctx.fillStyle = body;
      ctx.fill();
      ctx.stroke();
      // 红尖头
      ctx.beginPath();
      ctx.moveTo(0, -46);
      ctx.quadraticCurveTo(14, -30, 14, -20);
      ctx.lineTo(-14, -20);
      ctx.quadraticCurveTo(-14, -30, 0, -46);
      ctx.closePath();
      ctx.fillStyle = '#ff4d5a';
      ctx.fill();
      // 蓝舷窗
      ctx.beginPath();
      ctx.arc(0, -2, 9.5, 0, Math.PI * 2);
      ctx.fillStyle = '#4ad2ff';
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#e8f4ff';
      ctx.stroke();
      break;
    }

    case 'tree': {
      // 树干
      ctx.fillStyle = '#7d4b26';
      ctx.strokeStyle = '#fff5e6';
      ctx.lineWidth = 2.5;
      rr(ctx, 54, 82, 20, 26, 4);
      ctx.fill();
      ctx.stroke();
      // 三层叠翠树冠
      const layers = [
        [24, 86, 64, 46, 104, 86, '#1b8a4e', '#45d47b'],
        [30, 66, 64, 28, 98, 66, '#23a85f', '#6be892'],
        [38, 46, 64, 14, 90, 46, '#2ec970', '#96ffba'],
      ];
      for (const [x1, y1, tx, ty, x2, y2, c1, c2] of layers) {
        const g = ctx.createLinearGradient(tx, ty, tx, y1);
        g.addColorStop(0, /** @type {string} */ (c2));
        g.addColorStop(1, /** @type {string} */ (c1));
        ctx.beginPath();
        ctx.moveTo(/** @type {number} */ (x1), /** @type {number} */ (y1));
        ctx.lineTo(/** @type {number} */ (tx), /** @type {number} */ (ty));
        ctx.lineTo(/** @type {number} */ (x2), /** @type {number} */ (y2));
        ctx.closePath();
        ctx.fillStyle = g;
        ctx.fill();
        ctx.lineWidth = 3.2;
        ctx.strokeStyle = '#ffffff';
        ctx.lineJoin = 'round';
        ctx.stroke();
      }
      break;
    }

    case 'cloud': {
      const g = ctx.createLinearGradient(24, 34, 96, 94);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(1, '#b8dcf8');
      ctx.fillStyle = g;
      ctx.strokeStyle = '#e8f7ff';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(38, 72, 20, Math.PI * 0.5, Math.PI * 1.45);
      ctx.arc(58, 52, 24, Math.PI * 0.92, Math.PI * 1.9);
      ctx.arc(84, 58, 19, Math.PI * 1.15, Math.PI * 2.05);
      ctx.arc(92, 74, 18, Math.PI * 1.45, Math.PI * 0.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // 可爱微笑弧
      ctx.strokeStyle = '#5f90be';
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(64, 72, 8, 0.2, Math.PI - 0.2);
      ctx.stroke();
      break;
    }

    case 'whale': {
      // 头顶水花
      ctx.strokeStyle = '#a8ecff';
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(56, 36);
      ctx.quadraticCurveTo(48, 18, 36, 26);
      ctx.moveTo(60, 36);
      ctx.quadraticCurveTo(68, 18, 80, 26);
      ctx.stroke();
      // 尾鳍
      ctx.fillStyle = '#1f6fd4';
      ctx.strokeStyle = '#e0f6ff';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(92, 74);
      ctx.lineTo(114, 52);
      ctx.lineTo(106, 72);
      ctx.lineTo(116, 90);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // 圆润鲸身
      const wg = ctx.createLinearGradient(22, 38, 92, 96);
      wg.addColorStop(0, '#62c4ff');
      wg.addColorStop(1, '#1a5bb8');
      ctx.fillStyle = wg;
      ctx.beginPath();
      ctx.ellipse(58, 72, 40, 28, -0.06, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // 浅蓝肚皮
      ctx.fillStyle = '#d4f1ff';
      ctx.beginPath();
      ctx.ellipse(52, 86, 26, 12, 0.04, 0, Math.PI);
      ctx.fill();
      // 大眼睛
      ctx.fillStyle = '#102448';
      ctx.beginPath();
      ctx.arc(38, 69, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(36.8, 67.5, 1.8, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'house': {
      // 墙体
      const wall = ctx.createLinearGradient(30, 56, 98, 106);
      wall.addColorStop(0, '#fff2d8');
      wall.addColorStop(1, '#e8c28c');
      ctx.fillStyle = wall;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3.2;
      rr(ctx, 28, 56, 72, 48, 8);
      ctx.fill();
      ctx.stroke();
      // 红屋顶
      const roof = ctx.createLinearGradient(18, 22, 110, 62);
      roof.addColorStop(0, '#ff7b6b');
      roof.addColorStop(1, '#c9332b');
      ctx.beginPath();
      ctx.moveTo(16, 62);
      ctx.lineTo(64, 20);
      ctx.lineTo(112, 62);
      ctx.closePath();
      ctx.fillStyle = roof;
      ctx.fill();
      ctx.lineJoin = 'round';
      ctx.stroke();
      // 烟囱
      ctx.fillStyle = '#d95b43';
      rr(ctx, 82, 24, 14, 22, 3);
      ctx.fill();
      ctx.stroke();
      // 木门与暖黄亮窗
      ctx.fillStyle = '#8e4f28';
      rr(ctx, 54, 72, 20, 32, 6);
      ctx.fill();
      ctx.fillStyle = '#ffe273';
      rr(ctx, 36, 66, 13, 13, 3);
      ctx.fill();
      rr(ctx, 79, 66, 13, 13, 3);
      ctx.fill();
      break;
    }

    case 'flower': {
      // 五瓣粉樱花
      for (let i = 0; i < 5; i++) {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate((i * Math.PI * 2) / 5 - Math.PI / 2);
        const pg = ctx.createRadialGradient(0, -24, 4, 0, -24, 24);
        pg.addColorStop(0, '#ffe8f4');
        pg.addColorStop(1, '#ff6ea8');
        ctx.fillStyle = pg;
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(0, -24, 16, 22, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
      // 金黄花蕊
      const stg = ctx.createRadialGradient(cx - 4, cy - 4, 2, cx, cy, 16);
      stg.addColorStop(0, '#fff7b8');
      stg.addColorStop(1, '#ffa826');
      ctx.fillStyle = stg;
      ctx.beginPath();
      ctx.arc(cx, cy, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.5;
      ctx.stroke();
      break;
    }

    case 'volcano': {
      // 火山烟羽
      ctx.fillStyle = 'rgba(220, 226, 240, 0.78)';
      ctx.beginPath();
      ctx.arc(54, 26, 12, 0, Math.PI * 2);
      ctx.arc(72, 20, 14, 0, Math.PI * 2);
      ctx.arc(88, 28, 10, 0, Math.PI * 2);
      ctx.fill();
      // 山体
      const vg = ctx.createLinearGradient(22, 42, 106, 102);
      vg.addColorStop(0, '#784844');
      vg.addColorStop(1, '#3b2428');
      ctx.beginPath();
      ctx.moveTo(16, 102);
      ctx.lineTo(48, 42);
      ctx.lineTo(80, 42);
      ctx.lineTo(112, 102);
      ctx.closePath();
      ctx.fillStyle = vg;
      ctx.fill();
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = '#ffd2b8';
      ctx.lineJoin = 'round';
      ctx.stroke();
      // 喷涌熔岩
      const lg = ctx.createLinearGradient(64, 34, 64, 88);
      lg.addColorStop(0, '#fff5a0');
      lg.addColorStop(0.4, '#ff7b24');
      lg.addColorStop(1, '#d9261c');
      ctx.fillStyle = lg;
      ctx.beginPath();
      ctx.moveTo(46, 42);
      ctx.quadraticCurveTo(64, 30, 82, 42);
      ctx.lineTo(74, 72);
      ctx.lineTo(66, 56);
      ctx.lineTo(58, 80);
      ctx.lineTo(52, 58);
      ctx.closePath();
      ctx.fill();
      break;
    }

    case 'crystal': {
      // 多面亮青钻石
      const dg = ctx.createLinearGradient(22, 20, 106, 108);
      dg.addColorStop(0, '#e8ffff');
      dg.addColorStop(0.45, '#4ee4ff');
      dg.addColorStop(1, '#1c6bd9');
      ctx.beginPath();
      ctx.moveTo(40, 24);
      ctx.lineTo(88, 24);
      ctx.lineTo(108, 52);
      ctx.lineTo(64, 106);
      ctx.lineTo(20, 52);
      ctx.closePath();
      ctx.fillStyle = dg;
      ctx.fill();
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = '#ffffff';
      ctx.lineJoin = 'round';
      ctx.stroke();
      // 切面高光
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      ctx.beginPath();
      ctx.moveTo(40, 24);
      ctx.lineTo(64, 24);
      ctx.lineTo(64, 52);
      ctx.lineTo(20, 52);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(44, 52);
      ctx.lineTo(84, 52);
      ctx.lineTo(64, 106);
      ctx.closePath();
      ctx.fillStyle = 'rgba(18, 92, 198, 0.35)';
      ctx.fill();
      break;
    }

    case 'meteor': {
      // 燃烧尾焰
      const tg = ctx.createLinearGradient(108, 20, 38, 86);
      tg.addColorStop(0, '#fff29c');
      tg.addColorStop(0.45, '#ff8e2b');
      tg.addColorStop(1, 'rgba(255, 62, 32, 0)');
      ctx.beginPath();
      ctx.moveTo(32, 66);
      ctx.lineTo(108, 16);
      ctx.lineTo(114, 34);
      ctx.lineTo(58, 98);
      ctx.closePath();
      ctx.fillStyle = tg;
      ctx.fill();
      // 陨石球
      const mg = ctx.createRadialGradient(38, 72, 6, 48, 80, 30);
      mg.addColorStop(0, '#ffd4a3');
      mg.addColorStop(0.5, '#b86238');
      mg.addColorStop(1, '#54261a');
      ctx.fillStyle = mg;
      ctx.beginPath();
      ctx.arc(48, 80, 28, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#fff1d6';
      ctx.lineWidth = 3.2;
      ctx.stroke();
      // 坑洞
      ctx.fillStyle = 'rgba(72, 28, 18, 0.55)';
      ctx.beginPath();
      ctx.arc(40, 74, 6, 0, Math.PI * 2);
      ctx.arc(58, 86, 5, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'ufo': {
      // 底部微光束
      const bg = ctx.createLinearGradient(64, 72, 64, 112);
      bg.addColorStop(0, 'rgba(130, 255, 204, 0.72)');
      bg.addColorStop(1, 'rgba(130, 255, 204, 0)');
      ctx.beginPath();
      ctx.moveTo(46, 74);
      ctx.lineTo(82, 74);
      ctx.lineTo(96, 112);
      ctx.lineTo(32, 112);
      ctx.closePath();
      ctx.fillStyle = bg;
      ctx.fill();
      // 绿色穹顶
      const dg = ctx.createRadialGradient(54, 42, 4, 64, 52, 28);
      dg.addColorStop(0, '#d8ffe8');
      dg.addColorStop(1, '#36c98e');
      ctx.fillStyle = dg;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(64, 56, 26, Math.PI, Math.PI * 2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // 银色碟盘
      const sg = ctx.createLinearGradient(16, 52, 112, 76);
      sg.addColorStop(0, '#eef4ff');
      sg.addColorStop(0.5, '#9ab2d4');
      sg.addColorStop(1, '#4c5f82');
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.ellipse(64, 64, 46, 16, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // 彩灯
      for (const [lx, col] of [[34, '#ffe066'], [54, '#ff70b8'], [74, '#58e2ff'], [94, '#ffe066']]) {
        ctx.fillStyle = /** @type {string} */ (col);
        ctx.beginPath();
        ctx.arc(/** @type {number} */ (lx), 66, 4.5, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }

    case 'astronaut': {
      // 背包
      ctx.fillStyle = '#c4d2eb';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.8;
      rr(ctx, 28, 60, 18, 36, 6);
      ctx.fill();
      ctx.stroke();
      // 身体
      ctx.fillStyle = '#f2f6ff';
      rr(ctx, 42, 66, 44, 40, 14);
      ctx.fill();
      ctx.stroke();
      // 胸前彩色徽章
      ctx.fillStyle = '#ff6b5e';
      ctx.fillRect(54, 78, 20, 10);
      // 大圆头盔
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(64, 44, 28, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // 深蓝反光面罩
      const vis = ctx.createLinearGradient(44, 30, 84, 58);
      vis.addColorStop(0, '#58d2ff');
      vis.addColorStop(0.6, '#1a3878');
      vis.addColorStop(1, '#0d1a3d');
      ctx.fillStyle = vis;
      rr(ctx, 44, 30, 40, 26, 12);
      ctx.fill();
      // 反光条
      ctx.fillStyle = 'rgba(255,255,255,0.6)';
      ctx.beginPath();
      ctx.ellipse(54, 38, 6, 3, -0.5, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'satellite': {
      ctx.translate(cx, cy);
      ctx.rotate(-0.45);
      // 左右太阳能蓝板
      ctx.fillStyle = '#2d7ef0';
      ctx.strokeStyle = '#d4ecff';
      ctx.lineWidth = 3;
      rr(ctx, -50, -14, 30, 28, 4);
      ctx.fill();
      ctx.stroke();
      rr(ctx, 20, -14, 30, 28, 4);
      ctx.fill();
      ctx.stroke();
      // 网格线
      ctx.strokeStyle = 'rgba(255,255,255,0.55)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-35, -14); ctx.lineTo(-35, 14);
      ctx.moveTo(-50, 0); ctx.lineTo(-20, 0);
      ctx.moveTo(35, -14); ctx.lineTo(35, 14);
      ctx.moveTo(20, 0); ctx.lineTo(50, 0);
      ctx.stroke();
      // 中央金属舱体
      ctx.fillStyle = '#ffd666';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3;
      rr(ctx, -16, -22, 32, 44, 8);
      ctx.fill();
      ctx.stroke();
      // 天线圆盘
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, 22);
      ctx.lineTo(0, 34);
      ctx.stroke();
      ctx.fillStyle = '#58e2ff';
      ctx.beginPath();
      ctx.arc(0, 36, 5, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'star': {
      const sg = ctx.createRadialGradient(54, 48, 6, 64, 64, 52);
      sg.addColorStop(0, '#fffcd1');
      sg.addColorStop(0.5, '#ffd438');
      sg.addColorStop(1, '#d97a00');
      starPath(ctx, cx, cy, 5, 48, 22);
      ctx.fillStyle = sg;
      ctx.fill();
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#ffffff';
      ctx.lineJoin = 'round';
      ctx.stroke();
      // 中心亮芒
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      starPath(ctx, cx - 2, cy - 2, 5, 22, 10);
      ctx.fill();
      break;
    }
  }

  ctx.restore();
}

/**
 * 获取缓存的 2.5D 立体手绘物件离屏 Canvas
 * @param {ItemId} itemId
 * @returns {HTMLCanvasElement}
 */
export function getItemSprite(itemId) {
  const cached = cache.get(itemId);
  if (cached) return cached;

  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  if (ctx) paintItem(ctx, itemId);
  cache.set(itemId, c);
  return c;
}
