import { useEffect, useRef } from 'react';

const LETTERS = [
  { char: 'F', sx: '3.6em', sy: '1.8em', sz: '-70px', sr: '-14deg', rz: '-2deg' },
  { char: 'L', sx: '0.7em', sy: '2.1em', sz: '26px', sr: '11deg', rz: '1deg' },
  { char: 'U', sx: '1.1em', sy: '1.9em', sz: '-100px', sr: '-9deg', rz: '-1deg' },
  { char: 'E', sx: '2.1em', sy: '2.15em', sz: '34px', sr: '15deg', rz: '2deg' },
  { char: 'N', sx: '-1.9em', sy: '1.85em', sz: '70px', sr: '13deg', rz: '-1deg' },
  { char: 'C', sx: '-1.7em', sy: '2.05em', sz: '-52px', sr: '-10deg', rz: '2deg' },
  { char: 'Y', sx: '-0.4em', sy: '1.95em', sz: '8px', sr: '12deg', rz: '-2deg' },
];

const STEPS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];

function prefersReducedMotion() {
  if (typeof document !== 'undefined' && document.documentElement.dataset.motion === 'reduced') return true;
  return Boolean(typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches);
}

/**
 * Decorative 3D alphabet stage: letters assemble into FLUENCY above six
 * ascending CEFR steps on one clean stage tone with soft lighting and a subtle
 * depth grid. Pointer parallax writes two CSS variables and stays off for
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
      <span className="login-art__light" />

      <header className="login-art__header">
        <p className="login-art__eyebrow">Lingua · English assessment</p>
        <p className="login-art__title">
          From letters to <span className="login-art__title-accent">fluency</span>
        </p>
        <p className="login-art__subtitle">A1 to C2, one step at a time.</p>
      </header>

      <div className="fluency-stage">
        <span className="fluency-stage__floor" />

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

        <div className="fluency-ladder">
          {STEPS.map((label, index) => (
            <span
              key={label}
              className="fluency-step"
              style={{ '--i': String(index), '--step-index': String(index) }}
            >
              <span className="fluency-step__label">{label}</span>
            </span>
          ))}
        </div>
      </div>

      <p className="login-art__foot">
        <span className="login-art__foot-mark" aria-hidden="true" />
        <span>Six CEFR levels</span>
        <span className="login-art__foot-sep" aria-hidden="true">·</span>
        <span>one clear path</span>
      </p>
    </aside>
  );
}
