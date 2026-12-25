import React, { useId } from 'react';
import { cn } from '@/lib/utils';

interface AmbientGridBackgroundProps {
  fixed?: boolean;
  className?: string;
}

const PRIMARY_TRACES: ReadonlyArray<string> = [
  'M 0 156 L 72 84 L 72 60 L 132 0',
  'M 0 248 L 88 160 L 120 160 L 244 36',
  'M 0 388 L 116 272 L 116 244 L 328 32',
  'M 44 460 L 180 324 L 212 324 L 444 92',
  'M 172 484 L 312 344 L 312 316 L 512 116',
];

const SECONDARY_TRACES: ReadonlyArray<string> = [
  'M 0 96 L 74 22',
  'M 26 174 L 154 46',
  'M 54 270 L 198 126',
  'M 84 348 L 192 240 L 216 240 L 340 116',
  'M 156 428 L 392 192',
  'M 284 424 L 516 192',
  // Minimal floating 2-node micro-segments
  'M 22 332 L 22 310 L 38 294',
  'M 376 108 L 376 86 L 392 70',
];

const HERO_NODES: ReadonlyArray<readonly [number, number]> = [
  [244, 36],
  [328, 32],
  [444, 92],
];

const PRIMARY_DOTS: ReadonlyArray<readonly [number, number]> = [
  [44, 460],
  [172, 484],
  [512, 116],
];

const SECONDARY_DOTS: ReadonlyArray<readonly [number, number]> = [
  [74, 22],
  [26, 174],
  [154, 46],
  [54, 270],
  [198, 126],
  [84, 348],
  [340, 116],
  [156, 428],
  [392, 192],
  [284, 424],
  [516, 192],
  [22, 332],
  [38, 294],
  [376, 108],
  [392, 70],
];

// Deterministic mosaic tiles [col, row, opacity] on a 28x20 grid (48px cells)
const SHADED_TILES: ReadonlyArray<readonly [number, number, number]> = [
  [26, 2, 0.02],
  [24, 3, 0.022],
  [27, 4, 0.028],
  [22, 5, 0.02],
  [25, 5, 0.032],
  [20, 6, 0.022],
  [23, 7, 0.03],
  [26, 7, 0.036],
  [19, 8, 0.024],
  [21, 8, 0.028],
  [24, 8, 0.038],
  [27, 9, 0.032],
  [17, 10, 0.022],
  [20, 10, 0.034],
  [22, 11, 0.04],
  [25, 10, 0.044],
  [26, 11, 0.032],
  [15, 11, 0.02],
  [18, 12, 0.03],
  [21, 12, 0.038],
  [24, 12, 0.046],
  [27, 12, 0.038],
  [14, 13, 0.024],
  [16, 13, 0.028],
  [19, 13, 0.036],
  [23, 13, 0.042],
  [26, 13, 0.048],
  [10, 14, 0.018],
  [12, 15, 0.024],
  [15, 15, 0.03],
  [18, 15, 0.034],
  [20, 14, 0.042],
  [22, 15, 0.046],
  [25, 15, 0.036],
  [27, 15, 0.044],
  [9, 16, 0.02],
  [13, 16, 0.028],
  [17, 16, 0.032],
  [21, 16, 0.04],
  [24, 16, 0.048],
  [11, 17, 0.024],
  [14, 18, 0.03],
  [16, 17, 0.036],
  [19, 18, 0.042],
  [22, 17, 0.038],
  [25, 17, 0.046],
  [27, 18, 0.044],
  [12, 19, 0.026],
  [17, 19, 0.034],
  [21, 19, 0.044],
  [24, 19, 0.048],
  [26, 18, 0.04],
];

