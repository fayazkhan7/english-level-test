import { useEffect, useRef } from 'react';

const MAX_PARTICLES = 56;
const MAX_DPR = 1.5;
const LINK_DISTANCE = 132;

function readPalette() {
  if (typeof window === 'undefined') return ['#0e7490', '#15803d', '#a8590a', '#c2410c', '#4338ca', '#be123c'];
  const styles = getComputedStyle(document.documentElement);
  const keys = ['--level-a1', '--level-a2', '--level-b1', '--level-b2', '--level-c1', '--level-c2'];
  const fallback = ['#0e7490', '#15803d', '#a8590a', '#c2410c', '#4338ca', '#be123c'];
  return keys.map((key, index) => styles.getPropertyValue(key).trim() || fallback[index]);
}

function prefersReducedMotion() {
  if (typeof document !== 'undefined' && document.documentElement.dataset.motion === 'reduced') return true;
  return Boolean(typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches);
}

function buildParticles(width, height, palette) {
  const count = Math.max(18, Math.min(MAX_PARTICLES, Math.round((width * height) / 16000)));
  const particles = [];
  for (let index = 0; index < count; index += 1) {
    const band = Math.min(palette.length - 1, Math.floor((index / count) * palette.length));
    particles.push({
      baseX: ((index * 0.6180339887) % 1) * width,
      baseY: ((index * 0.3819660113 + band * 0.11) % 1) * height,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      radius: 1.8 + ((index * 7) % 4) * 0.55,
      color: palette[band],
      phase: index * 0.7,
    });
  }
  particles.forEach((particle) => {
    particle.x = particle.baseX;
    particle.y = particle.baseY;
  });
  return particles;
}

/**
 * Interactive "word constellation" for the home hero only.
 * Pointer and touch gently bend the nodes and links. Motion pauses when the
 * tab is hidden, when the canvas leaves the viewport, or when reduced motion
 * is requested (a single static frame is drawn instead).
 */
