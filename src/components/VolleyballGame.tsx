import React, { useEffect, useRef } from 'react';
import type { MiniGameProps } from '../types';
import { soundEffects } from '../utils/soundEffects';

interface BallEntity {
  index: number;
  x: number;
  y: number;
  baseX: number;
  baseY: number;
  radius: number;
  phase: number;
  scale: number;
  launched: boolean;
  startX: number;
  startY: number;
  targetX: number;
  targetY: number;
  flightT: number;
  landed: boolean;
}

interface Ripple {
  x: number;
  y: number;
  radius: number;
  alpha: number;
  color: string;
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

export const VolleyballGame: React.FC<MiniGameProps> = ({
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

    const buildBalls = (): BallEntity[] => {
      const compact = width < 460;
      const radius = compact ? 34 : 42;
      const xs = [width * 0.19, width * 0.5, width * 0.81];
      const baseY = height * 0.67;

      return [0, 1, 2].map((index) => ({
        index,
        x: xs[index],
        y: baseY,
        baseX: xs[index],
        baseY,
        radius,
        phase: index * 2.1,
        scale: 1,
        launched: false,
        startX: xs[index],
        startY: baseY,
        targetX: width * 0.5,
        targetY: 64,
        flightT: 0,
        landed: false,
      }));
    };

    let balls: BallEntity[] = buildBalls();

    const resize = () => {
      width = Math.max(300, container.clientWidth);
      height = Math.max(340, container.clientHeight);
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const compact = width < 460;
      const radius = compact ? 34 : 42;
      const xs = [width * 0.19, width * 0.5, width * 0.81];
      const baseY = height * 0.67;

      balls.forEach((b, idx) => {
        b.baseX = xs[idx];
        b.baseY = baseY;
        b.radius = radius;
        if (!b.launched && !b.landed) {
          b.x = xs[idx];
          b.y = baseY;
        }
        b.targetX = width * 0.5;
      });
    };
    resize();

    const ro = new ResizeObserver(resize);
    ro.observe(container);

    let activeLaunchIndex = -1;
    let resolved = false;
    let resolveTimer: number | null = null;
    const ripples: Ripple[] = [];
    const particles: Particle[] = [];

    const spawnBurst = (x: number, y: number, color: string) => {
      for (let i = 0; i < 20; i++) {
        const ang = (Math.PI * 2 * i) / 20 + Math.random() * 0.2;
        const spd = 70 + Math.random() * 140;
        particles.push({
          x,
          y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          life: 0,
          maxLife: 0.55 + Math.random() * 0.2,
          color,
          size: 2.5 + Math.random() * 3,
        });
      }
    };

    const launchBall = (ballIndex: number) => {
      if (disabledRef.current || resolved || activeLaunchIndex !== -1) return;
      const ball = balls[ballIndex];
      if (!ball) return;

      activeLaunchIndex = ballIndex;
      ball.launched = true;
      ball.startX = ball.x;
      ball.startY = ball.y;
      ball.targetX = width * 0.5;
      ball.targetY = 64;
      ball.flightT = 0;

      soundEffects.playBallHit();
      ripples.push({
        x: ball.x,
        y: ball.y,
        radius: ball.radius,
        alpha: 0.8,
        color: '#0D9488',
      });
    };

    let dragStartBall = -1;
    let dragStartY = 0;

    const getLocalCoords = (clientX: number, clientY: number) => {
      const rect = canvas.getBoundingClientRect();
      return {
        x: clientX - rect.left,
        y: clientY - rect.top,
      };
    };

    const findHitBall = (px: number, py: number): number => {
      const compact = width < 460;
      const plaqueW = compact ? Math.min(104, width * 0.29) : Math.min(148, width * 0.27);
      const plaqueH = 44;

      for (const b of balls) {
        const dist = Math.hypot(px - b.x, py - b.y);
        const plaqueX = b.baseX - plaqueW / 2;
        const plaqueY = b.baseY + b.radius + 12;
        const hitPlaque =
          px >= plaqueX &&
          px <= plaqueX + plaqueW &&
          py >= plaqueY &&
          py <= plaqueY + plaqueH;

        if (dist <= b.radius + 10 || hitPlaque) {
          return b.index;
        }
      }
      return -1;
    };

    const handlePointerDown = (e: PointerEvent) => {
      if (disabledRef.current || resolved || activeLaunchIndex !== -1) return;
      const pos = getLocalCoords(e.clientX, e.clientY);
      const idx = findHitBall(pos.x, pos.y);
      if (idx !== -1) {
        dragStartBall = idx;
        dragStartY = pos.y;
      }
    };

    const handlePointerMove = (e: PointerEvent) => {
      if (dragStartBall === -1 || activeLaunchIndex !== -1) return;
      const pos = getLocalCoords(e.clientX, e.clientY);
      if (dragStartY - pos.y > 24) {
        const idx = dragStartBall;
        dragStartBall = -1;
        launchBall(idx);
      }
    };

    const handlePointerUp = (e: PointerEvent) => {
      if (dragStartBall === -1 || activeLaunchIndex !== -1) return;
      const pos = getLocalCoords(e.clientX, e.clientY);
      const idx = findHitBall(pos.x, pos.y);
      const targetIdx = idx !== -1 ? idx : dragStartBall;
      dragStartBall = -1;
      launchBall(targetIdx);
    };

    const handlePointerCancel = () => {
      dragStartBall = -1;
    };

    canvas.addEventListener('pointerdown', handlePointerDown);
    canvas.addEventListener('pointermove', handlePointerMove);
    canvas.addEventListener('pointerup', handlePointerUp);
    canvas.addEventListener('pointercancel', handlePointerCancel);

    let rafId = 0;
    let lastTime = performance.now();
    let elapsed = 0;

    const drawVolleyball = (
      x: number,
      y: number,
      r: number,
      rotation: number,
      highlightState: 'idle' | 'correct' | 'wrong'
    ) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rotation);

      // Base sphere
      const grad = ctx.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.12, 0, 0, r);
      if (highlightState === 'correct') {
        grad.addColorStop(0, '#FFFFFF');
        grad.addColorStop(1, '#D1FAE5');
      } else if (highlightState === 'wrong') {
        grad.addColorStop(0, '#FFFFFF');
        grad.addColorStop(1, '#FEE2E2');
      } else {
        grad.addColorStop(0, '#FFFFFF');
        grad.addColorStop(0.75, '#F6F0E2');
        grad.addColorStop(1, '#E2D6BE');
      }

      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fillStyle = grad;
      ctx.fill();

