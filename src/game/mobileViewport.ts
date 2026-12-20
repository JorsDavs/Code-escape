export interface ViewportProbe {
  innerWidth: number;
  innerHeight: number;
  coarsePointer: boolean;
  maxTouchPoints: number;
}

export function isTouchDeviceViewport(probe: ViewportProbe): boolean {
  if (probe.coarsePointer || probe.maxTouchPoints > 0) return true;
  if (probe.innerWidth < 768) return true;
  return probe.innerWidth < 960 && probe.innerHeight < 560;
}

export function isPortraitViewport(innerWidth: number, innerHeight: number): boolean {
  return innerHeight > innerWidth;
}

export function shouldPromptRotateLandscape(params: {
  isTouchDevice: boolean;
  innerWidth: number;
  innerHeight: number;
  dismissed: boolean;
}): boolean {
  if (!params.isTouchDevice || params.dismissed) return false;
  return isPortraitViewport(params.innerWidth, params.innerHeight);
}

export function mapScreenDeltaToLocal(
  dx: number,
  dy: number,
  rotatedLandscape: boolean
): { dx: number; dy: number } {
  if (!rotatedLandscape) return { dx, dy };
  return { dx: dy === 0 ? 0 : dy, dy: dx === 0 ? 0 : -dx };
}

export function isCurrentlyFullscreen(): boolean {
  if (typeof document === 'undefined') return false;
  const doc = document as Document & { webkitFullscreenElement?: Element | null };
  return Boolean(document.fullscreenElement || doc.webkitFullscreenElement);
}

export async function requestFullscreenAndLandscape(): Promise<{
  fullscreen: boolean;
  orientationLocked: boolean;
}> {
  let fullscreen = isCurrentlyFullscreen();
  let orientationLocked = false;

  if (typeof document !== 'undefined' && !fullscreen) {
    const el = document.documentElement as HTMLElement & {
      webkitRequestFullscreen?: () => Promise<void> | void;
    };
    try {
      if (typeof el.requestFullscreen === 'function') {
        await el.requestFullscreen();
        fullscreen = true;
      } else if (typeof el.webkitRequestFullscreen === 'function') {
        await el.webkitRequestFullscreen();
        fullscreen = true;
      }
    } catch {
      fullscreen = isCurrentlyFullscreen();
    }
  }

  if (typeof screen !== 'undefined') {
    const orient = screen.orientation as
      | (ScreenOrientation & { lock?: (mode: string) => Promise<void> })
      | undefined;
    try {
      if (orient && typeof orient.lock === 'function') {
        await orient.lock('landscape');
        orientationLocked = true;
      }
    } catch {
      orientationLocked = false;
    }
  }

  return { fullscreen, orientationLocked };
}

export async function exitFullscreenSafe(): Promise<void> {
  if (typeof document === 'undefined' || !isCurrentlyFullscreen()) return;
  const doc = document as Document & {
    webkitExitFullscreen?: () => Promise<void> | void;
  };
  try {
    if (typeof document.exitFullscreen === 'function') {
      await document.exitFullscreen();
    } else if (typeof doc.webkitExitFullscreen === 'function') {
      await doc.webkitExitFullscreen();
    }
  } catch {
    // ignore fullscreen exit errors
  }

  if (typeof screen !== 'undefined') {
    const orient = screen.orientation as
      | (ScreenOrientation & { unlock?: () => void })
      | undefined;
    try {
      if (orient && typeof orient.unlock === 'function') {
        orient.unlock();
      }
    } catch {
      // ignore orientation unlock errors
    }
  }
}

export async function toggleFullscreenAndLandscape(): Promise<boolean> {
  if (isCurrentlyFullscreen()) {
    await exitFullscreenSafe();
    return false;
  }
  const result = await requestFullscreenAndLandscape();
  return result.fullscreen;
}