export function WordConstellation({ className = '' }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const context = canvas.getContext('2d');
    if (!context) return undefined;

    const host = canvas.parentElement ?? canvas;
    let width = 0;
    let height = 0;
    let particles = [];
    let palette = readPalette();
    let frame = 0;
    let running = false;
    let onScreen = true;
    let lastTime = 0;
    let pointer = null;
    const motionQuery = window.matchMedia?.('(prefers-reduced-motion: reduce)');

    const resize = () => {
      const rect = host.getBoundingClientRect();
      width = Math.max(1, Math.round(rect.width));
      height = Math.max(1, Math.round(rect.height));
      const dpr = Math.min(MAX_DPR, window.devicePixelRatio || 1);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      context.setTransform(dpr, 0, 0, dpr, 0, 0);
      particles = buildParticles(width, height, palette);
      draw(0, true);
    };

    const draw = (time, staticFrame = false) => {
      context.clearRect(0, 0, width, height);
      const reduced = prefersReducedMotion();

      particles.forEach((particle) => {
        if (!staticFrame && !reduced) {
          const driftX = Math.cos(time * 0.00035 + particle.phase) * 6;
          const driftY = Math.sin(time * 0.0003 + particle.phase * 1.3) * 5;
          let targetX = particle.baseX + driftX;
          let targetY = particle.baseY + driftY;
          if (pointer) {
            const dx = particle.x - pointer.x;
            const dy = particle.y - pointer.y;
            const distance = Math.hypot(dx, dy) || 1;
            if (distance < 140) {
              const push = (140 - distance) * 0.22;
              targetX += (dx / distance) * push;
              targetY += (dy / distance) * push;
            }
          }
          particle.vx = (particle.vx + (targetX - particle.x) * 0.035) * 0.86;
          particle.vy = (particle.vy + (targetY - particle.y) * 0.035) * 0.86;
          particle.x += particle.vx;
          particle.y += particle.vy;
        }
      });

      context.lineWidth = 1;
      for (let i = 0; i < particles.length; i += 1) {
        for (let j = i + 1; j < particles.length; j += 1) {
          const a = particles[i];
          const b = particles[j];
          const distance = Math.hypot(a.x - b.x, a.y - b.y);
          if (distance < LINK_DISTANCE) {
            const alpha = (1 - distance / LINK_DISTANCE) * 0.34;
            context.globalAlpha = alpha;
            context.strokeStyle = a.color;
            context.beginPath();
            context.moveTo(a.x, a.y);
            context.lineTo(b.x, b.y);
            context.stroke();
          }
        }
      }

      particles.forEach((particle) => {
        context.globalAlpha = 0.88;
        context.fillStyle = particle.color;
        context.beginPath();
        context.arc(particle.x, particle.y, particle.radius, 0, Math.PI * 2);
        context.fill();
        context.globalAlpha = 0.18;
        context.beginPath();
        context.arc(particle.x, particle.y, particle.radius * 2.6, 0, Math.PI * 2);
        context.fill();
      });
      context.globalAlpha = 1;
    };

    const tick = (time) => {
      if (!running) return;
      if (time - lastTime >= 32) {
        lastTime = time;
        draw(time);
      }
      frame = requestAnimationFrame(tick);
    };

    const updateRunning = () => {
      const shouldRun = onScreen && !document.hidden && !prefersReducedMotion();
      if (shouldRun && !running) {
        running = true;
        lastTime = 0;
        frame = requestAnimationFrame(tick);
      } else if (!shouldRun && running) {
        running = false;
        cancelAnimationFrame(frame);
      }
    };

    const handlePointerMove = (event) => {
      const rect = canvas.getBoundingClientRect();
      pointer = { x: event.clientX - rect.left, y: event.clientY - rect.top };
    };
    const handlePointerLeave = () => {
      pointer = null;
    };
    const handleVisibility = () => updateRunning();
    const handleMotionPreference = () => updateRunning();

    resize();

    const resizeObserver = typeof ResizeObserver !== 'undefined'
      ? new ResizeObserver(() => resize())
      : null;
    resizeObserver?.observe(host);
    if (!resizeObserver) window.addEventListener('resize', resize);

    let intersectionObserver = null;
    if (typeof IntersectionObserver !== 'undefined') {
      intersectionObserver = new IntersectionObserver(
        (entries) => {
          onScreen = entries.some((entry) => entry.isIntersecting);
          updateRunning();
        },
        { threshold: 0.02 },
      );
      intersectionObserver.observe(host);
    }

    const themeObserver = new MutationObserver(() => {
      palette = readPalette();
      particles = buildParticles(width, height, palette);
      draw(0, true);
    });
    themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'data-motion'] });

    host.addEventListener('pointermove', handlePointerMove, { passive: true });
    host.addEventListener('pointerleave', handlePointerLeave, { passive: true });
    host.addEventListener('touchmove', handlePointerMove, { passive: true });
    host.addEventListener('touchend', handlePointerLeave, { passive: true });
    document.addEventListener('visibilitychange', handleVisibility);
    motionQuery?.addEventListener?.('change', handleMotionPreference);

    updateRunning();

    return () => {
      running = false;
      cancelAnimationFrame(frame);
      resizeObserver?.disconnect();
      if (!resizeObserver) window.removeEventListener('resize', resize);
      intersectionObserver?.disconnect();
      themeObserver.disconnect();
      host.removeEventListener('pointermove', handlePointerMove);
      host.removeEventListener('pointerleave', handlePointerLeave);
      host.removeEventListener('touchmove', handlePointerMove);
      host.removeEventListener('touchend', handlePointerLeave);
      document.removeEventListener('visibilitychange', handleVisibility);
      motionQuery?.removeEventListener?.('change', handleMotionPreference);
    };
  }, []);

  return <canvas ref={canvasRef} className={`hero-canvas ${className}`.trim()} aria-hidden="true" />;
}
