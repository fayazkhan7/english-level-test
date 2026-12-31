import { useEffect, useRef } from 'react';

const LETTERS = [
  { char: 'F', sx: '4.2em', sy: '2.05em', sz: '-80px', sr: '-16deg', rz: '-2deg' },
  { char: 'L', sx: '0.8em', sy: '2.35em', sz: '30px', sr: '12deg', rz: '1deg' },
  { char: 'U', sx: '1.3em', sy: '2.18em', sz: '-120px', sr: '-10deg', rz: '-1deg' },
  { char: 'E', sx: '2.45em', sy: '2.44em', sz: '40px', sr: '18deg', rz: '2deg' },
  { char: 'N', sx: '-2.2em', sy: '2.08em', sz: '80px', sr: '15deg', rz: '-1deg' },
  { char: 'C', sx: '-2em', sy: '2.3em', sz: '-60px', sr: '-11deg', rz: '2deg' },
  { char: 'Y', sx: '-0.5em', sy: '2.2em', sz: '10px', sr: '14deg', rz: '-2deg' },
];

const STEPS = [
  { label: 'A1', x: '2%', y: '4%' },
  { label: 'A2', x: '8%', y: '9%' },
  { label: 'B1', x: '14%', y: '15%' },
  { label: 'B2', x: '20%', y: '21%' },
  { label: 'C1', x: '26%', y: '26.5%' },
  { label: 'C2', x: '32%', y: '32%' },
];

function prefersReducedMotion() {
  if (typeof document !== 'undefined' && document.documentElement.dataset.motion === 'reduced') return true;
  return Boolean(typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches);
}

/**
 * Decorative 3D alphabet stage: letters begin scattered near the floor and
 * assemble into FLUENCY above the A1-C2 steps. Pure CSS transforms plus slow
 * ambient glows; pointer parallax writes two CSS variables and stays off for
 * touch devices, reduced motion, and the in-app animations-off setting.
 */
export function LoginArtwork() {
  const artRef = useRef(null);

  useEffect(() => {
    const art = artRef.current;
    if (!art) return undefined;
    if (!window.matchMedia?.('(hover: hover) and (pointer: fine)')?.matches) return undefined;

    let frame = 0;
    let nextX = 0;
    let nextY = 0;

    const apply = () => {
      frame = 0;
      art.style.setProperty('--art-px', nextX.toFixed(3));
      art.style.setProperty('--art-py', nextY.toFixed(3));
    };

    const schedule = () => {
      if (!frame) frame = window.requestAnimationFrame(apply);
    };

    const reset = () => {
      nextX = 0;
      nextY = 0;
      schedule();
    };

    const handlePointerMove = (event) => {
      if (prefersReducedMotion()) {
        reset();
        return;
      }
      const rect = art.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      nextX = Math.min(1, Math.max(-1, ((event.clientX - rect.left) / rect.width) * 2 - 1));
      nextY = Math.min(1, Math.max(-1, ((event.clientY - rect.top) / rect.height) * 2 - 1));
      schedule();
    };

    const motionQuery = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    const handleMotionChange = () => {
      if (prefersReducedMotion()) reset();
    };

    art.addEventListener('pointermove', handlePointerMove, { passive: true });
    art.addEventListener('pointerleave', reset);
    motionQuery?.addEventListener?.('change', handleMotionChange);

    return () => {
      if (frame) window.cancelAnimationFrame(frame);
      art.removeEventListener('pointermove', handlePointerMove);
      art.removeEventListener('pointerleave', reset);
      motionQuery?.removeEventListener?.('change', handleMotionChange);
    };
  }, []);

  return (
    <aside ref={artRef} className="login-art" aria-hidden="true">
      <span className="login-art__orb login-art__orb--cyan" />
      <span className="login-art__orb login-art__orb--coral" />

      <p className="login-art__title">From letters to fluency</p>
      <p className="login-art__subtitle">A1 to C2, one step at a time.</p>

      <div className="fluency-stage">
        <div className="fluency-steps">
          {STEPS.map((step, index) => (
            <span
              key={step.label}
              className="fluency-step"
              style={{ '--i': String(index), '--step-x': step.x, '--step-y': step.y }}
            >
              {step.label}
            </span>
          ))}
        </div>

        <div className="fluency-word">
          {LETTERS.map((letter, index) => (
            <span
              key={`${letter.char}-${index}`}
              className="fluency-letter"
              style={{
                '--i': String(index),
                '--sx': letter.sx,
                '--sy': letter.sy,
                '--sz': letter.sz,
                '--sr': letter.sr,
                '--rz': letter.rz,
              }}
            >
              <span className="fluency-letter__glyph">{letter.char}</span>
            </span>
          ))}
        </div>
      </div>

      <p className="login-art__foot">Six CEFR levels · one clear path</p>
    </aside>
  );
}
