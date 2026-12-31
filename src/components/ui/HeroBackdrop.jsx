import { useEffect, useRef } from 'react';

const TAU = Math.PI * 2;
const MAX_DPR = 1.75;
const MOBILE_DPR = 1.35;
const FRAME_INTERVAL = 1000 / 30;
const COMPACT_WIDTH = 720;
const NEAR_Z = 1.15;
const FAR_Z = 21;
const CAMERA_HEIGHT = 1.12;

const PARTICLE_TOKENS = [
  '--hero-particle-indigo',
  '--hero-particle-cyan',
  '--hero-particle-violet',
  '--hero-particle-coral',
];

const FALLBACK_PALETTE = {
  grid: '#8b9cff',
  particles: ['#a5b4fc', '#67e8f9', '#c4b5fd', '#ff9a7d'],
};

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function wrap01(value) {
  return value - Math.floor(value);
}

function createRandom(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function readPalette() {
  if (typeof window === 'undefined') return FALLBACK_PALETTE;
  const styles = getComputedStyle(document.documentElement);
  return {
    grid: styles.getPropertyValue('--hero-grid-line').trim() || FALLBACK_PALETTE.grid,
    particles: PARTICLE_TOKENS.map(
      (token, index) => styles.getPropertyValue(token).trim() || FALLBACK_PALETTE.particles[index],
    ),
  };
}

function prefersReducedMotion() {
  if (typeof document !== 'undefined' && document.documentElement.dataset.motion === 'reduced') return true;
  return Boolean(typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches);
}

function getGridConfig(compact) {
  return compact
    ? { columns: 27, columnSpacing: 0.42, rows: 8, bands: 3, samplesPerBand: 2, rowSegments: 12 }
    : { columns: 45, columnSpacing: 0.62, rows: 11, bands: 4, samplesPerBand: 3, rowSegments: 20 };
}

function particleCount(width, height, compact) {
  const area = width * height;
  if (compact) return Math.round(clamp(area / 12000, 20, 30));
  return Math.round(clamp(area / 12000, 44, 76));
}

function buildParticles(count) {
  const random = createRandom(0x51f15e);
  return Array.from({ length: count }, (_, index) => {
    const depth = 0.18 + random() * 0.82;
    return {
      x: random(),
      y: random(),
      depth,
      radius: 0.65 + depth * 2.05,
      colorIndex: index % PARTICLE_TOKENS.length,
      phase: random() * TAU,
      twinkleSpeed: 0.35 + random() * 0.75,
      driftX: (random() - 0.5) * 0.008,
      driftY: -(0.004 + random() * 0.01),
      bob: 3 + random() * 7,
    };
  });
}

function drawGrid(context, width, height, grid, palette, time, pointer, scroll, compact) {
  const parallax = compact ? 0.55 : 1;
  const vpX = width * (compact ? 0.5 : 0.56) - pointer.x * 26 * parallax + scroll * 14 * parallax;
  const horizonY = height * (compact ? 0.46 : 0.42) - pointer.y * 10 * parallax + scroll * 16 * parallax;
  const nearY = height * 1.08;
  const focal = ((nearY - horizonY) * NEAR_Z) / CAMERA_HEIGHT;

  const project = (worldX, z) => {
    const wave =
      Math.sin(worldX * 0.55 + z * 0.42 + time * 0.42) * 0.085 +
      Math.sin(worldX * 0.24 - z * 0.33 - time * 0.27) * 0.045;
    const scale = focal / z;
    return {
      x: vpX + worldX * scale,
      y: horizonY + (CAMERA_HEIGHT - wave) * scale,
    };
  };

  const glow = context.createLinearGradient(vpX - width * 0.42, 0, vpX + width * 0.42, 0);
  glow.addColorStop(0, 'transparent');
  glow.addColorStop(0.5, palette.grid);
  glow.addColorStop(1, 'transparent');
  context.globalAlpha = 0.16;
  context.fillStyle = glow;
  context.fillRect(vpX - width * 0.42, horizonY - 0.75, width * 0.84, 1.5);

  context.lineCap = 'round';
  context.lineJoin = 'round';
  context.lineWidth = 1;
  context.strokeStyle = palette.grid;

  const centreColumn = (grid.columns - 1) / 2;
  for (let column = 0; column < grid.columns; column += 1) {
    const worldX = (column - centreColumn) * grid.columnSpacing;
    let previous = project(worldX, NEAR_Z);
    for (let band = 0; band < grid.bands; band += 1) {
      const startT = band / grid.bands;
      const endT = (band + 1) / grid.bands;
      const midZ = NEAR_Z * Math.pow(FAR_Z / NEAR_Z, (startT + endT) / 2);
      const depth = (midZ - NEAR_Z) / (FAR_Z - NEAR_Z);
      context.globalAlpha = Math.pow(1 - depth, 1.6) * 0.58;
      context.beginPath();
      context.moveTo(previous.x, previous.y);
      let next = previous;
      for (let sample = 1; sample <= grid.samplesPerBand; sample += 1) {
        const t = startT + (endT - startT) * (sample / grid.samplesPerBand);
        const z = NEAR_Z * Math.pow(FAR_Z / NEAR_Z, t);
        next = project(worldX, z);
        context.lineTo(next.x, next.y);
      }
      context.stroke();
      previous = next;
    }
  }

  for (let row = 1; row <= grid.rows; row += 1) {
    const t = row / (grid.rows + 1);
    const z = NEAR_Z * Math.pow(FAR_Z / NEAR_Z, t);
    const depth = (z - NEAR_Z) / (FAR_Z - NEAR_Z);
    const halfWidth = (width * 0.62 * z) / focal;
    context.globalAlpha = Math.pow(1 - depth, 1.5) * 0.5;
    context.beginPath();
    for (let segment = 0; segment <= grid.rowSegments; segment += 1) {
      const worldX = -halfWidth + (2 * halfWidth) * (segment / grid.rowSegments);
      const point = project(worldX, z);
      if (segment === 0) context.moveTo(point.x, point.y);
      else context.lineTo(point.x, point.y);
    }
    context.stroke();
  }
}

function drawParticles(context, width, height, particles, palette, time, pointer, scroll, compact) {
  const parallax = compact ? 0 : 1;
  const sizeScale = compact ? 0.88 : 1;

  particles.forEach((particle) => {
    const { depth } = particle;
    const x =
      wrap01(particle.x + time * particle.driftX) * width +
      Math.sin(time * 0.2 + particle.phase) * particle.bob * (0.45 + depth * 0.55) -
      pointer.x * 30 * depth * parallax +
      scroll * 12 * depth;
    const y =
      wrap01(particle.y + time * particle.driftY) * height +
      Math.cos(time * 0.23 + particle.phase * 1.3) * particle.bob * 0.55 -
      pointer.y * 18 * depth * parallax +
      scroll * 10 * depth;
    const radius = particle.radius * sizeScale;
    const twinkle = 0.62 + 0.38 * Math.sin(time * particle.twinkleSpeed + particle.phase);
    const alpha = (0.26 + depth * 0.58) * twinkle;
    const color = palette.particles[particle.colorIndex] ?? palette.particles[0];

    context.fillStyle = color;
    context.globalAlpha = alpha * 0.16;
    context.beginPath();
    context.arc(x, y, radius * 4.2, 0, TAU);
    context.fill();
    context.globalAlpha = alpha * 0.34;
    context.beginPath();
    context.arc(x, y, radius * 2, 0, TAU);
    context.fill();
    context.globalAlpha = Math.min(1, alpha * 1.05);
    context.beginPath();
    context.arc(x, y, radius, 0, TAU);
    context.fill();
  });

  context.globalAlpha = 1;
}

function setupFallbackBackdrop(host, motionQuery, finePointer) {
  let active = true;
  host.classList.add('hero-backdrop--active');

  const setVar = (name, value) => host.style.setProperty(name, value);
  const resetParallax = () => {
    setVar('--hero-px', '0');
    setVar('--hero-py', '0');
    setVar('--hero-scroll', '0');
  };
  const resetPointer = () => {
    setVar('--hero-px', '0');
    setVar('--hero-py', '0');
  };
  const updateScroll = () => {
    if (prefersReducedMotion()) {
      resetParallax();
      return;
    }
    if (!active) return;
    const rect = host.getBoundingClientRect();
    const viewportHeight = window.innerHeight || rect.height || 1;
    const heroHeight = rect.height || 1;
    const heroCenter = rect.top + heroHeight / 2;
    const scrollNorm = clamp(
      (viewportHeight / 2 - heroCenter) / Math.max(1, viewportHeight / 2 + heroHeight / 2),
      -1,
      1,
    );
    setVar('--hero-scroll', scrollNorm.toFixed(3));
  };
  const handlePointerMove = (event) => {
    if (!finePointer || prefersReducedMotion() || !active) return;
    const rect = host.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const inside =
      event.clientX >= rect.left &&
      event.clientX <= rect.right &&
      event.clientY >= rect.top &&
      event.clientY <= rect.bottom;
    if (!inside) {
      resetPointer();
      return;
    }
    setVar('--hero-px', clamp(((event.clientX - rect.left) / rect.width) * 2 - 1, -1, 1).toFixed(3));
    setVar('--hero-py', clamp(((event.clientY - rect.top) / rect.height) * 2 - 1, -1, 1).toFixed(3));
  };
  const handleEnvironmentChange = () => updateScroll();

  let intersectionObserver = null;
  if (typeof IntersectionObserver !== 'undefined') {
    intersectionObserver = new IntersectionObserver(
      (entries) => {
        const visible = entries.some((entry) => entry.isIntersecting);
        if (visible === active) return;
        active = visible;
        host.classList.toggle('hero-backdrop--active', active);
      },
      { threshold: 0.02 },
    );
    intersectionObserver.observe(host);
  }

  const themeObserver = new MutationObserver(handleEnvironmentChange);
  themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['data-motion'] });

  if (finePointer) window.addEventListener('pointermove', handlePointerMove, { passive: true });
  window.addEventListener('blur', resetPointer);
  window.addEventListener('scroll', updateScroll, { passive: true });
  motionQuery?.addEventListener?.('change', handleEnvironmentChange);
  updateScroll();

  return () => {
    intersectionObserver?.disconnect();
    themeObserver.disconnect();
    if (finePointer) window.removeEventListener('pointermove', handlePointerMove);
    window.removeEventListener('blur', resetPointer);
    window.removeEventListener('scroll', updateScroll);
    motionQuery?.removeEventListener?.('change', handleEnvironmentChange);
    host.classList.remove('hero-backdrop--active');
  };
}

