// @ts-check
/**
 * CrazyGames SDK v3 占位封装
 * 本地环境自动使用 Mock 回调；上线 CrazyGames Sandbox 时检测到真实 SDK 会自动切换。
 */

/** @typedef {'rewarded' | 'midgame'} AdType */

/** @type {(msg: string) => void} */
let toastHandler = () => {};

/** @type {boolean} */
let gameplayActive = false;

/** @type {boolean} */
let adBusy = false;

/**
 * 获取真实 CrazyGames SDK 实例（如果页面已注入）
 * @returns {any | null}
 */
function getNativeSdk() {
  const w = /** @type {any} */ (window);
  return w?.CrazyGames?.SDK ?? null;
}

/**
 * 注册用于 Mock 广告提示的回调
 * @param {(msg: string) => void} handler
 */
export function setSdkToastHandler(handler) {
  toastHandler = handler;
}

/**
 * 初始化 SDK（本地环境安全降级为 Mock）
 * @returns {Promise<void>}
 */
export async function init() {
  const sdk = getNativeSdk();
  if (sdk?.init) {
    try {
      await sdk.init();
    } catch {
      // 忽略本地初始化异常，保持 Mock 可玩
    }
  }
}

/**
 * 通知平台进入游玩状态
 */
export function gameplayStart() {
  if (gameplayActive) return;
  gameplayActive = true;
  const sdk = getNativeSdk();
  try {
    sdk?.game?.gameplayStart?.();
  } catch {
    // 忽略平台异常
  }
}

/**
 * 通知平台离开游玩状态（暂停 / 结算 / 弹窗）
 */
export function gameplayStop() {
  if (!gameplayActive) return;
  gameplayActive = false;
  const sdk = getNativeSdk();
  try {
    sdk?.game?.gameplayStop?.();
  } catch {
    // 忽略平台异常
  }
}

/**
 * 触发平台庆祝时刻（通关 / 高光连锁）
 */
export function happytime() {
  const sdk = getNativeSdk();
  try {
    sdk?.game?.happytime?.();
  } catch {
    // 忽略平台异常
  }
}

/**
 * 请求广告（rewarded / midgame）
 * 本地 Mock 模式下弹出简短提示并约 300ms 返回 true
 * @param {AdType} type
 * @param {string} [label]
 * @returns {Promise<boolean>}
 */
export function requestAd(type = 'rewarded', label = '') {
  if (adBusy) return Promise.resolve(false);
  adBusy = true;

  const sdk = getNativeSdk();
  if (sdk?.ad?.requestAd) {
    return new Promise((resolve) => {
      let settled = false;
      /** @param {boolean} ok */
      const finish = (ok) => {
        if (settled) return;
        settled = true;
        adBusy = false;
        resolve(ok);
      };
      try {
        sdk.ad.requestAd(type, {
          adStarted: () => {},
          adFinished: () => finish(true),
          adError: () => finish(false),
        });
      } catch {
        finish(false);
      }
    });
  }

  // 本地 Mock 流程
  if (type === 'rewarded') {
    toastHandler(label ? `模拟激励广告：${label}…` : '模拟激励广告播放中…');
  }
  return new Promise((resolve) => {
    window.setTimeout(() => {
      adBusy = false;
      resolve(true);
    }, type === 'rewarded' ? 320 : 120);
  });
}

/**
 * 当前是否处于真实 CrazyGames SDK 环境
 * @returns {boolean}
 */
export function isLiveSdk() {
  return Boolean(getNativeSdk());
}