      // Clip seams inside ball
      ctx.save();
      ctx.beginPath();
      ctx.arc(0, 0, r - 1, 0, Math.PI * 2);
      ctx.clip();

      // Colored panel stripe (emerald / teal & warm sand-gold)
      ctx.strokeStyle =
        highlightState === 'correct'
          ? '#059669'
          : highlightState === 'wrong'
          ? '#DC2626'
          : '#0F6B50';
      ctx.lineWidth = r * 0.24;
      ctx.beginPath();
      ctx.arc(-r * 0.55, 0, r * 1.05, -0.9, 0.9);
      ctx.stroke();

      ctx.strokeStyle =
        highlightState === 'correct'
          ? '#10B981'
          : highlightState === 'wrong'
          ? '#EF4444'
          : '#C68B2C';
      ctx.lineWidth = r * 0.22;
      ctx.beginPath();
      ctx.arc(r * 0.6, 0, r * 1.05, Math.PI - 0.9, Math.PI + 0.9);
      ctx.stroke();

      // Crisp seam outlines
      ctx.strokeStyle = 'rgba(19, 42, 36, 0.25)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(-r * 0.55, 0, r * 0.94, -1.1, 1.1);
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(r * 0.6, 0, r * 0.94, Math.PI - 1.1, Math.PI + 1.1);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(-r * 0.15, -r);
      ctx.quadraticCurveTo(0, 0, -r * 0.15, r);
      ctx.stroke();