/**
 * Layered depth backdrop for the home hero only: CSS mesh + 2D canvas wireframe
 * wave and particles. Foreground content stays untouched above it, pointer
 * events pass through, and all motion pauses when off-screen or when the tab
 * is hidden. Reduced motion renders one static frame.
 */
export function HeroBackdrop({ className = '' }) {
  const hostRef = useRef(null);
  const canvasRef = useRef(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return undefined;
    const canvas = canvasRef.current;
    const context = canvas?.getContext('2d') ?? null;
    const motionQuery = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    const finePointer = Boolean(window.matchMedia?.('(hover: hover) and (pointer: fine)')?.matches);

    host.classList.add('hero-backdrop--active');
    if (!context) return setupFallbackBackdrop(host, motionQuery, finePointer);

    host.classList.add('hero-backdrop--canvas-ready');

    let palette = readPalette();
    let width = 0;
    let height = 0;
    let compact = true;
    let grid = getGridConfig(true);
    let particles = [];
    let elapsed = 0;
    let frame = 0;
    let running = false;
    let lastTick = 0;
    let lastDraw = 0;
    let onScreen = true;
    let targetPointerX = 0;
    let targetPointerY = 0;
    let pointerX = 0;
    let pointerY = 0;
    let scroll = 0;

    const applyParallaxVars = () => {
      host.style.setProperty('--hero-px', pointerX.toFixed(3));
      host.style.setProperty('--hero-py', pointerY.toFixed(3));
      host.style.setProperty('--hero-scroll', scroll.toFixed(3));
    };

    const resetParallax = () => {
      targetPointerX = 0;
      targetPointerY = 0;
      pointerX = 0;
      pointerY = 0;
      scroll = 0;
      applyParallaxVars();
    };

    const drawFrame = (timeMs, staticFrame) => {
      if (width <= 0 || height <= 0) return;
      const time = staticFrame ? 0 : timeMs / 1000;
      const pointer = staticFrame || compact ? { x: 0, y: 0 } : { x: pointerX, y: pointerY };
      const scrollOffset = staticFrame ? 0 : scroll;
      context.clearRect(0, 0, width, height);
      drawGrid(context, width, height, grid, palette, time, pointer, scrollOffset, compact);
      drawParticles(context, width, height, particles, palette, time, pointer, scrollOffset, compact);
      context.globalAlpha = 1;
    };

    const resize = () => {
      const rect = host.getBoundingClientRect();
      width = Math.max(1, Math.round(rect.width));
      height = Math.max(1, Math.round(rect.height));
      compact = width < COMPACT_WIDTH || Boolean(window.matchMedia?.('(max-width: 720px)')?.matches);
      const dpr = Math.min(compact ? MOBILE_DPR : MAX_DPR, window.devicePixelRatio || 1);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      context.setTransform(dpr, 0, 0, dpr, 0, 0);
      grid = getGridConfig(compact);
      particles = buildParticles(particleCount(width, height, compact));
      if (compact) {
        targetPointerX = 0;
        targetPointerY = 0;
        pointerX = 0;
        pointerY = 0;
      }
      if (prefersReducedMotion()) drawFrame(0, true);
      else drawFrame(elapsed, false);
    };

    const tick = (now) => {
      if (!running) return;
      if (!lastTick) lastTick = now;
      const delta = Math.min(80, now - lastTick);
      lastTick = now;
      elapsed += delta;

      if (!lastDraw || now - lastDraw >= FRAME_INTERVAL) {
        lastDraw = now;
        if (compact) {
          targetPointerX = 0;
          targetPointerY = 0;
        }
        const rect = host.getBoundingClientRect();
        const viewportHeight = window.innerHeight || height || 1;
        const heroHeight = rect.height || height || 1;
        const heroCenter = rect.top + heroHeight / 2;
        const targetScroll = clamp(
          (viewportHeight / 2 - heroCenter) / Math.max(1, viewportHeight / 2 + heroHeight / 2),
          -1,
          1,
        );
        pointerX += (targetPointerX - pointerX) * 0.1;
        pointerY += (targetPointerY - pointerY) * 0.1;
        scroll += (targetScroll - scroll) * 0.08;
        applyParallaxVars();
        drawFrame(elapsed, false);
      }

      frame = requestAnimationFrame(tick);
    };

    const syncRunning = () => {
      const reduced = prefersReducedMotion();
      const shouldRun = onScreen && !document.hidden && !reduced;
      if (shouldRun && !running) {
        running = true;
        lastTick = 0;
        lastDraw = 0;
        frame = requestAnimationFrame(tick);
      } else if (!shouldRun && running) {
        running = false;
        cancelAnimationFrame(frame);
      }
      if (reduced) {
        resetParallax();
        drawFrame(0, true);
      }
    };

    const handlePointerMove = (event) => {
      if (!finePointer || compact || prefersReducedMotion()) return;
      const rect = host.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const inside =
        event.clientX >= rect.left &&
        event.clientX <= rect.right &&
        event.clientY >= rect.top &&
        event.clientY <= rect.bottom;
      if (!inside) {
        targetPointerX = 0;
        targetPointerY = 0;
        return;
      }
      targetPointerX = clamp(((event.clientX - rect.left) / rect.width) * 2 - 1, -1, 1);
      targetPointerY = clamp(((event.clientY - rect.top) / rect.height) * 2 - 1, -1, 1);
    };
    const resetPointer = () => {
      targetPointerX = 0;
      targetPointerY = 0;
    };
    const handleVisibility = () => syncRunning();
    const handleMotionPreference = () => syncRunning();
    const handleResize = () => resize();

    resize();

    const resizeObserver = typeof ResizeObserver !== 'undefined'
      ? new ResizeObserver(() => resize())
      : null;
    resizeObserver?.observe(host);
    if (!resizeObserver) window.addEventListener('resize', handleResize);

    let intersectionObserver = null;
    if (typeof IntersectionObserver !== 'undefined') {
      intersectionObserver = new IntersectionObserver(
        (entries) => {
          const visible = entries.some((entry) => entry.isIntersecting);
          if (visible === onScreen) return;
          onScreen = visible;
          host.classList.toggle('hero-backdrop--active', onScreen);
          syncRunning();
        },
        { threshold: 0.02 },
      );
      intersectionObserver.observe(host);
    }

    const themeObserver = new MutationObserver(() => {
      palette = readPalette();
      syncRunning();
    });
    themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'data-motion'] });

    if (finePointer) window.addEventListener('pointermove', handlePointerMove, { passive: true });
    window.addEventListener('blur', resetPointer);
    document.addEventListener('visibilitychange', handleVisibility);
    motionQuery?.addEventListener?.('change', handleMotionPreference);

    syncRunning();

    return () => {
      running = false;
      cancelAnimationFrame(frame);
      resizeObserver?.disconnect();
      if (!resizeObserver) window.removeEventListener('resize', handleResize);
      intersectionObserver?.disconnect();
      themeObserver.disconnect();
      if (finePointer) window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('blur', resetPointer);
      document.removeEventListener('visibilitychange', handleVisibility);
      motionQuery?.removeEventListener?.('change', handleMotionPreference);
      host.classList.remove('hero-backdrop--active', 'hero-backdrop--canvas-ready');
    };
  }, []);

  return (
    <div ref={hostRef} className={`hero-backdrop ${className}`.trim()} aria-hidden="true">
      <div className="hero-backdrop__mesh">
        <span className="hero-backdrop__flow hero-backdrop__flow--primary" />
        <span className="hero-backdrop__flow hero-backdrop__flow--secondary" />
      </div>
      <div className="hero-backdrop__grid" />
      <canvas ref={canvasRef} className="hero-canvas" aria-hidden="true" />
      <div className="hero-backdrop__shade" />
    </div>
  );
}
