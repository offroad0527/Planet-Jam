// @ts-check
/**
 * 零外链素材 Web Audio API 程序化音效模块（星控消消乐 · Planet Jam v1.0.0）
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
  playTone(520, 680, 0.065, 'triangle', 0.09);
}

export function playBlocked() {
  playTone(190, 138, 0.09, 'sawtooth', 0.06);
}

/** 星能球核入轨 */
export function playLoadRail() {
  playTone(420, 740, 0.09, 'triangle', 0.1);
}

/**
 * 清脆高频连射音效（随连击数平滑升调）
 * @param {number} combo
 */
export function playLaserShot(combo = 1) {
  const step = Math.min(18, Math.max(0, combo));
  const f = 460 * Math.pow(1.032, step);
  playTone(f, f * 1.42, 0.065, 'triangle', 0.075);
}

/** 晶格爆碎反馈 */
export function playCrystalPop(combo = 1) {
  const step = Math.min(16, Math.max(0, combo));
  const f = 640 * Math.pow(1.03, step);
  playTone(f, f * 0.72, 0.075, 'sine', 0.075);
}

/** 解开限制线 / 迷雾散开 */
export function playUnlink() {
  playTone(660, 1046, 0.14, 'triangle', 0.1);
  playTone(990, 1320, 0.11, 'sine', 0.06, 0.04);
}

/** 彩虹激光道具 / 光体彩虹炮 */
export function playPrismNova() {
  const chord = [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98];
  chord.forEach((f, i) => {
    playTone(f * 0.96, f * 1.12, 0.3, 'triangle', 0.1, i * 0.036);
  });
}

/** 黑洞裂隙再生暗物质 */
export function playBlackHoleRift() {
  playTone(195, 62, 0.44, 'sawtooth', 0.08, 0);
  playTone(130, 48, 0.48, 'sine', 0.11, 0.04);
}

/** 使用辅助道具 */
export function playBooster() {
  playTone(440, 980, 0.2, 'triangle', 0.11);
  playTone(660, 1180, 0.16, 'sine', 0.07, 0.05);
}

/** 解锁第 4 发射轨 */
export function playUnlock() {
  playTone(493.88, 493.88, 0.12, 'triangle', 0.11, 0);
  playTone(739.99, 739.99, 0.2, 'triangle', 0.12, 0.07);
  playTone(987.77, 1046.5, 0.24, 'sine', 0.09, 0.14);
}

/** 星球核心爆炸通关 */
export function playWin() {
  const melody = [523.25, 659.25, 783.99, 1046.5, 1318.5];
  melody.forEach((f, i) => {
    playTone(f, f, i === melody.length - 1 ? 0.55 : 0.18, 'triangle', 0.13, i * 0.09);
  });
}

/** 发射轨堵塞失败 */
export function playFail() {
  playTone(392, 330, 0.22, 'sawtooth', 0.06, 0);
  playTone(311.13, 246.94, 0.34, 'sawtooth', 0.06, 0.18);
}

/** 3 块同类碎片合成 Lv.1 星能晶核 */
export function playSynthesize() {
  const notes = [523.25, 659.25, 783.99, 1046.5];
  notes.forEach((f, i) => {
    playTone(f, f * 1.04, 0.22, 'triangle', 0.11, i * 0.036);
  });
}

/** 同色双核自动过载合体 Lv.2 巨星核 */
export function playOverload() {
  const chord = [440, 554.37, 659.25, 880, 1108.73, 1318.5];
  chord.forEach((f, i) => {
    playTone(f * 0.94, f * 1.1, 0.34, 'triangle', 0.11, i * 0.032);
  });
}

/** 隐藏混沌星核冲散 3D 星球晶格风暴 */
export function playChaosStorm() {
  playTone(280, 72, 0.42, 'sawtooth', 0.08, 0);
  playTone(720, 180, 0.36, 'triangle', 0.09, 0.04);
  playTone(180, 960, 0.3, 'sine', 0.09, 0.24);
}
