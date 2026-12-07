import React, { useEffect, useRef } from 'react';
import type { MiniGameProps } from '../types';
import { drawArabicTextWrapped, drawRoundedRect } from '../utils/canvasHelpers';
import { soundEffects } from '../utils/soundEffects';

interface BalloonEntity {
  index: number;
  x: number;
  baseX: number;
  y: number;
  baseY: number;
  rx: number;
  ry: number;
  phase: number;
  color: string;
  popped: boolean;
}

interface Dart {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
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

export const BalloonGame: React.FC<MiniGameProps> = ({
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

    const colors = ['#0F6B50', '#0D9488', '#C68B2C'];
    const xs = [0.2, 0.5, 0.8];
    const baseYs = [90, 64, 90];

    const balloons: BalloonEntity[] = [0, 1, 2].map((index) => ({
      index,
      x: width * xs[index],
      baseX: width * xs[index],
      y: baseYs[index],
      baseY: baseYs[index],
      rx: width < 460 ? 30 : 38,
      ry: width < 460 ? 36 : 44,
      phase: index * 1.8,
      color: colors[index],
      popped: false,
    }));

    const resize = () => {
      width = Math.max(300, container.clientWidth);
      height = Math.max(340, container.clientHeight);
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      balloons.forEach((b, idx) => {
        b.baseX = width * xs[idx];
        b.baseY = baseYs[idx];
        b.rx = width < 460 ? 30 : 38;
        b.ry = width < 460 ? 36 : 44;
      });
    };
    resize();

    const ro = new ResizeObserver(resize);
    ro.observe(container);

    const dart: Dart = {
      active: false,
      x: width / 2,
      y: height - 50,
      vx: 0,
      vy: 0,
      angle: -Math.PI / 2,
    };

    let aimAngle = -Math.PI / 2;
    let resolved = false;
    let poppedIdx = -1;
    let resolveTimer: number | null = null;
    const particles: Particle[] = [];

    const spawnBurst = (x: number, y: number, color: string) => {
      for (let i = 0; i < 22; i++) {
        const ang = (Math.PI * 2 * i) / 22 + Math.random() * 0.25;
        const spd = 90 + Math.random() * 150;
        particles.push({
          x,
          y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          life: 0,
          maxLife: 0.55 + Math.random() * 0.25,
          color,
          size: 3 + Math.random() * 3,
        });
      }
    };

    const getLauncherPos = () => ({ x: width / 2, y: height - 48 });

    const fireToward = (tx: number, ty: number) => {
      if (disabledRef.current || resolved || dart.active) return;
      const launcher = getLauncherPos();
      let dx = tx - launcher.x;
      let dy = ty - launcher.y;
      if (dy > -24) dy = -24;
      const ang = Math.atan2(dy, dx);
      aimAngle = ang;

      const speed = 780;
      dart.active = true;
      dart.x = launcher.x;
      dart.y = launcher.y - 10;
      dart.vx = Math.cos(ang) * speed;
      dart.vy = Math.sin(ang) * speed;
      dart.angle = ang;
      soundEffects.playBowRelease();
    };

    const handlePointerMove = (e: PointerEvent) => {
      if (disabledRef.current || resolved) return;
      const rect = canvas.getBoundingClientRect();
      const launcher = getLauncherPos();
      const dx = e.clientX - rect.left - launcher.x;
      const dy = Math.min(-24, e.clientY - rect.top - launcher.y);
      aimAngle = Math.atan2(dy, dx);
    };

    const handlePointerDown = (e: PointerEvent) => {
      if (disabledRef.current || resolved) return;
      const rect = canvas.getBoundingClientRect();
      fireToward(e.clientX - rect.left, e.clientY - rect.top);
    };

    canvas.addEventListener('pointermove', handlePointerMove);
    canvas.addEventListener('pointerdown', handlePointerDown);

    let rafId = 0;
    let lastTime = performance.now();
    let elapsed = 0;

    const frame = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.04);
      lastTime = now;
      elapsed += dt;

      const compact = width < 460;
      const plaqueW = compact
        ? Math.min(106, width * 0.3)
        : Math.min(148, width * 0.27);
      const plaqueH = 44;

      balloons.forEach((b) => {
        if (!b.popped) {
          b.x = b.baseX + Math.sin(elapsed * 1.4 + b.phase) * 10;
          b.y = b.baseY + Math.cos(elapsed * 1.9 + b.phase) * 8;
        }
      });

      if (dart.active && !resolved) {
        dart.x += dart.vx * dt;
        dart.y += dart.vy * dt;

        for (const b of balloons) {
          const hitBalloon =
            Math.pow((dart.x - b.x) / (b.rx + 8), 2) +
              Math.pow((dart.y - b.y) / (b.ry + 8), 2) <=
            1;
          const px = b.x - plaqueW / 2;
          const py = b.y + b.ry + 18;
          const hitBanner =
            dart.x >= px &&
            dart.x <= px + plaqueW &&
            dart.y >= py &&
            dart.y <= py + plaqueH;

          if (hitBalloon || hitBanner) {
            dart.active = false;
            b.popped = true;
            poppedIdx = b.index;
            resolved = true;

            soundEffects.playPop();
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
            }, 460);
            break;
          }
        }

