import { useEffect, useRef } from 'react';

interface RippleWave {
  x: number;
  y: number;
  bornAt: number;
  strength: number;
}

interface GridPoint {
  x: number;
  y: number;
  influence: number;
}

const CELL_SIZE = 48;
const CURSOR_RADIUS = 250;
const MAX_RIPPLES = 6;
const RIPPLE_DURATION_MS = 1400;

function readThemePalette() {
  const isDark =
    typeof document !== 'undefined' &&
    document.documentElement.getAttribute('data-theme') === 'dark';

  if (isDark) {
    return {
      isDark: true,
      baseLine: 'rgba(148, 163, 184, 0.065)',
      accentRgb: '56, 189, 248',
      secondaryRgb: '129, 140, 248',
      haloInner: 'rgba(56, 189, 248, 0.12)',
      haloMid: 'rgba(59, 130, 246, 0.05)',
    };
  }

  return {
    isDark: false,
    baseLine: 'rgba(32, 29, 22, 0.055)',
    accentRgb: '37, 99, 235',
    secondaryRgb: '14, 165, 233',
    haloInner: 'rgba(37, 99, 235, 0.09)',
    haloMid: 'rgba(14, 165, 233, 0.035)',
  };
}

/**
 * Full-viewport interactive grid backdrop with ambient wave motion,
 * cursor-driven wave displacement, and click/movement ripples.
 */