      ctx.restore();

      // Outer border
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.strokeStyle =
        highlightState === 'correct'
          ? '#059669'
          : highlightState === 'wrong'
          ? '#DC2626'
          : '#1F493D';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.restore();
    };

    const frame = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.04);
      lastTime = now;
      elapsed += dt;

      // Update ball animations
      balls.forEach((b) => {
        if (b.launched && !b.landed) {
          b.flightT = Math.min(1, b.flightT + dt * 1.9);
          const t = b.flightT;
          // Smooth ease-out X, parabolic arc Y simulating jump over the net
          const easeX = 1 - Math.pow(1 - t, 2);
          b.x = b.startX + (b.targetX - b.startX) * easeX;
          const linearY = b.startY + (b.targetY - b.startY) * t;
          const arcLift = Math.sin(t * Math.PI) * 85;
          b.y = linearY - arcLift;
          b.scale = 1 + Math.sin(t * Math.PI) * 0.22 - t * 0.25;

          if (t >= 1) {
            b.landed = true;
            resolved = true;
            const isRight = b.index === question.correctIndex;
            if (isRight) {
              soundEffects.playCorrect();
              spawnBurst(b.x, b.y, '#059669');
            } else {
              soundEffects.playWrong();
              spawnBurst(b.x, b.y, '#DC2626');
            }
            resolveTimer = window.setTimeout(() => {
              onAnswerRef.current(b.index);
            }, 420);
          }
        } else if (!b.launched) {
          b.y = b.baseY + Math.sin(elapsed * 2.1 + b.phase) * 5;
          b.scale = 1;
        }
      });

      // Update ripples
      for (let i = ripples.length - 1; i >= 0; i--) {
        ripples[i].radius += 90 * dt;
        ripples[i].alpha -= 1.8 * dt;
        if (ripples[i].alpha <= 0) ripples.splice(i, 1);
      }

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
        p.vy += 170 * dt;
      }

      // --- DRAW ---
      ctx.clearRect(0, 0, width, height);

      // Court backdrop
      const bgGrad = ctx.createLinearGradient(0, 0, 0, height);
      bgGrad.addColorStop(0, '#EBF4F1');
      bgGrad.addColorStop(0.38, '#F6F3EB');
      bgGrad.addColorStop(1, '#EAE0CB');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, width, height);

      // Target landing zone at top center
      const zoneW = Math.min(240, width * 0.62);
      const zoneH = 74;
      const zoneX = width / 2 - zoneW / 2;
      const zoneY = 26;

      drawRoundedRect(ctx, zoneX, zoneY, zoneW, zoneH, 16);
      ctx.fillStyle = 'rgba(13, 148, 136, 0.1)';
      ctx.fill();
      ctx.setLineDash([7, 5]);
      ctx.strokeStyle = '#0D9488';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = '#0F6B50';
      ctx.direction = 'rtl';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '700 13px Cairo, sans-serif';
      ctx.fillText('منطقة الهدف', width / 2, zoneY + 20);

      // Volleyball Net across upper-middle court
      const netY = height * 0.36;
      const netLeft = 18;
      const netRight = width - 18;
      const netHeight = 32;

      // Net posts
      ctx.fillStyle = '#52655E';
      ctx.fillRect(netLeft - 3, netY - 6, 6, netHeight + 22);
      ctx.fillRect(netRight - 3, netY - 6, 6, netHeight + 22);

      // Net mesh
      ctx.fillStyle = 'rgba(255, 255, 255, 0.38)';
      ctx.fillRect(netLeft, netY, netRight - netLeft, netHeight);
      ctx.strokeStyle = 'rgba(61, 82, 75, 0.25)';
      ctx.lineWidth = 1;
      for (let nx = netLeft; nx <= netRight; nx += 14) {
        ctx.beginPath();
        ctx.moveTo(nx, netY);
        ctx.lineTo(nx, netY + netHeight);
        ctx.stroke();
      }
      for (let ny = netY; ny <= netY + netHeight; ny += 10) {
        ctx.beginPath();
        ctx.moveTo(netLeft, ny);
        ctx.lineTo(netRight, ny);
        ctx.stroke();
      }
      // White top net tape
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(netLeft, netY - 3, netRight - netLeft, 6);
      ctx.strokeStyle = '#CBD5E1';
      ctx.lineWidth = 1;
      ctx.strokeRect(netLeft, netY - 3, netRight - netLeft, 6);

      // Ripples
      ripples.forEach((rp) => {
        ctx.save();
        ctx.globalAlpha = Math.max(0, rp.alpha);
        ctx.strokeStyle = rp.color;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(rp.x, rp.y, rp.radius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      });

      const compact = width < 460;
      const plaqueW = compact
        ? Math.min(104, width * 0.29)
        : Math.min(148, width * 0.27);
      const plaqueH = compact ? 44 : 48;

      // Draw balls (non-launched first, launched on top so it flies cleanly over the net!)
      const orderedBalls = [...balls].sort((a, b) =>
        a.launched === b.launched ? 0 : a.launched ? 1 : -1
      );

      orderedBalls.forEach((b) => {
        const highlightState =
          b.landed
            ? b.index === question.correctIndex
              ? 'correct'
              : 'wrong'
            : 'idle';

        // Floor shadow under starting spot
        if (!b.launched) {
          ctx.beginPath();
          ctx.ellipse(
            b.baseX,
            b.baseY + b.radius + 6,
            b.radius * 0.72,
            7,
            0,
            0,
            Math.PI * 2
          );
          ctx.fillStyle = 'rgba(19, 42, 36, 0.1)';
          ctx.fill();
        }

        const rot = b.launched
          ? b.flightT * Math.PI * 2.4
          : Math.sin(elapsed * 1.4 + b.phase) * 0.08;

        drawVolleyball(b.x, b.y, b.radius * b.scale, rot, highlightState);

        // Answer plaque at ball lane
        const px = b.baseX - plaqueW / 2;
        const py = b.baseY + b.radius + 14;
        const isSelected = activeLaunchIndex === b.index;

        ctx.save();
        ctx.shadowColor = 'rgba(19, 42, 36, 0.08)';
        ctx.shadowBlur = 8;
        ctx.shadowOffsetY = 3;
        drawRoundedRect(ctx, px, py, plaqueW, plaqueH, 10);
        ctx.fillStyle =
          isSelected && b.landed
            ? b.index === question.correctIndex
              ? '#ECFDF5'
              : '#FEF2F2'
            : '#FFFFFF';
        ctx.fill();
        ctx.restore();

        drawRoundedRect(ctx, px, py, plaqueW, plaqueH, 10);
        ctx.strokeStyle =
          isSelected && b.landed
            ? b.index === question.correctIndex
              ? '#059669'
              : '#DC2626'
            : isSelected
            ? '#0D9488'
            : '#D9CEB8';
        ctx.lineWidth = isSelected ? 2 : 1.5;
        ctx.stroke();

        ctx.fillStyle =
          isSelected && b.landed
            ? b.index === question.correctIndex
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
          question.options[b.index],
          b.baseX,
          py + plaqueH / 2,
          plaqueW - 14,
          17
        );
      });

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
      canvas.removeEventListener('pointercancel', handlePointerCancel);
    };
  }, [question]);

  return (
    <div
      ref={containerRef}
      className="relative w-full h-full select-none overflow-hidden rounded-2xl border border-[#DFD6C3] bg-[#FAF7F0]"
    >
      <canvas
        ref={canvasRef}
        className="block w-full h-full touch-none cursor-pointer"
        aria-label="لعبة الكرة الطائرة"
      />
    </div>
  );
};
