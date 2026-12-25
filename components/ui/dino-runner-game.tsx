'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useTheme } from 'next-themes';
import { Volume2, VolumeX, RotateCcw, ArrowUp, ArrowDown } from 'lucide-react';
import { Button } from '@/components/ui/button';

type GamePhase = 'idle' | 'playing' | 'gameover';

interface Obstacle {
  kind: 'cactus-small' | 'cactus-tall' | 'cactus-double' | 'bird';
  x: number;
  y: number;
  w: number;
  h: number;
  animOffset: number;
}

interface Cloud {
  x: number;
  y: number;
  speed: number;
  scale: number;
}

interface Palette {
  ink: string;
  muted: string;
  ground: string;
  accent: string;
  cloud: string;
}

const DEFAULT_WIDTH = 820;
const DEFAULT_HEIGHT = 210;
const GROUND_MARGIN = 32;
const GRAVITY = 1750;
const JUMP_VELOCITY = -560;
const JUMP_CUT_VELOCITY = -220;
const BASE_SPEED = 300;
const MAX_SPEED = 620;
const HIGH_SCORE_KEY = 'fnh-404-dino-hi';

const DINO_RUN_1 = [
  '........######.',
  '.......########',
  '.......##.#####',
  '.......########',
  '.......#####...',
  '.......######..',
  '#.....#####....',
  '#...########...',
  '##.##########..',
  '############.#.',
  '.##########....',
  '..########.....',
  '...###..##.....',
  '...##....##....',
  '...#.....#.....',
  '...##....##....',
];

const DINO_RUN_2 = [
  '........######.',
  '.......########',
  '.......##.#####',
  '.......########',
  '.......#####...',
  '.......######..',
  '#.....#####....',
  '#...########...',
  '##.##########..',
  '############.#.',
  '.##########....',
  '..########.....',
  '...##..###.....',
  '...##...#......',
  '....##..#......',
  '....##..##.....',
];

const DINO_IDLE = [
  '........######.',
  '.......########',
  '.......##.#####',
  '.......########',
  '.......#####...',
  '.......######..',
  '#.....#####....',
  '#...########...',
  '##.##########..',
  '############.#.',
  '.##########....',
  '..########.....',
  '...##..##......',
  '...##..##......',
  '...##..##......',
  '...###.###.....',
];

const DINO_DEAD = [
  '........######.',
  '.......###.#.##',
  '.......##.#.###',
  '.......###.#.##',
  '.......#####...',
  '.......######..',
  '#.....#####....',
  '#...########...',
  '##.##########..',
  '############.#.',
  '.##########....',
  '..########.....',
  '...##..##......',
  '...##..##......',
  '...##..##......',
  '...###.###.....',
];

const DINO_DUCK_1 = [
  '..................######.',
  '.................########',
  '.................##.#####',
  '#....###########.########',
  '##..#####################',
  '.###################.....',
  '..###############........',
  '...###...##..............',
  '...##....###.............',
];

const DINO_DUCK_2 = [
  '..................######.',
  '.................########',
  '.................##.#####',
  '#....###########.########',
  '##..#####################',
  '.###################.....',
  '..###############........',
  '....##...##..............',
  '....###...##.............',
];

const CACTUS_SMALL = [
  '...##...',
  '...##...',
  '#..##..#',
  '#..##..#',
  '#..##..#',
  '#####..#',
  '...#####',
  '...##...',
  '...##...',
  '...##...',
  '...##...',
];

const CACTUS_TALL = [
  '...##...',
  '...##...',
  '...##..#',
  '#..##..#',
  '#..##..#',
  '#..##..#',
  '#####..#',
  '...#####',
  '...##...',
  '...##...',
  '...##...',
  '...##...',
  '...##...',
  '...##...',
];

const CACTUS_DOUBLE = [
  '..##......##..',
  '..##..#...##..',
  '#.##..#.#.##..',
  '#.##..#.#.##.#',
  '####..#.####.#',
  '..##..#...####',
  '..#####...##..',
  '..##......##..',
  '..##......##..',
  '..##......##..',
  '..##......##..',
  '..##......##..',
];

const BIRD_1 = [
  '....##........',
  '...####..#....',
  '..#########...',
  '####.#######..',
  '....#########.',
  '.....######...',
  '......###.....',
];