export function InteractiveGridBackdrop() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (
      !canvas ||
      typeof canvas.getContext !== 'function' ||
      (typeof navigator !== 'undefined' && /jsdom/i.test(navigator.userAgent))
    ) {
      return;
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reducedMotionQuery =
      typeof window.matchMedia === 'function'
        ? window.matchMedia('(prefers-reduced-motion: reduce)')
        : null;
    let prefersReducedMotion = reducedMotionQuery?.matches ?? false;

    let palette = readThemePalette();
    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const pointer = {
      targetX: width * 0.5,
      targetY: height * 0.32,
      x: width * 0.5,
      y: height * 0.32,
      intensity: 0,
      targetIntensity: 0,
      speed: 0,
    };

    const ripples: RippleWave[] = [];
    let lastRippleAt = 0;
    let lastMoveX = pointer.x;
    let lastMoveY = pointer.y;
    let rafId: number | null = null;
    let startTime = performance.now();

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
    };

    const pushRipple = (x: number, y: number, strength: number, now: number) => {
      ripples.push({ x, y, bornAt: now, strength });
      if (ripples.length > MAX_RIPPLES) {
        ripples.shift();
      }
    };

    const drawFrame = (now: number) => {
      const elapsedSec = prefersReducedMotion ? 0 : (now - startTime) * 0.001;

      // Smooth cursor interpolation
      const dxMove = pointer.targetX - pointer.x;
      const dyMove = pointer.targetY - pointer.y;
      pointer.x += dxMove * 0.16;
      pointer.y += dyMove * 0.16;
      pointer.intensity += (pointer.targetIntensity - pointer.intensity) * 0.08;
      pointer.speed *= 0.92;

      // Prune expired ripples
      for (let i = ripples.length - 1; i >= 0; i -= 1) {
        if (now - ripples[i].bornAt > RIPPLE_DURATION_MS) {
          ripples.splice(i, 1);
        }
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);

      // Subtle cursor radial glow beneath the grid lines
      if (pointer.intensity > 0.01 && !prefersReducedMotion) {
        const halo = ctx.createRadialGradient(
          pointer.x,
          pointer.y,
          0,
          pointer.x,
          pointer.y,
          CURSOR_RADIUS * 1.15,
        );
        halo.addColorStop(0, palette.haloInner);
        halo.addColorStop(0.45, palette.haloMid);
        halo.addColorStop(1, 'transparent');
        ctx.fillStyle = halo;
        ctx.globalAlpha = pointer.intensity;
        ctx.fillRect(
          pointer.x - CURSOR_RADIUS * 1.2,
          pointer.y - CURSOR_RADIUS * 1.2,
          CURSOR_RADIUS * 2.4,
          CURSOR_RADIUS * 2.4,
        );
        ctx.globalAlpha = 1;
      }

      const scrollOffsetY = (((window.scrollY * 0.18) % CELL_SIZE) + CELL_SIZE) % CELL_SIZE;
      const cols = Math.ceil(width / CELL_SIZE) + 3;
      const rows = Math.ceil(height / CELL_SIZE) + 3;
      const originX = -CELL_SIZE;
      const originY = -CELL_SIZE - scrollOffsetY;

      const grid: GridPoint[][] = new Array(rows);

      for (let r = 0; r < rows; r += 1) {
        const rowPoints: GridPoint[] = new Array(cols);
        const baseY = originY + r * CELL_SIZE;

        for (let c = 0; c < cols; c += 1) {
          const baseX = originX + c * CELL_SIZE;

          if (prefersReducedMotion) {
            rowPoints[c] = { x: baseX, y: baseY, influence: 0 };
            continue;
          }

          // Gentle ambient wave across the entire grid
          const ambientWaveX =
            Math.sin(baseY * 0.012 + elapsedSec * 1.15) * 2.4 +
            Math.cos((baseX + baseY) * 0.008 - elapsedSec * 0.8) * 1.2;
          const ambientWaveY =
            Math.cos(baseX * 0.012 + elapsedSec * 1.05) * 2.4 +
            Math.sin((baseX - baseY) * 0.008 + elapsedSec * 0.75) * 1.2;

          let offsetX = ambientWaveX;
          let offsetY = ambientWaveY;
          let influence = 0;

          // Cursor wave & magnetic displacement
          if (pointer.intensity > 0.005) {
            const dx = baseX - pointer.x;
            const dy = baseY - pointer.y;
            const dist = Math.hypot(dx, dy);

            if (dist < CURSOR_RADIUS) {
              const norm = 1 - dist / CURSOR_RADIUS;
              const smoothFalloff = norm * norm * (3 - 2 * norm);
              const invDist = dist > 0.001 ? 1 / dist : 0;
              const wave = Math.sin(dist * 0.048 - elapsedSec * 5.2);
              const pushAmp = (8.5 + Math.min(pointer.speed * 0.18, 8)) * smoothFalloff * pointer.intensity;
              const rippleAmp = wave * 6.5 * smoothFalloff * pointer.intensity;

              offsetX += dx * invDist * (pushAmp + rippleAmp);
              offsetY += dy * invDist * (pushAmp + rippleAmp) + wave * 2.5 * smoothFalloff * pointer.intensity;
              influence = Math.max(influence, smoothFalloff * pointer.intensity);
            }
          }

          // Expanding click/motion ripple rings
          for (let k = 0; k < ripples.length; k += 1) {
            const rp = ripples[k];
            const age = (now - rp.bornAt) / RIPPLE_DURATION_MS;
            const ringRadius = age * 360;
            const dx = baseX - rp.x;
            const dy = baseY - rp.y;
            const dist = Math.hypot(dx, dy);
            const band = Math.abs(dist - ringRadius);
            const bandWidth = 76;

            if (band < bandWidth) {
              const ringMask = (1 - band / bandWidth) * (1 - age);
              const invDist = dist > 0.001 ? 1 / dist : 0;
              const pulse = Math.sin((dist - ringRadius) * 0.12) * 11 * rp.strength * ringMask;
              offsetX += dx * invDist * pulse;
              offsetY += dy * invDist * pulse;
              influence = Math.max(influence, ringMask * 0.9);
            }
          }

          rowPoints[c] = {
            x: baseX + offsetX,
            y: baseY + offsetY,
            influence: Math.min(1, influence),
          };
        }
        grid[r] = rowPoints;
      }

      // Draw base grid lines
      ctx.lineWidth = 1;
      ctx.strokeStyle = palette.baseLine;
      ctx.beginPath();

      for (let r = 0; r < rows; r += 1) {
        const row = grid[r];
        ctx.moveTo(row[0].x, row[0].y);
        for (let c = 1; c < cols; c += 1) {
          ctx.lineTo(row[c].x, row[c].y);
        }
      }

      for (let c = 0; c < cols; c += 1) {
        ctx.moveTo(grid[0][c].x, grid[0][c].y);
        for (let r = 1; r < rows; r += 1) {
          ctx.lineTo(grid[r][c].x, grid[r][c].y);
        }
      }
      ctx.stroke();

      // Highlight segments & intersection nodes energized by cursor/ripples
      if (!prefersReducedMotion) {
        for (let r = 0; r < rows; r += 1) {
          for (let c = 0; c < cols; c += 1) {
            const p = grid[r][c];
            if (p.influence <= 0.04) continue;

            if (c + 1 < cols) {
              const right = grid[r][c + 1];
              const segGlow = Math.max(p.influence, right.influence);
              ctx.strokeStyle = `rgba(${palette.accentRgb}, ${(segGlow * (palette.isDark ? 0.38 : 0.28)).toFixed(3)})`;
              ctx.lineWidth = 1 + segGlow * 0.65;
              ctx.beginPath();
              ctx.moveTo(p.x, p.y);
              ctx.lineTo(right.x, right.y);
              ctx.stroke();
            }

            if (r + 1 < rows) {
              const down = grid[r + 1][c];
              const segGlow = Math.max(p.influence, down.influence);
              ctx.strokeStyle = `rgba(${palette.secondaryRgb}, ${(segGlow * (palette.isDark ? 0.34 : 0.24)).toFixed(3)})`;
              ctx.lineWidth = 1 + segGlow * 0.65;
              ctx.beginPath();
              ctx.moveTo(p.x, p.y);
              ctx.lineTo(down.x, down.y);
              ctx.stroke();
            }

            if (p.influence > 0.16) {
              ctx.fillStyle = `rgba(${palette.accentRgb}, ${(p.influence * (palette.isDark ? 0.72 : 0.55)).toFixed(3)})`;
              ctx.beginPath();
              ctx.arc(p.x, p.y, 1.3 + p.influence * 1.4, 0, Math.PI * 2);
              ctx.fill();
            }
          }
        }
      }
    };

    const tick = (now: number) => {
      drawFrame(now);
      if (!prefersReducedMotion) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const startLoop = () => {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }
      if (prefersReducedMotion) {
        drawFrame(performance.now());
      } else {
        startTime = performance.now();
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const handlePointerMove = (event: PointerEvent) => {
      if (prefersReducedMotion) return;
      const now = performance.now();
      const dist = Math.hypot(event.clientX - lastMoveX, event.clientY - lastMoveY);
      pointer.targetX = event.clientX;
      pointer.targetY = event.clientY;
      pointer.targetIntensity = 1;
      pointer.speed = Math.min(48, pointer.speed * 0.6 + dist * 0.5);

      if (dist > 56 && now - lastRippleAt > 140) {
        pushRipple(event.clientX, event.clientY, Math.min(1, 0.45 + dist / 160), now);
        lastRippleAt = now;
        lastMoveX = event.clientX;
        lastMoveY = event.clientY;
      }
    };

    const handlePointerDown = (event: PointerEvent) => {
      if (prefersReducedMotion) return;
      pointer.targetX = event.clientX;
      pointer.targetY = event.clientY;
      pointer.targetIntensity = 1;
      pushRipple(event.clientX, event.clientY, 1.15, performance.now());
    };

    const handlePointerLeave = () => {
      pointer.targetIntensity = 0;
    };

    const handleVisibility = () => {
      if (document.hidden) {
        if (rafId !== null) {
          window.cancelAnimationFrame(rafId);
          rafId = null;
        }
      } else {
        startLoop();
      }
    };

    const handleMotionChange = (event: MediaQueryListEvent) => {
      prefersReducedMotion = event.matches;
      startLoop();
    };

    const themeObserver = new MutationObserver(() => {
      palette = readThemePalette();
      if (prefersReducedMotion) {
        drawFrame(performance.now());
      }
    });
    themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-theme'],
    });

    resize();
    startLoop();

    window.addEventListener('resize', resize);
    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    window.addEventListener('pointerdown', handlePointerDown, { passive: true });
    document.addEventListener('mouseleave', handlePointerLeave);
    document.addEventListener('visibilitychange', handleVisibility);
    reducedMotionQuery?.addEventListener?.('change', handleMotionChange);

    return () => {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
      }
      themeObserver.disconnect();
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('mouseleave', handlePointerLeave);
      document.removeEventListener('visibilitychange', handleVisibility);
      reducedMotionQuery?.removeEventListener?.('change', handleMotionChange);
    };
  }, []);

  return <canvas ref={canvasRef} className="interactive-grid-canvas" aria-hidden="true" />;
}
