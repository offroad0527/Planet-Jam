// @ts-check
/**
 * 零外链素材 Web Audio API 程序化音效模块（星控消消乐 · Planet Jam v4.0.0）
 */

const MUTE_KEY = 'planet_jam_muted';

/** @type {AudioContext | null} */
let ctx = null;
let muted = false;

try {
  muted = window.localStorage.getItem(MUTE_KEY) === '1';
} catch {
  muted = false;
}

/** @returns {AudioContext | null} */
function ensureCtx() {
  if (muted) return null;
  if (!ctx) {
    const w = /** @type {any} */ (window);
    const AudioCtor = window.AudioContext || w.webkitAudioContext;
    if (!AudioCtor) return null;
    try {
      ctx = new AudioCtor();
    } catch {
      return null;
    }
  }
  if (ctx.state === 'suspended') {
    ctx.resume().catch(() => {});
  }
  return ctx;
}

/**
 * @param {number} freqStart
 * @param {number} freqEnd
 * @param {number} duration
 * @param {OscillatorType} type
 * @param {number} gainPeak
 * @param {number} [delay]
 */
function playTone(freqStart, freqEnd, duration, type = 'sine', gainPeak = 0.12, delay = 0) {
  const audio = ensureCtx();
  if (!audio) return;
  const now = audio.currentTime + delay;
  const osc = audio.createOscillator();
  const gain = audio.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(Math.max(40, freqStart), now);
  if (freqEnd !== freqStart) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + duration);
  }
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(gainPeak, now + Math.min(0.012, duration * 0.25));
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  osc.connect(gain);
  gain.connect(audio.destination);
  osc.start(now);
  osc.stop(now + duration + 0.02);
}

/** @returns {boolean} */
export function isMuted() {
  return muted;
}

/** @returns {boolean} */
export function toggleMute() {
  muted = !muted;
  try {
    window.localStorage.setItem(MUTE_KEY, muted ? '1' : '0');
  } catch {
    // 忽略
  }
  if (!muted) playTap();
  return muted;
}

export function playTap() {
  playTone(540, 720, 0.06, 'triangle', 0.09);
}

export function playBlocked() {
  playTone(190, 140, 0.085, 'sawtooth', 0.055);
}

/** 抓取飞入槽位 */
export function playGrab() {
  playTone(460, 690, 0.08, 'triangle', 0.1);
}

/** 3 个相同合体消除（随连击升调） */
export function playMatch(combo = 1) {
  const boost = Math.pow(1.045, Math.min(10, Math.max(0, combo - 1)));
  playTone(523.25 * boost, 523.25 * boost, 0.14, 'triangle', 0.11, 0);
  playTone(659.25 * boost, 659.25 * boost, 0.16, 'triangle', 0.11, 0.04);
  playTone(783.99 * boost, 1046.5 * boost, 0.22, 'sine', 0.1, 0.08);
}

/** ⛰️ 大山砸碎迷雾重低音震撼 */
export function playMountainSmash() {
  playTone(180, 48, 0.36, 'sawtooth', 0.12, 0);
  playTone(120, 42, 0.42, 'sine', 0.18, 0.02);
  playTone(520, 880, 0.22, 'triangle', 0.07, 0.14);
}

/** ⏳ 沙漏 +30s 清亮钟声 */
export function playTimeBonus() {
  const notes = [659.25, 880, 1174.66, 1318.5];
  notes.forEach((f, i) => playTone(f, f * 1.02, 0.26, 'sine', 0.11, i * 0.055));
}

/** 🚀 火箭自动清一组 */
export function playRocket() {
  playTone(320, 1120, 0.28, 'sawtooth', 0.065, 0);
  playTone(587.33, 1318.5, 0.26, 'triangle', 0.1, 0.06);
}

/** 🫨 摇晃打散 */
export function playShake() {
  for (let i = 0; i < 4; i++) {
    playTone(260 + i * 70, 380 + i * 60, 0.08, 'triangle', 0.07, i * 0.065);
  }
}

/** 📱 手机晃动体感轻微碰撞声 */
export function playRattle() {
  const count = 2 + Math.floor(Math.random() * 2);
  for (let i = 0; i < count; i++) {
    playTone(320 + Math.random() * 140, 210, 0.045, 'triangle', 0.05, i * 0.038);
  }
}

/** 🧊 极寒冰壳碎裂声 */
export function playIceCrack() {
  playTone(1400, 860, 0.09, 'triangle', 0.085, 0);
  playTone(2100, 1500, 0.08, 'sine', 0.065, 0.03);
}

/** 🔥 太阳火球融化全场冰封 */
export function playFireball() {
  playTone(240, 520, 0.16, 'sawtooth', 0.075, 0);
  playTone(360, 140, 0.34, 'sine', 0.13, 0.08);
  playTone(620, 980, 0.18, 'triangle', 0.065, 0.14);
}

/** ⚡ 电磁脉冲震开盲盒/断锁链 */
export function playBolt() {
  playTone(980, 1680, 0.07, 'square', 0.05, 0);
  playTone(1240, 640, 0.12, 'triangle', 0.085, 0.055);
  playTone(880, 1480, 0.14, 'sine', 0.07, 0.11);
}

/** ⛓️ 引力双子锁链同步抓取 */
export function playChainGrab() {
  playTone(620, 880, 0.07, 'triangle', 0.085, 0);
  playTone(760, 1040, 0.09, 'triangle', 0.085, 0.045);
}

export function playWin() {
  const melody = [523.25, 659.25, 783.99, 1046.5, 1318.5];
  melody.forEach((f, i) => {
    playTone(f, f, i === melody.length - 1 ? 0.52 : 0.17, 'triangle', 0.13, i * 0.085);
  });
}

export function playFail() {
  playTone(392, 330, 0.22, 'sawtooth', 0.06, 0);
  playTone(311.13, 246.94, 0.34, 'sawtooth', 0.06, 0.18);
}
