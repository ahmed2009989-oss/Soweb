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

export const CarRaceGame: React.FC<MiniGameProps> = ({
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

    const getRoadBounds = () => {
      const roadW = Math.min(width - 36, 480);
      const roadLeft = (width - roadW) / 2;
      const laneW = roadW / 3;
      return { roadLeft, roadW, laneW };
    };

    let targetLane = 1; // 0, 1, 2
    let carX = width / 2;
    let carTilt = 0;
    let gateY = 48; // Starts clearly visible near top and descends toward car
    let boosting = false;
    let roadOffset = 0;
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
      const { roadLeft, laneW } = getRoadBounds();

      const clickedLane = Math.max(
        0,
        Math.min(2, Math.floor((px - roadLeft) / laneW))
      );

      // Tapping upper gate area or tapping the already-selected lane engages turbo boost!
      const tappedGateArea = py < height * 0.45;
      if (tappedGateArea) {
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
      if (e.key === 'ArrowLeft') {
        selectLane(targetLane - 1);
      } else if (e.key === 'ArrowRight') {
        selectLane(targetLane + 1);
      } else if (e.key === 'ArrowUp' || e.key === ' ') {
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

      const { roadLeft, roadW, laneW } = getRoadBounds();
      const desiredCarX = roadLeft + laneW * (targetLane + 0.5);
      const carY = height - 66;
      const gateH = 62;

      const prevCarX = carX;
      carX += (desiredCarX - carX) * Math.min(1, dt * 14);
      carTilt = Math.max(-0.22, Math.min(0.22, (carX - prevCarX) * 0.03));

      const roadSpeed = boosting ? 540 : 210;
      const gateSpeed = boosting ? 430 : 34; // Smooth steady read time, fast on boost

      if (!resolved) {
        roadOffset = (roadOffset + roadSpeed * dt) % 48;
        gateY += gateSpeed * dt;

        // Check crossing gate at car nose
        if (gateY + gateH / 2 >= carY - 24) {
          resolved = true;
          hitLane = Math.max(
            0,
            Math.min(2, Math.floor((carX - roadLeft) / laneW))
          );
          const isRight = hitLane === question.correctIndex;
          if (isRight) {
            soundEffects.playCorrect();
            spawnBurst(carX, carY - 20, '#059669');
          } else {
            soundEffects.playWrong();
            spawnBurst(carX, carY - 20, '#DC2626');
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

      // Emerald desert-oasis side shoulders
      ctx.fillStyle = '#DFEAD9';
      ctx.fillRect(0, 0, width, height);

      // Asphalt road
      ctx.fillStyle = '#263631';
      ctx.fillRect(roadLeft, 0, roadW, height);

      // Road edge stripes
      ctx.fillStyle = '#C68B2C';
      ctx.fillRect(roadLeft, 0, 5, height);
      ctx.fillRect(roadLeft + roadW - 5, 0, 5, height);

      // Dashed lane dividers
      ctx.strokeStyle = 'rgba(250, 247, 240, 0.45)';
      ctx.lineWidth = 3;
      ctx.setLineDash([24, 24]);
      ctx.lineDashOffset = -roadOffset;
      for (let l = 1; l <= 2; l++) {
        const lx = roadLeft + laneW * l;
        ctx.beginPath();
        ctx.moveTo(lx, 0);
        ctx.lineTo(lx, height);
        ctx.stroke();
      }
      ctx.setLineDash([]);

      // Roadside palm/marker posts scrolling
      for (let py = (roadOffset % 96) - 48; py < height + 48; py += 96) {
        if (roadLeft > 16) {
          ctx.fillStyle = '#0F6B50';
          ctx.beginPath();
          ctx.arc(roadLeft - 14, py, 6, 0, Math.PI * 2);
          ctx.arc(roadLeft + roadW + 14, py, 6, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Active target lane highlight strip
      ctx.fillStyle = 'rgba(13, 148, 136, 0.14)';
      ctx.fillRect(roadLeft + targetLane * laneW + 4, 0, laneW - 8, height);

      // Draw 3 Answer Gates across the 3 lanes
      const compact = width < 460;
      for (let i = 0; i < 3; i++) {
        const gx = roadLeft + i * laneW + 6;
        const gw = laneW - 12;
        const gy = gateY - gateH / 2;

        const isChosen = resolved && hitLane === i;
        const isRight = i === question.correctIndex;
        const isTargeted = !resolved && targetLane === i;

        ctx.save();
        ctx.shadowColor = 'rgba(0, 0, 0, 0.25)';
        ctx.shadowBlur = 8;
        ctx.shadowOffsetY = 3;
        drawRoundedRect(ctx, gx, gy, gw, gateH, 12);
        ctx.fillStyle = isChosen
          ? isRight
            ? '#ECFDF5'
            : '#FEF2F2'
          : isTargeted
          ? '#FFFFFF'
          : '#F7F4EC';
        ctx.fill();
        ctx.restore();

        drawRoundedRect(ctx, gx, gy, gw, gateH, 12);
        ctx.strokeStyle = isChosen
          ? isRight
            ? '#059669'
            : '#DC2626'
          : isTargeted
          ? '#0D9488'
          : '#B9B09C';
        ctx.lineWidth = isTargeted || isChosen ? 2.5 : 1.5;
        ctx.stroke();

        // Gate lane chevron arrow
        ctx.fillStyle = isChosen
          ? isRight
            ? '#059669'
            : '#DC2626'
          : isTargeted
          ? '#0D9488'
          : '#9CA3AF';
        ctx.fillRect(gx + 10, gy + gateH - 6, gw - 20, 3);

        // Arabic option text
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
          gx + gw / 2,
          gy + gateH / 2 - 1,
          gw - 12,
          16
        );
      }

      // Draw Player Car
      ctx.save();
      ctx.translate(carX, carY);
      ctx.rotate(carTilt);

      // Headlight beams
      const beamGrad = ctx.createLinearGradient(0, -28, 0, -90);
      beamGrad.addColorStop(0, 'rgba(253, 224, 71, 0.24)');
      beamGrad.addColorStop(1, 'rgba(253, 224, 71, 0)');
      ctx.fillStyle = beamGrad;
      ctx.beginPath();
      ctx.moveTo(-14, -26);
      ctx.lineTo(-28, -88);
      ctx.lineTo(28, -88);
      ctx.lineTo(14, -26);
      ctx.closePath();
      ctx.fill();

      // Turbo flame if boosting
      if (boosting && !resolved) {
        ctx.fillStyle = '#F59E0B';
        ctx.beginPath();
        ctx.moveTo(-8, 28);
        ctx.lineTo(0, 48 + Math.random() * 10);
        ctx.lineTo(8, 28);
        ctx.closePath();
        ctx.fill();
      }

      // Wheels
      ctx.fillStyle = '#111827';
      drawRoundedRect(ctx, -22, -20, 6, 14, 2);
      ctx.fill();
      drawRoundedRect(ctx, 16, -20, 6, 14, 2);
      ctx.fill();
      drawRoundedRect(ctx, -22, 8, 6, 14, 2);
      ctx.fill();
      drawRoundedRect(ctx, 16, 8, 6, 14, 2);
      ctx.fill();

      // Car chassis
      drawRoundedRect(ctx, -18, -28, 36, 56, 10);
      ctx.fillStyle = '#0F6B50';
      ctx.fill();
      ctx.strokeStyle = '#ECFDF5';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Racing stripe
      ctx.fillStyle = '#C68B2C';
      ctx.fillRect(-3, -27, 6, 54);

      // Windshield
      drawRoundedRect(ctx, -13, -12, 26, 16, 4);
      ctx.fillStyle = '#132A24';
      ctx.fill();

      // Rear window
      drawRoundedRect(ctx, -11, 10, 22, 9, 3);
      ctx.fillStyle = '#1E3A32';
      ctx.fill();

      ctx.restore();

      // Subtle boost hint pill at bottom right of road if not yet boosting
      if (!boosting && !resolved) {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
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
      className="relative w-full h-full select-none overflow-hidden rounded-2xl border border-[#DFD6C3] bg-[#263631]"
    >
      <canvas
        ref={canvasRef}
        className="block w-full h-full touch-none cursor-pointer"
        aria-label="لعبة سباق السيارات"
      />
    </div>
  );
};
