import React, { useEffect, useRef } from 'react';
import type { MiniGameProps } from '../types';
import { soundEffects } from '../utils/soundEffects';

interface FallingOrb {
  index: number;
  x: number;
  baseX: number;
  y: number;
  speed: number;
  swayPhase: number;
  w: number;
  h: number;
  caught: boolean;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function drawArabicTextWrapped(
  ctx: CanvasRenderingContext2D,
  text: string,
  cx: number,
  cy: number,
  maxWidth: number,
  lineHeight: number
) {
  const words = text.split(' ');
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width <= maxWidth) {
      current = test;
    } else {
      if (current) lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);

  const totalHeight = (lines.length - 1) * lineHeight;
  lines.forEach((line, idx) => {
    ctx.fillText(line, cx, cy - totalHeight / 2 + idx * lineHeight);
  });
}

export const BasketGame: React.FC<MiniGameProps> = ({
  question,
  disabled,
  onAnswer,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const disabledRef = useRef(disabled);
  const onAnswerRef = useRef(onAnswer);

  disabledRef.current = disabled;
  onAnswerRef.current = onAnswer;

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = container.clientWidth || 360;
    let height = container.clientHeight || 420;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const getBasketDims = () => {
      const compact = width < 460;
      return {
        w: compact ? 92 : 112,
        h: 42,
        y: height - 54,
      };
    };

    const getOrbDims = () => {
      const compact = width < 460;
      return {
        w: compact ? Math.min(106, width * 0.3) : Math.min(146, width * 0.27),
        h: compact ? 52 : 56,
      };
    };

    // Randomize horizontal lane order each question while keeping well-separated lanes
    const laneOrder = [0, 1, 2].sort(() => Math.random() - 0.5);
    const laneFractions = [0.2, 0.5, 0.8];
    const startHeights = [-35, -155, -275];

    const orbDims = getOrbDims();
    const orbs: FallingOrb[] = [0, 1, 2].map((index) => {
      const laneIdx = laneOrder[index];
      const baseX = width * laneFractions[laneIdx];
      return {
        index,
        x: baseX,
        baseX,
        y: startHeights[laneIdx],
        speed: 78 + (index % 2) * 12,
        swayPhase: index * 1.7,
        w: orbDims.w,
        h: orbDims.h,
        caught: false,
      };
    });

    const basket = {
      x: width / 2,
      targetX: width / 2,
      bounce: 0,
    };

    const resize = () => {
      const prevW = width;
      width = Math.max(300, container.clientWidth);
      height = Math.max(340, container.clientHeight);
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const dims = getOrbDims();
      orbs.forEach((orb) => {
        const laneIdx = laneOrder[orb.index];
        orb.baseX = width * laneFractions[laneIdx];
        orb.w = dims.w;
        orb.h = dims.h;
      });
      if (prevW > 0) {
        basket.x = (basket.x / prevW) * width;
        basket.targetX = (basket.targetX / prevW) * width;
      }
    };
    resize();

    const ro = new ResizeObserver(resize);
    ro.observe(container);

    let resolved = false;
    let resolveTimer: number | null = null;
    let caughtOrbIndex = -1;
    const particles: Particle[] = [];

    const keys = { left: false, right: false };

    const spawnBurst = (x: number, y: number, color: string) => {
      for (let i = 0; i < 18; i++) {
        const ang = (Math.PI * 2 * i) / 18 + Math.random() * 0.25;
        const spd = 70 + Math.random() * 130;
        particles.push({
          x,
          y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 40,
          life: 0,
          maxLife: 0.55 + Math.random() * 0.2,
          color,
          size: 2.5 + Math.random() * 3,
        });
      }
    };

    const clampBasketX = (x: number) => {
      const { w } = getBasketDims();
      return Math.max(w / 2 + 10, Math.min(width - w / 2 - 10, x));
    };

    const updateTargetFromClientX = (clientX: number) => {
      if (disabledRef.current || resolved) return;
      const rect = canvas.getBoundingClientRect();
      basket.targetX = clampBasketX(clientX - rect.left);
    };

    let isPointerDown = false;

    const handlePointerDown = (e: PointerEvent) => {
      if (disabledRef.current || resolved) return;
      isPointerDown = true;
      try {
        canvas.setPointerCapture(e.pointerId);
      } catch {
        // ignore
      }
      updateTargetFromClientX(e.clientX);
    };

    const handlePointerMove = (e: PointerEvent) => {
      if (disabledRef.current || resolved) return;
      // Support both touch dragging and smooth desktop mouse movement
      if (e.pointerType === 'mouse' || isPointerDown) {
        updateTargetFromClientX(e.clientX);
      }
    };

    const handlePointerUp = () => {
      isPointerDown = false;
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') keys.left = true;
      if (e.key === 'ArrowRight') keys.right = true;
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') keys.left = false;
      if (e.key === 'ArrowRight') keys.right = false;
    };

    canvas.addEventListener('pointerdown', handlePointerDown);
    canvas.addEventListener('pointermove', handlePointerMove);
    canvas.addEventListener('pointerup', handlePointerUp);
    canvas.addEventListener('pointercancel', handlePointerUp);
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);

    let rafId = 0;
    let lastTime = performance.now();
    let elapsed = 0;

    const frame = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.04);
      lastTime = now;
      elapsed += dt;

      const bDims = getBasketDims();

      // Keyboard steering
      if (!resolved && !disabledRef.current) {
        const keySpeed = 380;
        if (keys.left) basket.targetX = clampBasketX(basket.targetX - keySpeed * dt);
        if (keys.right) basket.targetX = clampBasketX(basket.targetX + keySpeed * dt);
      }

      // Smooth basket follow
      basket.x += (basket.targetX - basket.x) * Math.min(1, dt * 16);
      if (basket.bounce > 0) {
        basket.bounce = Math.max(0, basket.bounce - dt * 3.5);
      }

      // Update falling orbs
      orbs.forEach((orb) => {
        if (resolved) return;

        orb.y += orb.speed * dt;
        const swayAmp = width < 460 ? 8 : 14;
        orb.x = Math.max(
          orb.w / 2 + 8,
          Math.min(
            width - orb.w / 2 - 8,
            orb.baseX + Math.sin(elapsed * 1.6 + orb.swayPhase) * swayAmp
          )
        );

        // Collision with basket rim
        const orbBottom = orb.y + orb.h / 2;
        const orbTop = orb.y - orb.h / 2;
        const basketTop = bDims.y - bDims.h / 2;
        const basketBottom = bDims.y + bDims.h / 2;

        const overlapX = Math.abs(orb.x - basket.x) <= bDims.w * 0.48 + orb.w * 0.28;
        const overlapY = orbBottom >= basketTop + 4 && orbTop <= basketBottom - 6;

        if (overlapX && overlapY) {
          orb.caught = true;
          caughtOrbIndex = orb.index;
          resolved = true;
          basket.bounce = 1;

          soundEffects.playCatch();
          const isRight = orb.index === question.correctIndex;
          if (isRight) {
            soundEffects.playCorrect();
            spawnBurst(basket.x, basketTop, '#059669');
          } else {
            soundEffects.playWrong();
            spawnBurst(basket.x, basketTop, '#DC2626');
          }

          resolveTimer = window.setTimeout(() => {
            onAnswerRef.current(orb.index);
          }, 420);
          return;
        }

        // Loop back smoothly if missed
        if (orb.y - orb.h / 2 > height + 16) {
          const minY = Math.min(...orbs.map((o) => o.y));
          orb.y = Math.min(-orb.h, minY - 125);
        }
      });

      // Update particles
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.life += dt;
        if (p.life >= p.maxLife) {
          particles.splice(i, 1);
          continue;
        }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 180 * dt;
      }

      // --- DRAW ---
      ctx.clearRect(0, 0, width, height);

      const bgGrad = ctx.createLinearGradient(0, 0, 0, height);
      bgGrad.addColorStop(0, '#EAF3F0');
      bgGrad.addColorStop(0.75, '#FAF7F0');
      bgGrad.addColorStop(1, '#E9DFCA');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, width, height);

      // Subtle vertical guide tracks
      ctx.strokeStyle = 'rgba(15, 107, 80, 0.06)';
      ctx.lineWidth = 1;
      laneFractions.forEach((f) => {
        ctx.beginPath();
        ctx.setLineDash([4, 6]);
        ctx.moveTo(width * f, 12);
        ctx.lineTo(width * f, height - 70);
        ctx.stroke();
      });
      ctx.setLineDash([]);

      // Draw falling answer orbs
      const compact = width < 460;
      orbs.forEach((orb) => {
        if (orb.y < -orb.h - 10) return;

        const isCaughtThis = caughtOrbIndex === orb.index;
        const isRight = orb.index === question.correctIndex;

        const ox = orb.x - orb.w / 2;
        const oy = orb.y - orb.h / 2;

        // Soft drop shadow
        ctx.save();
        ctx.shadowColor = 'rgba(19, 42, 36, 0.1)';
        ctx.shadowBlur = 10;
        ctx.shadowOffsetY = 4;
        drawRoundedRect(ctx, ox, oy, orb.w, orb.h, orb.h / 2);
        ctx.fillStyle = isCaughtThis
          ? isRight
            ? '#ECFDF5'
            : '#FEF2F2'
          : '#FFFFFF';
        ctx.fill();
        ctx.restore();

        // Colored rim
        drawRoundedRect(ctx, ox, oy, orb.w, orb.h, orb.h / 2);
        ctx.strokeStyle = isCaughtThis
          ? isRight
            ? '#059669'
            : '#DC2626'
          : '#0D9488';
        ctx.lineWidth = isCaughtThis ? 2.5 : 2;
        ctx.stroke();

        // Small decorative top knot/sparkle ring
        ctx.beginPath();
        ctx.arc(orb.x, oy + 6, 3, 0, Math.PI * 2);
        ctx.fillStyle = isCaughtThis
          ? isRight
            ? '#059669'
            : '#DC2626'
          : '#C68B2C';
        ctx.fill();

        // Arabic option text
        ctx.fillStyle = isCaughtThis
          ? isRight
            ? '#065F46'
            : '#991B1B'
          : '#132A24';
        ctx.direction = 'rtl';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = compact
          ? '700 12.5px Cairo, sans-serif'
          : '700 14px Cairo, sans-serif';
        drawArabicTextWrapped(
          ctx,
          question.options[orb.index],
          orb.x,
          orb.y + 1,
          orb.w - 18,
          17
        );
      });

      // Draw catch basket
      const bounceY = Math.sin(basket.bounce * Math.PI) * 8;
      const bx = basket.x;
      const by = bDims.y + bounceY;
      const bw = bDims.w;
      const bh = bDims.h;

      // Basket floor shadow
      ctx.beginPath();
      ctx.ellipse(bx, bDims.y + bh / 2 + 8, bw * 0.44, 6, 0, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(19, 42, 36, 0.14)';
      ctx.fill();

      // Trapezoid woven basket body
      ctx.beginPath();
      ctx.moveTo(bx - bw / 2 + 4, by - bh / 2 + 6);
      ctx.lineTo(bx + bw / 2 - 4, by - bh / 2 + 6);
      ctx.lineTo(bx + bw * 0.36, by + bh / 2);
      ctx.lineTo(bx - bw * 0.36, by + bh / 2);
      ctx.closePath();

      const basketGrad = ctx.createLinearGradient(0, by - bh / 2, 0, by + bh / 2);
      basketGrad.addColorStop(0, '#D49A3A');
      basketGrad.addColorStop(1, '#A67222');
      ctx.fillStyle = basketGrad;
      ctx.fill();
      ctx.strokeStyle = '#7C5214';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Woven cross lines
      ctx.save();
      ctx.clip();
      ctx.strokeStyle = 'rgba(124, 82, 20, 0.35)';
      ctx.lineWidth = 1.5;
      for (let wx = -bw / 2; wx <= bw / 2; wx += 14) {
        ctx.beginPath();
        ctx.moveTo(bx + wx, by - bh / 2);
        ctx.lineTo(bx + wx * 0.75, by + bh / 2);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.moveTo(bx - bw / 2, by + 2);
      ctx.lineTo(bx + bw / 2, by + 2);
      ctx.stroke();
      ctx.restore();

      // Emerald top rim of basket
      drawRoundedRect(ctx, bx - bw / 2, by - bh / 2, bw, 11, 5.5);
      ctx.fillStyle = '#0F6B50';
      ctx.fill();
      ctx.strokeStyle = '#0B4F3B';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Draw particles
      particles.forEach((p) => {
        ctx.globalAlpha = 1 - p.life / p.maxLife;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.globalAlpha = 1;

      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(rafId);
      if (resolveTimer) window.clearTimeout(resolveTimer);
      ro.disconnect();
      canvas.removeEventListener('pointerdown', handlePointerDown);
      canvas.removeEventListener('pointermove', handlePointerMove);
      canvas.removeEventListener('pointerup', handlePointerUp);
      canvas.removeEventListener('pointercancel', handlePointerUp);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, [question]);

  return (
    <div
      ref={containerRef}
      className="relative w-full h-full select-none overflow-hidden rounded-2xl border border-[#DFD6C3] bg-[#FAF7F0]"
    >
      <canvas
        ref={canvasRef}
        className="block w-full h-full touch-none cursor-ew-resize"
        aria-label="لعبة سلة الإجابات"
      />
    </div>
  );
};