const BIRD_2 = [
  '......##......',
  '....######....',
  '..#########...',
  '####.#######..',
  '....#########.',
  '...####..#....',
  '..##..........',
];

const CLOUD_SHAPE = [
  '....#####.......',
  '..#########..##.',
  '################',
];

function drawMatrix(
  ctx: CanvasRenderingContext2D,
  matrix: string[],
  x: number,
  y: number,
  pixelSize: number,
  color: string
) {
  ctx.fillStyle = color;
  for (let row = 0; row < matrix.length; row++) {
    const line = matrix[row];
    for (let col = 0; col < line.length; col++) {
      if (line[col] === '#') {
        ctx.fillRect(
          Math.round(x + col * pixelSize),
          Math.round(y + row * pixelSize),
          pixelSize,
          pixelSize
        );
      }
    }
  }
}

export function DinoRunnerGame() {
  const { resolvedTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  const [phase, setPhase] = useState<GamePhase>('idle');
  const [displayScore, setDisplayScore] = useState(0);
  const [highScore, setHighScore] = useState(0);
  const [isNewHighScore, setIsNewHighScore] = useState(false);
  const [muted, setMuted] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const phaseRef = useRef<GamePhase>('idle');
  const mutedRef = useRef(false);
  const highScoreRef = useRef(0);
  const sizeRef = useRef({
    w: DEFAULT_WIDTH,
    h: DEFAULT_HEIGHT,
    groundY: DEFAULT_HEIGHT - GROUND_MARGIN,
    dinoX: 84,
  });
  const paletteRef = useRef<Palette>({
    ink: '#f4f5f7',
    muted: '#949aa6',
    ground: '#292d35',
    accent: '#60a5fa',
    cloud: 'rgba(148, 154, 166, 0.18)',
  });

  const gameRef = useRef({
    dinoY: DEFAULT_HEIGHT - GROUND_MARGIN - DINO_IDLE.length * 3,
    dinoVy: 0,
    onGround: true,
    ducking: false,
    speed: BASE_SPEED,
    score: 0,
    lastMilestone: 0,
    groundOffset: 0,
    runTime: 0,
    spawnDistance: 320,
    gameOverAt: 0,
    obstacles: [] as Obstacle[],
    clouds: [
      { x: 200, y: 40, speed: 18, scale: 3 },
      { x: 520, y: 60, speed: 14, scale: 2 },
      { x: 740, y: 34, speed: 21, scale: 3 },
    ] as Cloud[],
  });

  useEffect(() => {
    setMounted(true);
    try {
      const saved = window.localStorage.getItem(HIGH_SCORE_KEY);
      const parsed = saved ? parseInt(saved, 10) : 0;
      if (!Number.isNaN(parsed) && parsed > 0) {
        highScoreRef.current = parsed;
        setHighScore(parsed);
      }
    } catch {
      // Ignore storage access failures
    }

    return () => {
      if (audioCtxRef.current) {
        void audioCtxRef.current.close().catch(() => {});
        audioCtxRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    mutedRef.current = muted;
  }, [muted]);

  useEffect(() => {
    const isLight = mounted && resolvedTheme === 'light';
    paletteRef.current = isLight
      ? {
          ink: '#09090b',
          muted: '#52525b',
          ground: '#d4d4d8',
          accent: '#2563eb',
          cloud: 'rgba(82, 82, 91, 0.14)',
        }
      : {
          ink: '#f4f5f7',
          muted: '#949aa6',
          ground: '#292d35',
          accent: '#60a5fa',
          cloud: 'rgba(148, 154, 166, 0.18)',
        };
  }, [mounted, resolvedTheme]);

  const playTone = useCallback(
    (freq: number, endFreq: number, duration: number, type: OscillatorType = 'square', volume = 0.04) => {
      if (mutedRef.current || typeof window === 'undefined') return;
      try {
        const AudioCtor =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtor) return;
        if (!audioCtxRef.current) {
          audioCtxRef.current = new AudioCtor();
        }
        const ctx = audioCtxRef.current;
        if (ctx.state === 'suspended') {
          void ctx.resume();
        }
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(endFreq, ctx.currentTime + duration);
        gain.gain.setValueAtTime(volume, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + duration);
      } catch {
        // Ignore audio errors
      }
    },
    []
  );

  const startGame = useCallback(() => {
    const g = gameRef.current;
    const { groundY } = sizeRef.current;
    g.dinoY = groundY - DINO_IDLE.length * 3;
    g.dinoVy = 0;
    g.onGround = true;
    g.ducking = false;
    g.speed = BASE_SPEED;
    g.score = 0;
    g.lastMilestone = 0;
    g.runTime = 0;
    g.spawnDistance = 300;
    g.obstacles = [];

    phaseRef.current = 'playing';
    setPhase('playing');
    setDisplayScore(0);
    setIsNewHighScore(false);
    playTone(320, 520, 0.09, 'triangle', 0.05);
  }, [playTone]);

  const triggerJump = useCallback(() => {
    const g = gameRef.current;
    if (phaseRef.current === 'idle') {
      startGame();
      return;
    }
    if (phaseRef.current === 'gameover') {
      if (performance.now() - g.gameOverAt > 250) {
        startGame();
      }
      return;
    }
    if (g.onGround) {
      g.dinoVy = JUMP_VELOCITY;
      g.onGround = false;
      g.ducking = false;
      playTone(260, 580, 0.08, 'triangle', 0.05);
    }
  }, [playTone, startGame]);

  const releaseJump = useCallback(() => {
    const g = gameRef.current;
    if (phaseRef.current === 'playing' && !g.onGround && g.dinoVy < JUMP_CUT_VELOCITY) {
      g.dinoVy = JUMP_CUT_VELOCITY;
    }
  }, []);

  const setDuck = useCallback((ducking: boolean) => {
    gameRef.current.ducking = ducking;
  }, []);

  // Main keyboard controls
  useEffect(() => {
    const isInteractiveOutside = (target: EventTarget | null) => {
      if (!(target instanceof HTMLElement)) return false;
      const tag = target.tagName;
      if (tag === 'A' || tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
      if (tag === 'BUTTON' && !target.dataset.gameControl) return true;
      return false;
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (isInteractiveOutside(e.target)) return;

      if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
        e.preventDefault();
        if (!e.repeat) {
          triggerJump();
        }
      } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
        e.preventDefault();
        setDuck(true);
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
        releaseJump();
      } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
        setDuck(false);
      }
    };

    window.addEventListener('keydown', onKeyDown, { passive: false });
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [triggerJump, releaseJump, setDuck]);

  // Responsive HiDPI canvas loop (1:1 square pixels across all screen widths)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const syncSize = () => {
      const rect = canvas.getBoundingClientRect();
      const w = Math.max(300, Math.round(rect.width || DEFAULT_WIDTH));
      const h = Math.round(rect.height || DEFAULT_HEIGHT);
      const dpr = Math.min(window.devicePixelRatio || 1, 2);

      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const groundY = h - GROUND_MARGIN;
      const dinoX = Math.min(84, Math.max(36, Math.round(w * 0.12)));
      sizeRef.current = { w, h, groundY, dinoX };

      if (gameRef.current.onGround) {
        const spriteH =
          gameRef.current.ducking && phaseRef.current === 'playing'
            ? DINO_DUCK_1.length * 3
            : DINO_IDLE.length * 3;
        gameRef.current.dinoY = groundY - spriteH;
      }
    };

    syncSize();
    const resizeObserver = new ResizeObserver(syncSize);
    resizeObserver.observe(canvas);

    const spawnObstacle = (currentScore: number, speed: number) => {
      const g = gameRef.current;
      const { w, groundY } = sizeRef.current;
      const canBird = currentScore >= 250;
      const roll = Math.random();

      if (canBird && roll > 0.74) {
        const highFly = Math.random() > 0.45;
        g.obstacles.push({
          kind: 'bird',
          x: w + 24,
          y: highFly ? groundY - 62 : groundY - 34,
          w: BIRD_1[0].length * 3,
          h: BIRD_1.length * 3,
          animOffset: Math.random() * 10,
        });
      } else if (roll < 0.36) {
        g.obstacles.push({
          kind: 'cactus-small',
          x: w + 24,
          y: groundY - CACTUS_SMALL.length * 3,
          w: CACTUS_SMALL[0].length * 3,
          h: CACTUS_SMALL.length * 3,
          animOffset: 0,
        });
      } else if (roll < 0.68) {
        g.obstacles.push({
          kind: 'cactus-tall',
          x: w + 24,
          y: groundY - CACTUS_TALL.length * 3,
          w: CACTUS_TALL[0].length * 3,
          h: CACTUS_TALL.length * 3,
          animOffset: 0,
        });
      } else {
        g.obstacles.push({
          kind: 'cactus-double',
          x: w + 24,
          y: groundY - CACTUS_DOUBLE.length * 3,
          w: CACTUS_DOUBLE[0].length * 3,
          h: CACTUS_DOUBLE.length * 3,
          animOffset: 0,
        });
      }

      const minGap = Math.max(210, speed * 0.62);
      const extraGap = Math.random() * 180;
      g.spawnDistance = minGap + extraGap;
    };

    let rafId = 0;
    let lastTime = performance.now();
    let lastScoreShown = -1;

    const tick = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      const g = gameRef.current;
      const p = paletteRef.current;
      const { w, h, groundY, dinoX } = sizeRef.current;
      const isPlaying = phaseRef.current === 'playing';
      const isGameOver = phaseRef.current === 'gameover';

      ctx.clearRect(0, 0, w, h);

      // Update drifting clouds
      if (!prefersReduced) {
        const cloudFactor = isPlaying ? 1 : 0.35;
        for (const cloud of g.clouds) {
          if (!isGameOver) {
            cloud.x -= cloud.speed * dt * cloudFactor;
          }
          if (cloud.x < -70) {
            cloud.x = w + 25 + Math.random() * 60;
            cloud.y = 22 + Math.random() * 48;
          }
          drawMatrix(ctx, CLOUD_SHAPE, cloud.x, cloud.y, cloud.scale, p.cloud);
        }
      }

      // Ground horizon line & pebbles
      if (isPlaying) {
        g.groundOffset = (g.groundOffset + g.speed * dt) % 48;
      }
      ctx.fillStyle = p.ground;
      ctx.fillRect(0, groundY, w, 2);

      for (let x = -g.groundOffset; x < w; x += 48) {
        ctx.fillRect(Math.round(x + 8), groundY + 6, 8, 2);
        ctx.fillRect(Math.round(x + 28), groundY + 10, 4, 2);
        ctx.fillRect(Math.round(x + 38), groundY + 5, 3, 2);
      }

      // Update dino & obstacles during active play
      if (isPlaying) {
        g.runTime += dt;
        g.speed = Math.min(MAX_SPEED, BASE_SPEED + g.score * 0.38);
        g.score += dt * g.speed * 0.04;

        const roundedScore = Math.floor(g.score);
        if (roundedScore !== lastScoreShown) {
          lastScoreShown = roundedScore;
          setDisplayScore(roundedScore);
        }

        if (roundedScore >= g.lastMilestone + 100 && roundedScore > 0) {
          g.lastMilestone = Math.floor(roundedScore / 100) * 100;
          playTone(587, 880, 0.14, 'triangle', 0.045);
        }

        const isDuckingAir = g.ducking && !g.onGround;
        const effectiveGravity = isDuckingAir ? GRAVITY * 2.4 : GRAVITY;
        const dinoSpriteH =
          g.ducking && g.onGround ? DINO_DUCK_1.length * 3 : DINO_IDLE.length * 3;
        const restY = groundY - dinoSpriteH;

        if (!g.onGround) {
          g.dinoVy += effectiveGravity * dt;
          g.dinoY += g.dinoVy * dt;
          if (g.dinoY >= restY) {
            g.dinoY = restY;
            g.dinoVy = 0;
            g.onGround = true;
          }
        } else {
          g.dinoY = restY;
        }

        g.spawnDistance -= g.speed * dt;
        if (g.spawnDistance <= 0) {
          spawnObstacle(roundedScore, g.speed);
        }

        for (const obs of g.obstacles) {
          obs.x -= g.speed * dt;
        }
        g.obstacles = g.obstacles.filter((obs) => obs.x + obs.w > -24);
      }

      // Draw obstacles
      for (const obs of g.obstacles) {
        if (obs.kind === 'cactus-small') {
          drawMatrix(ctx, CACTUS_SMALL, obs.x, obs.y, 3, p.muted);
        } else if (obs.kind === 'cactus-tall') {
          drawMatrix(ctx, CACTUS_TALL, obs.x, obs.y, 3, p.muted);
        } else if (obs.kind === 'cactus-double') {
          drawMatrix(ctx, CACTUS_DOUBLE, obs.x, obs.y, 3, p.muted);
        } else {
          const birdFrame = Math.floor((g.runTime + obs.animOffset) * 8) % 2 === 0 ? BIRD_1 : BIRD_2;
          drawMatrix(ctx, birdFrame, obs.x, obs.y, 3, p.accent);
        }
      }

      // Select dino sprite
      let dinoSprite = DINO_IDLE;
      if (isGameOver) {
        dinoSprite = DINO_DEAD;
      } else if (isPlaying) {
        if (g.ducking && g.onGround) {
          dinoSprite = Math.floor(g.runTime * 11) % 2 === 0 ? DINO_DUCK_1 : DINO_DUCK_2;
        } else if (!g.onGround) {
          dinoSprite = DINO_IDLE;
        } else {
          dinoSprite = Math.floor(g.runTime * 11) % 2 === 0 ? DINO_RUN_1 : DINO_RUN_2;
        }
      }

      const dinoW = dinoSprite[0].length * 3;
      const dinoH = dinoSprite.length * 3;
      const drawY = isPlaying && g.ducking && g.onGround ? groundY - dinoH : g.dinoY;

      // Dynamic ground contact shadow
      const altitude = Math.max(0, groundY - (drawY + dinoH));
      const shadowScale = Math.max(0.35, 1 - altitude / 150);
      ctx.save();
      ctx.globalAlpha = Math.max(0.08, 0.24 * shadowScale);
      ctx.fillStyle = p.ink;
      ctx.beginPath();
      ctx.ellipse(
        dinoX + dinoW / 2,
        groundY + 2,
        dinoW * 0.42 * shadowScale,
        3 * shadowScale,
        0,
        0,
        Math.PI * 2
      );
      ctx.fill();
      ctx.restore();

      drawMatrix(ctx, dinoSprite, dinoX, drawY, 3, isGameOver ? p.accent : p.ink);

      // Forgiving inset collision check
      if (isPlaying) {
        const dx1 = dinoX + 6;
        const dy1 = drawY + 5;
        const dx2 = dinoX + dinoW - 6;
        const dy2 = drawY + dinoH - 4;

        for (const obs of g.obstacles) {
          const ox1 = obs.x + 5;
          const oy1 = obs.y + 4;
          const ox2 = obs.x + obs.w - 5;
          const oy2 = obs.y + obs.h - 4;

          if (dx1 < ox2 && dx2 > ox1 && dy1 < oy2 && dy2 > oy1) {
            phaseRef.current = 'gameover';
            g.gameOverAt = performance.now();
            setPhase('gameover');
            const finalScore = Math.floor(g.score);
            setDisplayScore(finalScore);
            playTone(190, 90, 0.22, 'sawtooth', 0.05);

            if (finalScore > highScoreRef.current) {
              highScoreRef.current = finalScore;
              setHighScore(finalScore);
              setIsNewHighScore(true);
              try {
                window.localStorage.setItem(HIGH_SCORE_KEY, String(finalScore));
              } catch {
                // Ignore storage errors
              }
            }
            break;
          }
        }
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
    };
  }, [playTone]);

  const formatScore = (n: number) => String(Math.max(0, Math.floor(n))).padStart(5, '0');

  return (
    <div className="w-full space-y-3">
      {/* Minimal Score & Sound Row */}
      <div className="flex items-center justify-end gap-2.5 sm:gap-3 px-2 sm:px-6 text-xs">
        <div className="font-mono text-xs tabular-nums flex items-center gap-2.5">
          {highScore > 0 && (
            <span className="text-muted">
              HI <span className="text-foreground font-semibold">{formatScore(highScore)}</span>
            </span>
          )}
          <span
            className={
              displayScore > 0 && displayScore % 100 < 8
                ? 'text-accent font-bold'
                : 'text-foreground font-bold'
            }
          >
            {formatScore(displayScore)}
          </span>
        </div>

        <button
          type="button"
          data-game-control="true"
          onClick={() => setMuted((prev) => !prev)}
          aria-label={muted ? 'Unmute game sound' : 'Mute game sound'}
          className="min-w-9 min-h-9 flex items-center justify-center rounded-full text-muted hover:text-foreground hover:bg-surface-raised/70 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        >
          {muted ? (
            <VolumeX className="w-4 h-4" aria-hidden="true" />
          ) : (
            <Volume2 className="w-4 h-4" aria-hidden="true" />
          )}
        </button>
      </div>

      {/* Seamless Open Canvas Stage */}
      <div className="relative w-full bg-transparent">
        {/* Subtle Architectural 404 Watermark */}
        <div
          aria-hidden="true"
          className="pointer-events-none select-none absolute inset-x-0 top-1/2 -translate-y-[54%] text-center font-black tracking-tighter text-[7rem] sm:text-[11.5rem] leading-none text-foreground/[0.035] dark:text-foreground/[0.05]"
        >
          404
        </div>

        {/* Edge-Fade Masked Canvas Viewport (1:1 crisp pixels at all widths) */}
        <div className="relative w-full h-[184px] sm:h-[210px] select-none mask-[linear-gradient(to_right,transparent,black_7%,black_93%,transparent)]">
          <canvas
            ref={canvasRef}
            onPointerDown={(e) => {
              e.preventDefault();
              triggerJump();
            }}
            onPointerUp={releaseJump}
            onPointerCancel={releaseJump}
            className="w-full h-full block touch-none cursor-pointer"
            role="img"
            aria-label="Dino Runner game canvas. Press Space or tap to jump, Down arrow to duck."
          />
        </div>

        {/* Floating Open-Air Idle Prompt */}
        {phase === 'idle' && (
          <div className="pointer-events-none absolute inset-x-0 top-5 sm:top-7 flex flex-col items-center justify-center gap-2.5 px-4 text-center">
            <p className="text-xs sm:text-sm font-medium text-muted">
              Press{' '}
              <kbd className="px-1.5 py-0.5 rounded-md bg-surface-raised/80 border border-border/80 font-mono text-[11px] text-foreground">
                Space
              </kbd>{' '}
              or tap canvas to jump
            </p>
          </div>
        )}

        {/* Floating Open-Air Game Over Prompt */}
        {phase === 'gameover' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center pb-6 gap-2.5 pointer-events-none">
            <div className="pointer-events-auto flex flex-col items-center gap-2.5 px-8 py-4 rounded-full bg-[radial-gradient(closest-side,var(--background)_58%,transparent_100%)]">
              <div className="text-center space-y-0.5">
                <p className="text-lg sm:text-xl font-black tracking-tight text-foreground">
                  Game Over
                </p>
                {isNewHighScore && (
                  <p className="text-xs font-mono font-semibold text-accent">
                    New High Score: {formatScore(highScore)}
                  </p>
                )}
              </div>
              <Button
                type="button"
                data-game-control="true"
                onClick={startGame}
                variant="primary"
                size="sm"
                className="min-h-11 px-5 text-xs font-semibold cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Play Again</span>
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* Minimal Controls Bar */}
      <div className="flex items-center justify-center min-h-[1.25rem] px-2">
        {phase === 'playing' && (
          <p className="hidden sm:block text-xs text-muted text-center">
            <span className="text-foreground font-medium">Down / S</span> to duck and fast-fall
          </p>
        )}

        <div className="grid grid-cols-2 gap-2.5 w-full sm:hidden">
          <button
            type="button"
            data-game-control="true"
            onPointerDown={(e) => {
              e.preventDefault();
              triggerJump();
            }}
            onPointerUp={releaseJump}
            onPointerCancel={releaseJump}
            className="min-h-11 rounded-full border border-border/80 bg-surface/60 backdrop-blur-xs text-foreground text-xs font-semibold flex items-center justify-center gap-1.5 active:scale-[0.97] transition-transform cursor-pointer select-none"
          >
            <ArrowUp className="w-4 h-4 text-accent" aria-hidden="true" />
            <span>Jump</span>
          </button>

          <button
            type="button"
            data-game-control="true"
            onPointerDown={(e) => {
              e.preventDefault();
              setDuck(true);
            }}
            onPointerUp={() => setDuck(false)}
            onPointerCancel={() => setDuck(false)}
            onPointerLeave={() => setDuck(false)}
            className="min-h-11 rounded-full border border-border/80 bg-surface/60 backdrop-blur-xs text-foreground text-xs font-semibold flex items-center justify-center gap-1.5 active:scale-[0.97] transition-transform cursor-pointer select-none"
          >
            <ArrowDown className="w-4 h-4 text-accent" aria-hidden="true" />
            <span>Duck</span>
          </button>
        </div>
      </div>
    </div>
  );
}
