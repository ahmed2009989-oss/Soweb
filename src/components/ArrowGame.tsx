import React, { useEffect, useRef } from 'react';
import type { MiniGameProps } from '../types';
import { soundEffects } from '../utils/soundEffects';

interface TargetBoard {
  index: number;
  x: number;
  y: number;
  baseY: number;
  radius: number;
  plaqueW: number;
  plaqueH: number;
  phase: number;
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

export const ArrowGame: React.FC<MiniGameProps> = ({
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

    const resize = () => {
      width = Math.max(300, container.clientWidth);
      height = Math.max(340, container.clientHeight);
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const ro = new ResizeObserver(resize);
    ro.observe(container);

    // Game physics state
    let isAiming = false;
    let activePointerId: number | null = null;
    let launchDx = 0;
    let launchDy = 0;
    let hasPulledOnce = false;

    const arrow = {
      active: false,
      stuck: false,
      stuckTargetIdx: -1,
      stuckOffsetX: 0,
      stuckOffsetY: 0,
      x: width / 2,
      y: height - 74,
      vx: 0,
      vy: 0,
      angle: -Math.PI / 2,
      trail: [] as { x: number; y: number }[],
    };

    let resolved = false;
    let resolveTimer: number | null = null;
    const particles: Particle[] = [];

    const getBowPos = () => ({
      x: width / 2,
      y: height - 76,
    });

    const getTargets = (t: number): TargetBoard[] => {
      const compact = width < 460;
      const radius = compact ? 27 : 34;
      const plaqueW = compact ? Math.min(104, width * 0.29) : Math.min(148, width * 0.27);
      const plaqueH = compact ? 44 : 48;
      const xs = [width * 0.19, width * 0.5, width * 0.81];
      const baseYs = [92, 66, 92];

      return [0, 1, 2].map((index) => {
        const phase = index * 1.9;
        const bob = Math.sin(t * 1.4 + phase) * 3.5;
        return {
          index,
          x: xs[index],
          y: baseYs[index] + bob,
          baseY: baseYs[index],
          radius,
          plaqueW,
          plaqueH,
          phase,
        };
      });
    };

    const spawnBurst = (x: number, y: number, color: string) => {
      for (let i = 0; i < 18; i++) {
        const ang = (Math.PI * 2 * i) / 18 + Math.random() * 0.2;
        const spd = 80 + Math.random() * 140;
        particles.push({
          x,
          y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          life: 0,
          maxLife: 0.55 + Math.random() * 0.25,
          color,
          size: 2.5 + Math.random() * 3,
        });
      }
    };

    const maxPull = 95;

    const getLocalCoords = (clientX: number, clientY: number) => {
      const rect = canvas.getBoundingClientRect();
      return {
        x: clientX - rect.left,
        y: clientY - rect.top,
      };
    };

    const computeLaunch = (px: number, py: number) => {
      const bow = getBowPos();
      let dx = bow.x - px;
      let dy = bow.y - py;

      // If user taps above bow rather than pulling down, aim toward tap gracefully
      if (dy > -12) {
        dx = px - bow.x;
        dy = py - bow.y;
      }

      if (dy > -22) dy = -22;

      const dist = Math.hypot(dx, dy);
      if (dist > maxPull) {
        dx = (dx / dist) * maxPull;
        dy = (dy / dist) * maxPull;
      }
      launchDx = dx;
      launchDy = dy;
    };

    const handlePointerDown = (e: PointerEvent) => {
      if (disabledRef.current || resolved || arrow.active || arrow.stuck) return;
      const pos = getLocalCoords(e.clientX, e.clientY);
      isAiming = true;
      activePointerId = e.pointerId;
      hasPulledOnce = true;
      try {
        canvas.setPointerCapture(e.pointerId);
      } catch {
        // ignore
      }
      soundEffects.playBowPull();
      computeLaunch(pos.x, pos.y);
    };

    const handlePointerMove = (e: PointerEvent) => {
      if (!isAiming || e.pointerId !== activePointerId) return;
      const pos = getLocalCoords(e.clientX, e.clientY);
      computeLaunch(pos.x, pos.y);
    };

    const handlePointerUp = (e: PointerEvent) => {
      if (!isAiming || e.pointerId !== activePointerId) return;
      isAiming = false;
      activePointerId = null;

      const pullPower = Math.hypot(launchDx, launchDy);
      if (pullPower < 20) {
        launchDx = 0;
        launchDy = 0;
        return;
      }

      const bow = getBowPos();
      const speed = 560 + (pullPower / maxPull) * 430;
      const angle = Math.atan2(launchDy, launchDx);

      arrow.active = true;
      arrow.stuck = false;
      arrow.x = bow.x;
      arrow.y = bow.y - 8;
      arrow.vx = Math.cos(angle) * speed;
      arrow.vy = Math.sin(angle) * speed;
      arrow.angle = angle;
      arrow.trail = [];

      launchDx = 0;
      launchDy = 0;
      soundEffects.playBowRelease();
    };

    canvas.addEventListener('pointerdown', handlePointerDown);
    canvas.addEventListener('pointermove', handlePointerMove);
    canvas.addEventListener('pointerup', handlePointerUp);
    canvas.addEventListener('pointercancel', handlePointerUp);

    let rafId = 0;
    let lastTime = performance.now();
    let elapsed = 0;

    const gravity = 260;

    const frame = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.04);
      lastTime = now;
      elapsed += dt;

      const targets = getTargets(elapsed);
      const bow = getBowPos();

      // Update arrow physics
      if (arrow.active) {
        arrow.trail.push({ x: arrow.x, y: arrow.y });
        if (arrow.trail.length > 14) arrow.trail.shift();

        arrow.vy += gravity * dt;
        arrow.x += arrow.vx * dt;
        arrow.y += arrow.vy * dt;
        arrow.angle = Math.atan2(arrow.vy, arrow.vx);

        // Tip of the arrow
        const tipX = arrow.x + Math.cos(arrow.angle) * 20;
        const tipY = arrow.y + Math.sin(arrow.angle) * 20;

        // Check collision with targets (board circle OR answer plaque)
        for (const t of targets) {
          const distCircle = Math.hypot(tipX - t.x, tipY - t.y);
          const plaqueX = t.x - t.plaqueW / 2;
          const plaqueY = t.y + t.radius + 8;
          const hitPlaque =
            tipX >= plaqueX &&
            tipX <= plaqueX + t.plaqueW &&
            tipY >= plaqueY &&
            tipY <= plaqueY + t.plaqueH;

          if (distCircle <= t.radius + 6 || hitPlaque) {
            arrow.active = false;
            arrow.stuck = true;
            arrow.stuckTargetIdx = t.index;
            arrow.stuckOffsetX = arrow.x - t.x;
            arrow.stuckOffsetY = arrow.y - t.y;
            resolved = true;

            const isRight = t.index === question.correctIndex;
            if (isRight) {
              soundEffects.playCorrect();
              spawnBurst(tipX, tipY, '#059669');
            } else {
              soundEffects.playWrong();
              spawnBurst(tipX, tipY, '#DC2626');
            }

            resolveTimer = window.setTimeout(() => {
              onAnswerRef.current(t.index);
            }, 520);
            break;
          }
        }

        // Off-screen miss -> reset cleanly
        if (
          arrow.active &&
          (arrow.x < -50 ||
            arrow.x > width + 50 ||
            arrow.y < -60 ||
            arrow.y > height + 50)
        ) {
          arrow.active = false;
          arrow.trail = [];
        }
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
        p.vy += 180 * dt;
      }

      // --- DRAW ---
      ctx.clearRect(0, 0, width, height);

      // Subtle courtyard backdrop
      const bgGrad = ctx.createLinearGradient(0, 0, 0, height);
      bgGrad.addColorStop(0, '#F4EFE3');
      bgGrad.addColorStop(0.68, '#FAF7F0');
      bgGrad.addColorStop(1, '#EDE5D2');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, width, height);

      // Subtle range distance arcs
      ctx.strokeStyle = 'rgba(15, 107, 80, 0.08)';
      ctx.lineWidth = 1.5;
      [150, 240, 330].forEach((r) => {
        ctx.beginPath();
        ctx.arc(bow.x, bow.y, r, Math.PI * 1.12, Math.PI * 1.88);
        ctx.stroke();
      });

      // Draw targets & plaques
      targets.forEach((t) => {
        const isHitThis = arrow.stuck && arrow.stuckTargetIdx === t.index;
        const isCorrectTarget = t.index === question.correctIndex;

        // Wooden post behind target
        ctx.fillStyle = '#B89B72';
        ctx.fillRect(t.x - 4, t.y + t.radius * 0.4, 8, t.radius + 54);

        // Shadow
        ctx.beginPath();
        ctx.arc(t.x, t.y + 4, t.radius + 2, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(19, 42, 36, 0.1)';
        ctx.fill();

        // Outer ring
        ctx.beginPath();
        ctx.arc(t.x, t.y, t.radius, 0, Math.PI * 2);
        ctx.fillStyle = isHitThis
          ? isCorrectTarget
            ? '#059669'
            : '#DC2626'
          : '#0F6B50';
        ctx.fill();

        // Middle ring
        ctx.beginPath();
        ctx.arc(t.x, t.y, t.radius * 0.68, 0, Math.PI * 2);
        ctx.fillStyle = '#FAF7F0';
        ctx.fill();

        // Inner ring
        ctx.beginPath();
        ctx.arc(t.x, t.y, t.radius * 0.4, 0, Math.PI * 2);
        ctx.fillStyle = isHitThis
          ? isCorrectTarget
            ? '#10B981'
            : '#EF4444'
          : '#0D9488';
        ctx.fill();

        // Bullseye gold dot
        ctx.beginPath();
        ctx.arc(t.x, t.y, t.radius * 0.17, 0, Math.PI * 2);
        ctx.fillStyle = '#C68B2C';
        ctx.fill();

        // Answer plaque directly below target
        const px = t.x - t.plaqueW / 2;
        const py = t.y + t.radius + 8;

        ctx.save();
        ctx.shadowColor = 'rgba(19, 42, 36, 0.08)';
        ctx.shadowBlur = 8;
        ctx.shadowOffsetY = 3;
        drawRoundedRect(ctx, px, py, t.plaqueW, t.plaqueH, 10);
        ctx.fillStyle = isHitThis
          ? isCorrectTarget
            ? '#ECFDF5'
            : '#FEF2F2'
          : '#FFFFFF';
        ctx.fill();
        ctx.restore();

        drawRoundedRect(ctx, px, py, t.plaqueW, t.plaqueH, 10);
        ctx.strokeStyle = isHitThis
          ? isCorrectTarget
            ? '#059669'
            : '#DC2626'
          : '#D9CEB8';
        ctx.lineWidth = isHitThis ? 2 : 1.5;
        ctx.stroke();

        // Arabic option text
        ctx.fillStyle = isHitThis
          ? isCorrectTarget
            ? '#065F46'
            : '#991B1B'
          : '#132A24';
        ctx.direction = 'rtl';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = width < 460 ? '700 12.5px Cairo, sans-serif' : '700 14px Cairo, sans-serif';
        drawArabicTextWrapped(
          ctx,
          question.options[t.index],
          t.x,
          py + t.plaqueH / 2,
          t.plaqueW - 14,
          17
        );
      });

      // Aiming trajectory preview
      if (isAiming && Math.hypot(launchDx, launchDy) > 18) {
        const pullPower = Math.hypot(launchDx, launchDy);
        const speed = 560 + (pullPower / maxPull) * 430;
        const angle = Math.atan2(launchDy, launchDx);
        let simX = bow.x;
        let simY = bow.y - 8;
        let simVx = Math.cos(angle) * speed;
        let simVy = Math.sin(angle) * speed;

        ctx.fillStyle = '#0F6B50';
        for (let step = 0; step < 16; step++) {
          const stepDt = 0.032;
          simVy += gravity * stepDt;
          simX += simVx * stepDt;
          simY += simVy * stepDt;

          if (simY < 20) break;
          ctx.globalAlpha = Math.max(0.15, 0.72 - step * 0.04);
          ctx.beginPath();
          ctx.arc(simX, simY, 3, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
      }

      // Draw bow at bottom center
      const aimAngle =
        isAiming && Math.hypot(launchDx, launchDy) > 10
          ? Math.atan2(launchDy, launchDx)
          : -Math.PI / 2;
      const pullRatio = isAiming
        ? Math.min(1, Math.hypot(launchDx, launchDy) / maxPull)
        : 0;

      ctx.save();
      ctx.translate(bow.x, bow.y);
      ctx.rotate(aimAngle + Math.PI / 2);

      // Bow limbs (curved mahogany wood)
      ctx.strokeStyle = '#6B4226';
      ctx.lineWidth = 6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-48, 8);
      ctx.quadraticCurveTo(0, -34, 48, 8);
      ctx.stroke();

      // Bow grip
      ctx.strokeStyle = '#0F6B50';
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.moveTo(-8, -11);
      ctx.lineTo(8, -11);
      ctx.stroke();

      // Bowstring
      const stringPullY = 8 + pullRatio * 34;
      ctx.strokeStyle = '#4B5563';
      ctx.lineWidth = 1.75;
      ctx.beginPath();
      ctx.moveTo(-48, 8);
      ctx.lineTo(0, stringPullY);
      ctx.lineTo(48, 8);
      ctx.stroke();

      // Nocked arrow waiting on bow
      if (!arrow.active && !arrow.stuck && !resolved) {
        const arrowTailY = stringPullY;
        const arrowTipY = arrowTailY - 48;

        ctx.strokeStyle = '#78350F';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(0, arrowTailY);
        ctx.lineTo(0, arrowTipY);
        ctx.stroke();

        // Arrowhead
        ctx.fillStyle = '#0F6B50';
        ctx.beginPath();
        ctx.moveTo(0, arrowTipY - 10);
        ctx.lineTo(-5.5, arrowTipY + 2);
        ctx.lineTo(5.5, arrowTipY + 2);
        ctx.closePath();
        ctx.fill();

        // Fletching feathers
        ctx.fillStyle = '#C68B2C';
        ctx.beginPath();
        ctx.moveTo(0, arrowTailY);
        ctx.lineTo(-6, arrowTailY + 7);
        ctx.lineTo(0, arrowTailY - 7);
        ctx.lineTo(6, arrowTailY + 7);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();

      // Subtle guide prompt near bow before first shot
      if (!hasPulledOnce && !arrow.active && !arrow.stuck) {
        const pulse = 0.65 + Math.sin(elapsed * 3.5) * 0.25;
        ctx.save();
        ctx.globalAlpha = pulse;
        ctx.fillStyle = '#3D524B';
        ctx.font = '600 12.5px Cairo, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('اسحب للأسفل وصوّب ↑', bow.x, bow.y + 42);
        ctx.restore();
      }

      // Draw flying arrow trail
      if (arrow.active && arrow.trail.length > 1) {
        for (let i = 0; i < arrow.trail.length - 1; i++) {
          ctx.strokeStyle = `rgba(15, 107, 80, ${(i / arrow.trail.length) * 0.35})`;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(arrow.trail[i].x, arrow.trail[i].y);
          ctx.lineTo(arrow.trail[i + 1].x, arrow.trail[i + 1].y);
          ctx.stroke();
        }
      }

      // Draw flying or stuck arrow
      if (arrow.active || arrow.stuck) {
        let drawX = arrow.x;
        let drawY = arrow.y;
        if (arrow.stuck && arrow.stuckTargetIdx >= 0) {
          const hitTarget = targets[arrow.stuckTargetIdx];
          drawX = hitTarget.x + arrow.stuckOffsetX;
          drawY = hitTarget.y + arrow.stuckOffsetY;
        }

        ctx.save();
        ctx.translate(drawX, drawY);
        ctx.rotate(arrow.angle);

        ctx.strokeStyle = '#78350F';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(-24, 0);
        ctx.lineTo(18, 0);
        ctx.stroke();

        ctx.fillStyle = '#0F6B50';
        ctx.beginPath();
        ctx.moveTo(26, 0);
        ctx.lineTo(14, -5.5);
        ctx.lineTo(14, 5.5);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = '#C68B2C';
        ctx.beginPath();
        ctx.moveTo(-24, 0);
        ctx.lineTo(-30, -6);
        ctx.lineTo(-17, 0);
        ctx.lineTo(-30, 6);
        ctx.closePath();
        ctx.fill();

        ctx.restore();
      }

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
    };
  }, [question]);

  return (
    <div
      ref={containerRef}
      className="relative w-full h-full select-none overflow-hidden rounded-2xl border border-[#DFD6C3] bg-[#FAF7F0]"
    >
      <canvas
        ref={canvasRef}
        className="block w-full h-full touch-none cursor-crosshair"
        aria-label="لعبة القوس والسهم"
      />
    </div>
  );
};
