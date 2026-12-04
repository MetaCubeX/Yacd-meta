import type { IChartApi } from 'lightweight-charts';

/**
 * Extra whitespace bars prepended beyond the visible window so fixLeftEdge does not clamp
 * the negative fractional rightOffset used by smooth scrolling.
 */
export const SMOOTH_OVERSCAN = 3;

/**
 * Trailing lag (in 1-second bars) behind the latest received sample. Keeping ~1.5 bars beyond
 * the right viewport edge absorbs WebSocket jitter (+/-350ms) and keeps the right edge filled.
 */
const RENDER_LAG_BARS = 1.5;

/** Latest bar center aligns cleanly with the right edge of the plot canvas at rightOffset = -0.5. */
const MAX_FOLLOW_OFFSET = -0.5;

/** Dragging past this rightOffset enters history-browse mode and pauses live scrolling. */
const DETACH_OFFSET = -2.6;

/** Returning within this rightOffset after release re-engages live smooth scrolling. */
const REATTACH_OFFSET = -1.9;

type SmoothScrollerOptions = {
  windowBars: number;
  fallbackWidth: () => number;
  interactive: boolean;
  onFollowChange?: (isFollowing: boolean) => void;
};

export type SmoothScroller = {
  sync: (baseIndex: number, realSampleCount: number) => void;
  onBarAppended: (baseIndex: number, realSampleCount: number) => void;
  resetToLive: () => void;
  isFollowing: () => boolean;
  destroy: () => void;
};

/**
 * Drives a Lightweight Charts timeScale at 60fps with fractional rightOffset so 1Hz streaming
 * data flows smoothly leftward instead of stepping once per second.
 */
export function createSmoothScroller(
  chart: IChartApi,
  container: HTMLElement,
  options: SmoothScrollerOptions,
): SmoothScroller {
  const { windowBars, fallbackWidth, interactive, onFollowChange } = options;

  let baseIndex = -1;
  let realSamples = 0;
  let anchorBar = 0;
  let anchorTimeMs = performance.now();
  let following = true;
  let pointerDown = false;
  let lastInteractionMs = 0;
  let updatingProgrammatically = false;
  let rafId = 0;

  /** Window after pointerup during which kinetic scroll may still detach from live. */
  const KINETIC_GRACE_MS = 1800;

  const setFollowing = (next: boolean) => {
    if (following === next) return;
    following = next;
    onFollowChange?.(next);
  };

  const applyRightOffset = (offset: number) => {
    updatingProgrammatically = true;
    chart.timeScale().scrollToPosition(offset, false);
    updatingProgrammatically = false;
  };

  const applyWindowSpacing = () => {
    const width = chart.timeScale().width() || Math.max(fallbackWidth(), 120);
    chart.timeScale().applyOptions({ barSpacing: width / windowBars });
  };

  const computeTargetOffset = (now: number) => {
    if (realSamples < 3) {
      return MAX_FOLLOW_OFFSET;
    }
    const elapsedSec = Math.max(0, now - anchorTimeMs) / 1000;
    const continuousLatest = anchorBar + elapsedSec;
    const raw = continuousLatest - RENDER_LAG_BARS - baseIndex;
    return Math.min(MAX_FOLLOW_OFFSET, Math.max(-SMOOTH_OVERSCAN, raw));
  };

  const frame = (now: number) => {
    rafId = requestAnimationFrame(frame);
    if (baseIndex < 0 || !following || pointerDown) return;
    applyRightOffset(computeTargetOffset(now));
  };

  const handleVisibleRange = () => {
    if (!interactive || updatingProgrammatically || baseIndex < 0) return;
    const pos = chart.timeScale().scrollPosition();
    const recentlyInteracted =
      pointerDown || performance.now() - lastInteractionMs < KINETIC_GRACE_MS;
    if (following && recentlyInteracted && pos < DETACH_OFFSET) {
      setFollowing(false);
    } else if (!following && !pointerDown && pos >= REATTACH_OFFSET) {
      // Re-anchor smoothly from wherever the user released the chart to avoid a jump
      const now = performance.now();
      anchorBar = baseIndex + pos + RENDER_LAG_BARS;
      anchorTimeMs = now;
      setFollowing(true);
    }
  };

  const handlePointerDown = () => {
    pointerDown = true;
    lastInteractionMs = performance.now();
  };

  const handlePointerUp = () => {
    if (!pointerDown) return;
    pointerDown = false;
    lastInteractionMs = performance.now();
    if (!interactive || baseIndex < 0) return;
    const pos = chart.timeScale().scrollPosition();
    if (pos < DETACH_OFFSET) {
      setFollowing(false);
    } else if (!following && pos >= REATTACH_OFFSET) {
      const now = performance.now();
      anchorBar = baseIndex + pos + RENDER_LAG_BARS;
      anchorTimeMs = now;
      setFollowing(true);
    }
  };

  const handleVisibility = () => {
    if (!document.hidden && following && baseIndex >= 0) {
      anchorBar = baseIndex;
      anchorTimeMs = performance.now();
    }
  };

  if (interactive) {
    chart.timeScale().subscribeVisibleLogicalRangeChange(handleVisibleRange);
    container.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerUp);
  }
  document.addEventListener('visibilitychange', handleVisibility);
  rafId = requestAnimationFrame(frame);

  return {
    sync(nextBaseIndex, nextRealSamples) {
      baseIndex = nextBaseIndex;
      realSamples = nextRealSamples;
      anchorBar = nextBaseIndex;
      anchorTimeMs = performance.now();
      if (baseIndex < 0) return;
      applyWindowSpacing();
      applyRightOffset(computeTargetOffset(anchorTimeMs));
      setFollowing(true);
    },

    onBarAppended(nextBaseIndex, nextRealSamples) {
      const now = performance.now();
      const predicted = anchorBar + (now - anchorTimeMs) / 1000;
      const drift = nextBaseIndex - predicted;
      baseIndex = nextBaseIndex;
      realSamples = nextRealSamples;

      if (Math.abs(drift) > 2.5) {
        anchorBar = nextBaseIndex;
      } else {
        // Gently absorb push-interval drift without visible speed jumps
        anchorBar = predicted + drift * 0.15;
      }
      anchorTimeMs = now;
    },

    resetToLive() {
      if (baseIndex < 0) return;
      anchorBar = baseIndex;
      anchorTimeMs = performance.now();
      applyWindowSpacing();
      applyRightOffset(computeTargetOffset(anchorTimeMs));
      setFollowing(true);
    },

    isFollowing() {
      return following;
    },

    destroy() {
      cancelAnimationFrame(rafId);
      document.removeEventListener('visibilitychange', handleVisibility);
      if (interactive) {
        chart.timeScale().unsubscribeVisibleLogicalRangeChange(handleVisibleRange);
        container.removeEventListener('pointerdown', handlePointerDown);
        window.removeEventListener('pointerup', handlePointerUp);
        window.removeEventListener('pointercancel', handlePointerUp);
      }
    },
  };
}
