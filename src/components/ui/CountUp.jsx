import { useEffect, useState } from 'react';

function motionIsReduced() {
  if (typeof document !== 'undefined' && document.documentElement.dataset.motion === 'reduced') return true;
  return Boolean(typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches);
}

/**
 * Counts a number up from 0 to `value` once on mount. Jumps straight to the
 * final value when motion is reduced, when the tab is hidden, or in test
 * environments without requestAnimationFrame.
 */
export function CountUp({ value = 0, decimals = 0, suffix = '', duration = 900, className = '' }) {
  const numeric = Number.isFinite(value) ? value : 0;
  const [display, setDisplay] = useState(() => (motionIsReduced() ? numeric : 0));

  useEffect(() => {
    if (motionIsReduced() || typeof requestAnimationFrame !== 'function') {
      setDisplay(numeric);
      return undefined;
    }
    let frame = 0;
    let startedAt = null;
    const tick = (now) => {
      if (typeof document !== 'undefined' && document.hidden) {
        setDisplay(numeric);
        return;
      }
      if (startedAt === null) startedAt = now;
      const progress = Math.min(1, (now - startedAt) / duration);
      const eased = 1 - (1 - progress) ** 3;
      setDisplay(numeric * eased);
      if (progress < 1) frame = requestAnimationFrame(tick);
      else setDisplay(numeric);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [numeric, duration]);

  const text = `${display.toFixed(decimals)}${suffix}`;
  return <span className={className}>{text}</span>;
}
