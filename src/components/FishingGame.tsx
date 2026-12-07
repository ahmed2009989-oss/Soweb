import React, { useEffect, useRef } from 'react';
import type { MiniGameProps } from '../types';
import { drawArabicTextWrapped, drawRoundedRect } from '../utils/canvasHelpers';
import { soundEffects } from '../utils/soundEffects';

interface SeaPearl {
  index: number;
  x: number;
  y: number;
  vx: number;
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

export const FishingGame: React.FC<MiniGameProps> = ({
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

    const boat = {
      x: width / 2,
      targetX: width / 2,
      y: 66,
    };

    const hook = {
      state: 'idle' as 'idle' | 'dropping' | 'reeling',
      y: 90,
      caughtIdx: -1,
    };

    const getPearlDims = () => ({
      w: width < 460 ? Math.min(126, width * 0.36) : 158,
      h: 48,
    });

    const dims = getPearlDims();
    const depthFractions = [0.4, 0.61, 0.82];
    const startSpeeds = [68, -76, 62];
    const shuffledDepths = [0, 1, 2].sort(() => Math.random() - 0.5);

    const pearls: SeaPearl[] = [0, 1, 2].map((index) => {
      const band = shuffledDepths[index];
      const startX =
        band === 0 ? width * 0.25 : band === 1 ? width * 0.72 : width * 0.45;
      return {
        index,
        x: startX,
        y: height * depthFractions[band],
        vx: startSpeeds[band],
        w: dims.w,
        h: dims.h,
        caught: false,
      };
    });

    const resize = () => {
      const prevW = width;
      width = Math.max(300, container.clientWidth);
      height = Math.max(340, container.clientHeight);
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const newDims = getPearlDims();
      pearls.forEach((p, i) => {
        const band = shuffledDepths[i];
        p.y = height * depthFractions[band];
        p.w = newDims.w;
        p.h = newDims.h;
      });

      if (prevW > 0) {
        boat.x = (boat.x / prevW) * width;
        boat.targetX = (boat.targetX / prevW) * width;
      }
    };
    resize();

    const ro = new ResizeObserver(resize);
    ro.observe(container);

    let resolved = false;
    let resolveTimer: number | null = null;
    const particles: Particle[] = [];
    const keys = { left: false, right: false };

    const spawnBurst = (x: number, y: number, color: string) => {
      for (let i = 0; i < 18; i++) {
        const ang = (Math.PI * 2 * i) / 18 + Math.random() * 0.2;
        const spd = 70 + Math.random() * 130;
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

    const clampBoat = (x: number) => Math.max(44, Math.min(width - 44, x));

    const dropHook = () => {
      if (disabledRef.current || resolved || hook.state !== 'idle') return;
      hook.state = 'dropping';
      hook.y = boat.y + 20;
      soundEffects.playSplash();
    };

    const handlePointerMove = (e: PointerEvent) => {
      if (disabledRef.current || resolved || hook.state !== 'idle') return;
      const rect = canvas.getBoundingClientRect();
      boat.targetX = clampBoat(e.clientX - rect.left);
    };

    const handlePointerDown = (e: PointerEvent) => {
      if (disabledRef.current || resolved) return;
      const rect = canvas.getBoundingClientRect();
      if (hook.state === 'idle') {
        boat.targetX = clampBoat(e.clientX - rect.left);
        boat.x = boat.targetX;
        dropHook();
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') keys.left = true;
      if (e.key === 'ArrowRight') keys.right = true;
      if (e.key === ' ' || e.key === 'ArrowDown') dropHook();
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') keys.left = false;
      if (e.key === 'ArrowRight') keys.right = false;
    };

    canvas.addEventListener('pointermove', handlePointerMove);
    canvas.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);

    let rafId = 0;
    let lastTime = performance.now();
    let elapsed = 0;

    const frame = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.04);
      lastTime = now;
      elapsed += dt;

      if (!resolved && hook.state === 'idle') {
        const keySpeed = 320;
        if (keys.left) boat.targetX = clampBoat(boat.targetX - keySpeed * dt);
        if (keys.right) boat.targetX = clampBoat(boat.targetX + keySpeed * dt);
        boat.x += (boat.targetX - boat.x) * Math.min(1, dt * 15);
      }

      // Swim pearls smoothly across water
      pearls.forEach((p) => {
        if (p.caught) {
          p.x = boat.x;
          p.y = hook.y + 18;
          return;
        }
        p.x += p.vx * dt;
        const margin = p.w / 2 + 12;
        if (p.x < margin) {
          p.x = margin;
          p.vx = Math.abs(p.vx);
        } else if (p.x > width - margin) {
          p.x = width - margin;
          p.vx = -Math.abs(p.vx);
        }
      });

      // Hook movement
      if (hook.state === 'dropping') {
        hook.y += 440 * dt;

        for (const p of pearls) {
          if (
            Math.abs(boat.x - p.x) <= p.w / 2 + 6 &&
            Math.abs(hook.y - p.y) <= p.h / 2 + 10
          ) {
            p.caught = true;
            hook.caughtIdx = p.index;
            hook.state = 'reeling';
            resolved = true;
            soundEffects.playCatch();

            const isRight = p.index === question.correctIndex;
            if (isRight) {
              soundEffects.playCorrect();
              spawnBurst(p.x, p.y, '#059669');
            } else {
              soundEffects.playWrong();
              spawnBurst(p.x, p.y, '#DC2626');
            }

            resolveTimer = window.setTimeout(() => {
              onAnswerRef.current(p.index);
            }, 480);
            break;
          }
        }

        if (hook.state === 'dropping' && hook.y >= height - 22) {
          hook.state = 'reeling';
        }
      } else if (hook.state === 'reeling') {
        hook.y -= 480 * dt;
        if (hook.y <= boat.y + 22) {
          hook.y = boat.y + 22;
          if (!resolved) hook.state = 'idle';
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

      // Sky top strip
      ctx.fillStyle = '#E8F4F0';
      ctx.fillRect(0, 0, width, 74);

      // Water gradient
      const seaGrad = ctx.createLinearGradient(0, 74, 0, height);
      seaGrad.addColorStop(0, '#D1ECE6');
      seaGrad.addColorStop(0.5, '#A7DDD2');
      seaGrad.addColorStop(1, '#79C4B7');
      ctx.fillStyle = seaGrad;
      ctx.fillRect(0, 74, width, height - 74);

      // Sandy seabed
      ctx.fillStyle = '#DFD1B4';
      ctx.fillRect(0, height - 18, width, 18);

      // Animated water wave surface
      ctx.strokeStyle = '#0D9488';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      for (let wx = 0; wx <= width; wx += 12) {
        const wy = 74 + Math.sin(wx * 0.04 + elapsed * 3) * 3;
        if (wx === 0) ctx.moveTo(wx, wy);
        else ctx.lineTo(wx, wy);
      }
      ctx.stroke();

      // Fishing line & hook
      const hookDrawY = hook.state === 'idle' ? boat.y + 22 : hook.y;
      ctx.strokeStyle = '#3D524B';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(boat.x, boat.y + 12);
      ctx.lineTo(boat.x, hookDrawY);
      ctx.stroke();

      // Hook J shape
      ctx.strokeStyle = '#132A24';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(boat.x - 4, hookDrawY + 4, 5, 0, Math.PI, false);
      ctx.stroke();

      // Wooden Boat
      const bobY = boat.y + Math.sin(elapsed * 2.5) * 2.5;
      ctx.save();
      ctx.translate(boat.x, bobY);
      ctx.beginPath();
      ctx.moveTo(-36, 0);
      ctx.lineTo(36, 0);
      ctx.lineTo(24, 14);
      ctx.lineTo(-24, 14);
      ctx.closePath();
      ctx.fillStyle = '#854D27';
      ctx.fill();
      ctx.strokeStyle = '#5C3418';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Sail mast
      ctx.strokeStyle = '#5C3418';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, -34);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(2, -32);
      ctx.lineTo(24, -10);
      ctx.lineTo(2, -6);
      ctx.closePath();
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.strokeStyle = '#0F6B50';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.restore();

      // Draw Swimming Pearl Plaques
      const compact = width < 460;
      pearls.forEach((p) => {
        const isCaught = p.caught;
        const isRight = p.index === question.correctIndex;
        const px = p.x - p.w / 2;
        const py = p.y - p.h / 2;

        ctx.save();
        ctx.shadowColor = 'rgba(19, 42, 36, 0.14)';
        ctx.shadowBlur = 8;
        ctx.shadowOffsetY = 3;
        drawRoundedRect(ctx, px, py, p.w, p.h, p.h / 2);
        ctx.fillStyle = isCaught
          ? isRight
            ? '#ECFDF5'
            : '#FEF2F2'
          : '#FFFFFF';
        ctx.fill();
        ctx.restore();

        drawRoundedRect(ctx, px, py, p.w, p.h, p.h / 2);
        ctx.strokeStyle = isCaught
          ? isRight
            ? '#059669'
            : '#DC2626'
          : '#0F6B50';
        ctx.lineWidth = 2;
        ctx.stroke();

        // Small pearl dot on side
        ctx.beginPath();
        ctx.arc(px + 12, p.y, 4.5, 0, Math.PI * 2);
        ctx.fillStyle = '#C68B2C';
        ctx.fill();

        ctx.fillStyle = isCaught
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
          question.options[p.index],
          p.x + 4,
          p.y,
          p.w - 26,
          16
        );
      });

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
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, [question]);

  return (
    <div
      ref={containerRef}
      className="relative w-full h-full select-none overflow-hidden rounded-2xl border border-[#DFD6C3] bg-[#D1ECE6]"
    >
      <canvas
        ref={canvasRef}
        className="block w-full h-full touch-none cursor-pointer"
        aria-label="لعبة صائد اللآلئ"
      />
    </div>
  );
};
