import React, { useEffect, useRef } from 'react';
import type { MiniGameProps } from '../types';
import { drawArabicTextWrapped, drawRoundedRect } from '../utils/canvasHelpers';
import { soundEffects } from '../utils/soundEffects';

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

export const RocketGame: React.FC<MiniGameProps> = ({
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

    const stars = Array.from({ length: 34 }, () => ({
      x: Math.random(),
      y: Math.random(),
      r: 0.8 + Math.random() * 1.6,
      speed: 25 + Math.random() * 45,
    }));

    let targetLane = 1;
    let rocketX = width / 2;
    let rocketTilt = 0;
    let portalY = 52;
    let boosting = false;
    let resolved = false;
    let hitLane = -1;
    let resolveTimer: number | null = null;
    const particles: Particle[] = [];

    const spawnBurst = (x: number, y: number, color: string) => {
      for (let i = 0; i < 20; i++) {
        const ang = (Math.PI * 2 * i) / 20 + Math.random() * 0.2;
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

    const getLaneX = (lane: number) => {
      const colW = width / 3;
      return colW * (lane + 0.5);
    };

    const selectLane = (lane: number, allowBoost = false) => {
      if (disabledRef.current || resolved) return;
      const clamped = Math.max(0, Math.min(2, lane));
      if (clamped !== targetLane) {
        targetLane = clamped;
        soundEffects.playCarSteer();
      } else if (allowBoost && !boosting) {
        boosting = true;
        soundEffects.playBoost();
      }
    };

    const handlePointerDown = (e: PointerEvent) => {
      if (disabledRef.current || resolved) return;
      const rect = canvas.getBoundingClientRect();
      const px = e.clientX - rect.left;
      const py = e.clientY - rect.top;
      const clickedLane = Math.max(
        0,
        Math.min(2, Math.floor((px / width) * 3))
      );

      if (py < height * 0.45) {
        if (clickedLane !== targetLane) {
          targetLane = clickedLane;
          soundEffects.playCarSteer();
        }
        if (!boosting) {
          boosting = true;
          soundEffects.playBoost();
        }
      } else {
        selectLane(clickedLane, true);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (disabledRef.current || resolved) return;
      if (e.key === 'ArrowLeft') selectLane(targetLane - 1);
      else if (e.key === 'ArrowRight') selectLane(targetLane + 1);
      else if (e.key === 'ArrowUp' || e.key === ' ') {
        if (!boosting) {
          boosting = true;
          soundEffects.playBoost();
        }
      }
    };

    canvas.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);

    let rafId = 0;
    let lastTime = performance.now();

    const frame = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.04);
      lastTime = now;

      const desiredX = getLaneX(targetLane);
      const rocketY = height - 66;
      const prevX = rocketX;
      rocketX += (desiredX - rocketX) * Math.min(1, dt * 14);
      rocketTilt = Math.max(-0.24, Math.min(0.24, (rocketX - prevX) * 0.03));

      const starFactor = boosting ? 3.2 : 1;
      stars.forEach((s) => {
        s.y += (s.speed * starFactor * dt) / height;
        if (s.y > 1) {
          s.y = 0;
          s.x = Math.random();
        }
      });

      const portalH = 62;
      const portalSpeed = boosting ? 430 : 34;

      if (!resolved) {
        portalY += portalSpeed * dt;
        if (portalY + portalH / 2 >= rocketY - 24) {
          resolved = true;
          hitLane = Math.max(0, Math.min(2, Math.floor((rocketX / width) * 3)));
          const isRight = hitLane === question.correctIndex;
          if (isRight) {
            soundEffects.playCorrect();
            spawnBurst(rocketX, rocketY - 20, '#059669');
          } else {
            soundEffects.playWrong();
            spawnBurst(rocketX, rocketY - 20, '#DC2626');
          }

          resolveTimer = window.setTimeout(() => {
            onAnswerRef.current(hitLane);
          }, 450);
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
      }

      // --- DRAW ---
      ctx.clearRect(0, 0, width, height);

      // Deep twilight emerald space sky
      const skyGrad = ctx.createLinearGradient(0, 0, 0, height);
      skyGrad.addColorStop(0, '#0F2621');
      skyGrad.addColorStop(1, '#193C34');
      ctx.fillStyle = skyGrad;
      ctx.fillRect(0, 0, width, height);

      // Stars
      ctx.fillStyle = 'rgba(250, 247, 240, 0.72)';
      stars.forEach((s) => {
        ctx.beginPath();
        ctx.arc(s.x * width, s.y * height, s.r, 0, Math.PI * 2);
        ctx.fill();
      });

      // Lane faint guide beams
      const laneW = width / 3;
      ctx.fillStyle = 'rgba(13, 148, 136, 0.14)';
      ctx.fillRect(targetLane * laneW + 6, 0, laneW - 12, height);

      // Star Portals
      const compact = width < 460;
      for (let i = 0; i < 3; i++) {
        const px = i * laneW + 8;
        const pw = laneW - 16;
        const py = portalY - portalH / 2;

        const isChosen = resolved && hitLane === i;
        const isRight = i === question.correctIndex;
        const isTargeted = !resolved && targetLane === i;

        ctx.save();
        ctx.shadowColor = isTargeted
          ? 'rgba(20, 184, 166, 0.45)'
          : 'rgba(0, 0, 0, 0.35)';
        ctx.shadowBlur = isTargeted ? 14 : 8;
        drawRoundedRect(ctx, px, py, pw, portalH, 14);
        ctx.fillStyle = isChosen
          ? isRight
            ? '#ECFDF5'
            : '#FEF2F2'
          : '#FAF7F0';
        ctx.fill();
        ctx.restore();

        drawRoundedRect(ctx, px, py, pw, portalH, 14);
        ctx.strokeStyle = isChosen
          ? isRight
            ? '#059669'
            : '#DC2626'
          : isTargeted
          ? '#2DD4BF'
          : '#C68B2C';
        ctx.lineWidth = isTargeted || isChosen ? 2.5 : 1.5;
        ctx.stroke();

        ctx.fillStyle = isChosen
          ? isRight
            ? '#065F46'
            : '#991B1B'
          : '#132A24';
        ctx.direction = 'rtl';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = compact
          ? '700 12px Cairo, sans-serif'
          : '700 13.5px Cairo, sans-serif';
        drawArabicTextWrapped(
          ctx,
          question.options[i],
          px + pw / 2,
          py + portalH / 2,
          pw - 14,
          16
        );
      }

      // Draw Rocket
      ctx.save();
      ctx.translate(rocketX, rocketY);
      ctx.rotate(rocketTilt);

      // Thruster flame
      ctx.fillStyle = boosting ? '#FBBF24' : '#F59E0B';
      ctx.beginPath();
      ctx.moveTo(-7, 22);
      ctx.lineTo(0, (boosting ? 46 : 34) + Math.random() * 8);
      ctx.lineTo(7, 22);
      ctx.closePath();
      ctx.fill();

      // Side fins
      ctx.fillStyle = '#C68B2C';
      ctx.beginPath();
      ctx.moveTo(-12, 8);
      ctx.lineTo(-22, 22);
      ctx.lineTo(-10, 22);
      ctx.closePath();
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(12, 8);
      ctx.lineTo(22, 22);
      ctx.lineTo(10, 22);
      ctx.closePath();
      ctx.fill();

      // Rocket hull
      ctx.beginPath();
      ctx.moveTo(0, -30);
      ctx.quadraticCurveTo(15, -6, 13, 22);
      ctx.lineTo(-13, 22);
      ctx.quadraticCurveTo(-15, -6, 0, -30);
      ctx.closePath();
      ctx.fillStyle = '#FAF7F0';
      ctx.fill();
      ctx.strokeStyle = '#0D9488';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Nose cone
      ctx.beginPath();
      ctx.moveTo(0, -30);
      ctx.quadraticCurveTo(7, -18, 9, -12);
      ctx.lineTo(-9, -12);
      ctx.quadraticCurveTo(-7, -18, 0, -30);
      ctx.closePath();
      ctx.fillStyle = '#0F6B50';
      ctx.fill();

      // Porthole window
      ctx.beginPath();
      ctx.arc(0, 2, 6, 0, Math.PI * 2);
      ctx.fillStyle = '#0D9488';
      ctx.fill();
      ctx.strokeStyle = '#C68B2C';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.restore();

      if (!boosting && !resolved) {
        ctx.fillStyle = 'rgba(250, 247, 240, 0.9)';
        drawRoundedRect(ctx, width / 2 - 74, height - 24, 148, 20, 6);
        ctx.fill();
        ctx.fillStyle = '#0F6B50';
        ctx.font = '700 11px Cairo, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('انقر المسار للانطلاق السريع', width / 2, height - 14);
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
      canvas.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [question]);

  return (
    <div
      ref={containerRef}
      className="relative w-full h-full select-none overflow-hidden rounded-2xl border border-[#DFD6C3] bg-[#0F2621]"
    >
      <canvas
        ref={canvasRef}
        className="block w-full h-full touch-none cursor-pointer"
        aria-label="لعبة الرحلة الفضائية"
      />
    </div>
  );
};
