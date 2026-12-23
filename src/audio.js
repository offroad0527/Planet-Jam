// @ts-check
/**
 * 零外链素材 Web Audio API 程序化音效模块
 * 所有音效均由振荡器与包络实时合成，支持静音偏好持久化。
 */

const MUTE_KEY = 'planet_sort_muted';

/** @type {AudioContext | null} */
let ctx = null;

/** @type {boolean} */
let muted = false;

try {
  muted = window.localStorage.getItem(MUTE_KEY) === '1';
} catch {
  muted = false;
}

/**
 * 获取或懒初始化 AudioContext
 * @returns {AudioContext | null}
 */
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
 * 播放单音包络
 * @param {number} freqStart
 * @param {number} freqEnd
 * @param {number} duration
 * @param {OscillatorType} type
 * @param {number} gainPeak
 * @param {number} [delay]
 */
function playTone(freqStart, freqEnd, duration, type = 'sine', gainPeak = 0.14, delay = 0) {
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
  gain.gain.linearRampToValueAtTime(gainPeak, now + Math.min(0.015, duration * 0.25));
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

/** @returns {boolean} 切换后的静音状态 */
export function toggleMute() {
  muted = !muted;
  try {
    window.localStorage.setItem(MUTE_KEY, muted ? '1' : '0');
  } catch {
    // 忽略存储受限
  }
  if (!muted) {
    playTap();
  }
  return muted;
}

/** 轻触/点击碎片 */
export function playTap() {
  playTone(520, 680, 0.07, 'triangle', 0.09);
}

/** 被遮挡晃动提示 */
export function playBlocked() {
  playTone(190, 145, 0.09, 'sawtooth', 0.06);
}

/**
 * 命中顶部目标槽（step ∈ {1,2,3} 音高逐级上升）
 * @param {number} step
 */
export function playTargetHit(step = 1) {
  const scale = [523.25, 659.25, 783.99];
  const base = scale[Math.min(2, Math.max(0, step - 1))];
  playTone(base, base * 1.15, 0.14, 'triangle', 0.12);
  playTone(base * 1.5, base * 1.5, 0.12, 'sine', 0.06, 0.03);
}

/** 落入底部临时收纳格 */
export function playTrayDrop() {
  playTone(340, 220, 0.11, 'sine', 0.1);
}

/** 三块碎片合体成完整星球 */
export function playMerge() {
  const notes = [523.25, 659.25, 783.99, 1046.5];
  notes.forEach((f, i) => {
    playTone(f, f * 1.03, 0.24, 'triangle', 0.11, i * 0.045);
  });
}

/**
 * 自动补位连锁音效（chain 越高越亮）
 * @param {number} chain
 */
export function playCascade(chain = 1) {
  const boost = Math.pow(1.06, Math.min(8, Math.max(0, chain - 1)));
  playTone(620 * boost, 880 * boost, 0.16, 'sine', 0.11);
}

/** 使用激励道具（磁铁 / 重排 / 撤回） */
export function playBooster() {
  playTone(440, 980, 0.22, 'triangle', 0.12);
  playTone(660, 1180, 0.18, 'sine', 0.08, 0.06);
}

/** 解锁额外目标槽 / 临时收纳格 */
export function playUnlock() {
  playTone(493.88, 493.88, 0.12, 'triangle', 0.11, 0);
  playTone(739.99, 739.99, 0.22, 'triangle', 0.12, 0.08);
  playTone(987.77, 1046.5, 0.26, 'sine', 0.09, 0.15);
}

/** 关卡胜利 */
export function playWin() {
  const melody = [523.25, 659.25, 783.99, 1046.5, 1318.5];
  melody.forEach((f, i) => {
    playTone(f, f, i === melody.length - 1 ? 0.55 : 0.18, 'triangle', 0.13, i * 0.09);
  });
}

/** 关卡卡死失败 */
export function playFail() {
  playTone(392, 330, 0.22, 'sawtooth', 0.06, 0);
  playTone(311.13, 246.94, 0.34, 'sawtooth', 0.06, 0.18);
}

/** 光体星球七彩激光大招 */
export function playPrismNova() {
  const chord = [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98];
  chord.forEach((f, i) => {
    playTone(f * 0.96, f * 1.12, 0.34, 'triangle', 0.11, i * 0.04);
  });
}

/** 黑洞时空裂隙（低沉下潜共振） */
export function playBlackHoleRift() {
  playTone(185, 58, 0.46, 'sawtooth', 0.08, 0);
  playTone(124, 46, 0.5, 'sine', 0.12, 0.05);
}

/** 临时收纳格 3 连隐藏熔炼 */
export function playTrayFuse() {
  const notes = [587.33, 739.99, 880, 1174.66];
  notes.forEach((f, i) => {
    playTone(f, f * 1.05, 0.26, 'triangle', 0.12, i * 0.038);
  });
}

/** 星际跃迁（Fever）充能满触发 */
export function playHyperDrive() {
  playTone(330, 880, 0.3, 'sawtooth', 0.06, 0);
  playTone(440, 1320, 0.32, 'triangle', 0.11, 0.05);
  playTone(880, 1760, 0.26, 'sine', 0.08, 0.12);
}