        if (
          dart.active &&
          (dart.x < -30 || dart.x > width + 30 || dart.y < -30)
        ) {
          dart.active = false;
        }
      }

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

      // Sky gradient
      const skyGrad = ctx.createLinearGradient(0, 0, 0, height);
      skyGrad.addColorStop(0, '#DCEFEA');
      skyGrad.addColorStop(0.75, '#FAF7F0');
      skyGrad.addColorStop(1, '#EFE7D4');
      ctx.fillStyle = skyGrad;
      ctx.fillRect(0, 0, width, height);

      // Soft decorative clouds
      ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
      [
        { cx: width * 0.16, cy: height * 0.45, r: 22 },
        { cx: width * 0.82, cy: height * 0.4, r: 26 },
      ].forEach((c) => {
        ctx.beginPath();
        ctx.arc(c.cx, c.cy, c.r, 0, Math.PI * 2);
        ctx.arc(c.cx + c.r * 0.9, c.cy + 4, c.r * 0.75, 0, Math.PI * 2);
        ctx.arc(c.cx - c.r * 0.85, c.cy + 6, c.r * 0.7, 0, Math.PI * 2);
        ctx.fill();
      });

      // Draw balloons & answer banners
      balloons.forEach((b) => {
        if (!b.popped) {
          // String to banner
          ctx.strokeStyle = '#78716C';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(b.x, b.y + b.ry);
          ctx.lineTo(b.x, b.y + b.ry + 18);
          ctx.stroke();

          // Balloon body
          ctx.save();
          ctx.shadowColor = 'rgba(19, 42, 36, 0.12)';
          ctx.shadowBlur = 10;
          ctx.shadowOffsetY = 4;
          ctx.beginPath();
          ctx.ellipse(b.x, b.y, b.rx, b.ry, 0, 0, Math.PI * 2);
          ctx.fillStyle = b.color;
          ctx.fill();
          ctx.restore();

          // Balloon highlight
          ctx.beginPath();
          ctx.ellipse(
            b.x - b.rx * 0.3,
            b.y - b.ry * 0.25,
            b.rx * 0.22,
            b.ry * 0.34,
            -0.3,
            0,
            Math.PI * 2
          );
          ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
          ctx.fill();

          // Balloon knot
          ctx.fillStyle = b.color;
          ctx.beginPath();
          ctx.moveTo(b.x - 5, b.y + b.ry);
          ctx.lineTo(b.x + 5, b.y + b.ry);
          ctx.lineTo(b.x, b.y + b.ry - 6);
          ctx.closePath();
          ctx.fill();
        }

        // Answer banner
        const px = b.x - plaqueW / 2;
        const py = b.y + b.ry + 18;
        const isThis = resolved && poppedIdx === b.index;
        const isRight = b.index === question.correctIndex;

        ctx.save();
        ctx.shadowColor = 'rgba(19, 42, 36, 0.08)';
        ctx.shadowBlur = 8;
        ctx.shadowOffsetY = 3;
        drawRoundedRect(ctx, px, py, plaqueW, plaqueH, 10);
        ctx.fillStyle = isThis
          ? isRight
            ? '#ECFDF5'
            : '#FEF2F2'
          : '#FFFFFF';
        ctx.fill();
        ctx.restore();

        drawRoundedRect(ctx, px, py, plaqueW, plaqueH, 10);
        ctx.strokeStyle = isThis
          ? isRight
            ? '#059669'
            : '#DC2626'
          : '#D9CEB8';
        ctx.lineWidth = isThis ? 2 : 1.5;
        ctx.stroke();

        ctx.fillStyle = isThis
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
          question.options[b.index],
          b.x,
          py + plaqueH / 2,
          plaqueW - 14,
          17
        );
      });

      // Aiming guide line
      const launcher = getLauncherPos();
      if (!resolved && !dart.active) {
        ctx.save();
        ctx.setLineDash([5, 6]);
        ctx.strokeStyle = 'rgba(15, 107, 80, 0.35)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(launcher.x, launcher.y);
        ctx.lineTo(
          launcher.x + Math.cos(aimAngle) * 120,
          launcher.y + Math.sin(aimAngle) * 120
        );
        ctx.stroke();
        ctx.restore();
      }

      // Launcher Turret
      ctx.save();
      ctx.translate(launcher.x, launcher.y);
      ctx.rotate(aimAngle + Math.PI / 2);
      drawRoundedRect(ctx, -7, -26, 14, 30, 6);
      ctx.fillStyle = '#0F6B50';
      ctx.fill();
      ctx.restore();

      ctx.beginPath();
      ctx.arc(launcher.x, launcher.y + 4, 18, Math.PI, 0);
      ctx.fillStyle = '#78350F';
      ctx.fill();

      // Flying Dart
      if (dart.active) {
        ctx.save();
        ctx.translate(dart.x, dart.y);
        ctx.rotate(dart.angle);
        ctx.strokeStyle = '#78350F';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(-14, 0);
        ctx.lineTo(12, 0);
        ctx.stroke();

        ctx.fillStyle = '#0F6B50';
        ctx.beginPath();
        ctx.moveTo(18, 0);
        ctx.lineTo(8, -5);
        ctx.lineTo(8, 5);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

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
      canvas.removeEventListener('pointermove', handlePointerMove);
      canvas.removeEventListener('pointerdown', handlePointerDown);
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
        aria-label="لعبة بالونات السماء"
      />
    </div>
  );
};
