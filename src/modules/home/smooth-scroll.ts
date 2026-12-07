import type { IChartApi } from 'lightweight-charts';

/**
 * Extra whitespace bars prepended beyond the visible window so fixLeftEdge does not clamp
 * the negative fractional rightOffset used by smooth scrolling.
 */
export const SMOOTH_OVERSCAN = 6;

/**
 * Trailing lag (in 1-second bars) behind the latest received sample. Keeping 1.5 bars beyond
 * MAX_FOLLOW_OFFSET gives a full 1s interval plus ~500ms jitter headroom so newly mounted or
 * slightly delayed streams never hit the right-edge ceiling and pause.
 */
const RENDER_LAG_BARS = 3.0;

/**
 * Right edge coordinate is `baseIndex + rightOffset + 0.5`. Clamping at -1.5 keeps the right edge
 * at or left of P[n-2], so every visible curved segment already has its right neighbour and never
 * bends when the next sample arrives.
 */
const MAX_FOLLOW_OFFSET = -1.5;

/** Dragging past this rightOffset enters history-browse mode and pauses live scrolling. */
const DETACH_OFFSET = -(RENDER_LAG_BARS + 1.2);

/** Returning within this rightOffset after release re-engages live smooth scrolling. */
const REATTACH_OFFSET = -(RENDER_LAG_BARS + 0.5);

type SmoothScrollerOptions = {
  windowBars: number;
  fallbackWidth: () => number;
  interactive: boolean;
  onFollowChange?: (isFollowing: boolean) => void;
};

export type SmoothScroller = {
  sync: (baseIndex: number) => void;
  onBarAppended: (baseIndex: number) => void;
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
  let playhead = 0;
  let lastFrameMs = performance.now();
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
    updatingProgrammatically = true;
    chart.timeScale().applyOptions({ barSpacing: width / windowBars });
    updatingProgrammatically = false;
  };

  const computeTargetOffset = () => {
    const raw = playhead - RENDER_LAG_BARS - baseIndex;
    return Math.min(MAX_FOLLOW_OFFSET, Math.max(-SMOOTH_OVERSCAN, raw));
  };

  const frame = (now: number) => {
    rafId = requestAnimationFrame(frame);
    const dt = Math.min(Math.max(0, (now - lastFrameMs) / 1000), 0.1);
    lastFrameMs = now;
    if (baseIndex < 0 || !following || pointerDown) return;

    // Track baseIndex + 0.5 (the midpoint of a 1Hz step) by gently varying speed rather than
    // stepping playhead on arrival, so new samples never cause a horizontal jump.
    const error = baseIndex + 0.5 - playhead;
    if (Math.abs(error) > 3) {
      playhead = baseIndex;
    } else {
      const speed = Math.min(1.15, Math.max(0.85, 1 + error * 0.25));
      playhead += dt * speed;
    }
    playhead = Math.min(playhead, baseIndex + RENDER_LAG_BARS + MAX_FOLLOW_OFFSET);

    applyRightOffset(computeTargetOffset());
  };

  const handleVisibleRange = () => {
    if (!interactive || updatingProgrammatically || baseIndex < 0) return;
    let pos = chart.timeScale().scrollPosition();
    // Clamp manual/kinetic rightward drags at MAX_FOLLOW_OFFSET instead of relying on
    // fixRightEdge: true, keeping the right edge filled without triggering right-edge label pinning.
    if (pos > MAX_FOLLOW_OFFSET) {
      applyRightOffset(MAX_FOLLOW_OFFSET);
      pos = MAX_FOLLOW_OFFSET;
    }
    const recentlyInteracted =
      pointerDown || performance.now() - lastInteractionMs < KINETIC_GRACE_MS;
    if (following && recentlyInteracted && pos < DETACH_OFFSET) {
      setFollowing(false);
    } else if (!following && !pointerDown && pos >= REATTACH_OFFSET) {
      // Re-anchor smoothly from wherever the user released the chart to avoid a jump
      playhead = baseIndex + pos + RENDER_LAG_BARS;
      lastFrameMs = performance.now();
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
      playhead = baseIndex + Math.min(pos, MAX_FOLLOW_OFFSET) + RENDER_LAG_BARS;
      lastFrameMs = performance.now();
      setFollowing(true);
    }
  };

  const handleVisibility = () => {
    if (!document.hidden && following && baseIndex >= 0) {
      playhead = baseIndex;
      lastFrameMs = performance.now();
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
    sync(nextBaseIndex) {
      baseIndex = nextBaseIndex;
      playhead = nextBaseIndex;
      lastFrameMs = performance.now();
      if (baseIndex < 0) return;
      applyWindowSpacing();
      applyRightOffset(computeTargetOffset());
      setFollowing(true);
    },

    onBarAppended(nextBaseIndex) {
      baseIndex = nextBaseIndex;
    },

    resetToLive() {
      if (baseIndex < 0) return;
      playhead = baseIndex;
      lastFrameMs = performance.now();
      applyWindowSpacing();
      applyRightOffset(computeTargetOffset());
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