export function AmbientGridBackground({
  fixed = true,
  className,
}: AmbientGridBackgroundProps) {
  const uid = useId().replace(/:/g, '');
  const gridPatternId = `${uid}-grid`;
  const sheenPrimaryId = `${uid}-sheen-primary`;
  const sheenSecondaryId = `${uid}-sheen-secondary`;

  return (
    <div
      aria-hidden="true"
      className={cn(
        fixed ? 'fixed' : 'absolute',
        'inset-0 z-0 pointer-events-none overflow-hidden select-none',
        className
      )}
    >
      {/* Top-left minimalist 45° diagonal circuit streamlines */}
      <div
        className="absolute left-0 top-0 h-[min(82vh,540px)] w-[min(88vw,680px)]"
        style={{
          maskImage:
            'radial-gradient(ellipse 90% 90% at 6% 8%, #000 14%, rgba(0,0,0,0.6) 46%, transparent 80%)',
          WebkitMaskImage:
            'radial-gradient(ellipse 90% 90% at 6% 8%, #000 14%, rgba(0,0,0,0.6) 46%, transparent 80%)',
        }}
      >
        {/* Subtle monochrome metallic mist at top-left origin */}
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_50%_50%_at_0%_8%,rgba(9,9,11,0.032),transparent_70%)] dark:bg-[radial-gradient(ellipse_50%_50%_at_0%_8%,rgba(255,255,255,0.05),transparent_70%)]" />

        <svg
          viewBox="0 0 680 540"
          className="relative h-full w-full text-foreground dark:text-white"
          preserveAspectRatio="xMinYMin slice"
          fill="none"
        >
          <defs>
            <linearGradient
              id={sheenPrimaryId}
              x1="0%"
              y1="0%"
              x2="100%"
              y2="100%"
            >
              <stop offset="0%" stopColor="currentColor" stopOpacity="0.10" />
              <stop offset="24%" stopColor="currentColor" stopOpacity="0.26" />
              <stop offset="36%" stopColor="currentColor" stopOpacity="0.42" />
              <stop offset="50%" stopColor="currentColor" stopOpacity="0.14" />
              <stop offset="72%" stopColor="currentColor" stopOpacity="0.24" />
              <stop offset="100%" stopColor="currentColor" stopOpacity="0.03" />
            </linearGradient>
            <linearGradient
              id={sheenSecondaryId}
              x1="0%"
              y1="0%"
              x2="100%"
              y2="100%"
            >
              <stop offset="0%" stopColor="currentColor" stopOpacity="0.06" />
              <stop offset="34%" stopColor="currentColor" stopOpacity="0.18" />
              <stop offset="64%" stopColor="currentColor" stopOpacity="0.09" />
              <stop offset="100%" stopColor="currentColor" stopOpacity="0.02" />
            </linearGradient>
          </defs>

          <g
            stroke={`url(#${sheenPrimaryId})`}
            strokeWidth="1.05"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            {PRIMARY_TRACES.map((d) => (
              <path key={d} d={d} />
            ))}
          </g>

          <g
            stroke={`url(#${sheenSecondaryId})`}
            strokeWidth="0.85"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            {SECONDARY_TRACES.map((d) => (
              <path key={d} d={d} />
            ))}
          </g>

          <g stroke="currentColor" strokeOpacity="0.16" strokeWidth="0.75">
            {HERO_NODES.map(([cx, cy]) => (
              <circle key={`h-ring-${cx}-${cy}`} cx={cx} cy={cy} r="4.75" />
            ))}
          </g>

          <g fill="currentColor" fillOpacity="0.46">
            {HERO_NODES.map(([cx, cy]) => (
              <circle key={`h-core-${cx}-${cy}`} cx={cx} cy={cy} r="2" />
            ))}
          </g>

          <g fill="currentColor" fillOpacity="0.38">
            {PRIMARY_DOTS.map(([cx, cy]) => (
              <circle key={`p-${cx}-${cy}`} cx={cx} cy={cy} r="1.9" />
            ))}
          </g>

          <g fill="currentColor" fillOpacity="0.24">
            {SECONDARY_DOTS.map(([cx, cy]) => (
              <circle key={`s-${cx}-${cy}`} cx={cx} cy={cy} r="1.45" />
            ))}
          </g>
        </svg>
      </div>

      {/* Bottom-right fading square grid with scattered mosaic shading */}
      <div
        className="absolute right-0 bottom-0 h-[min(96vh,960px)] w-[min(96vw,1344px)]"
        style={{
          maskImage:
            'radial-gradient(ellipse 96% 96% at 90% 90%, #000 26%, rgba(0,0,0,0.68) 60%, transparent 90%)',
          WebkitMaskImage:
            'radial-gradient(ellipse 96% 96% at 90% 90%, #000 26%, rgba(0,0,0,0.68) 60%, transparent 90%)',
        }}
      >
        <svg
          viewBox="0 0 1344 960"
          className="h-full w-full text-foreground dark:text-white"
          preserveAspectRatio="xMaxYMax slice"
        >
          <defs>
            <pattern
              id={gridPatternId}
              width="48"
              height="48"
              patternUnits="userSpaceOnUse"
            >
              <path
                d="M 48 0 L 0 0 0 48"
                fill="none"
                className="stroke-foreground/[0.07] dark:stroke-white/[0.075]"
                strokeWidth="1"
              />
            </pattern>
          </defs>

          <rect width="1344" height="960" fill={`url(#${gridPatternId})`} />

          {SHADED_TILES.map(([col, row, opacity]) => (
            <rect
              key={`${col}-${row}`}
              x={col * 48 + 1}
              y={row * 48 + 1}
              width={46}
              height={46}
              fill="currentColor"
              fillOpacity={opacity}
            />
          ))}
        </svg>
      </div>
    </div>
  );
}
