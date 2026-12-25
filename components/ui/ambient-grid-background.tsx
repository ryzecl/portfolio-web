import React, { useId } from 'react';
import { cn } from '@/lib/utils';

interface AmbientGridBackgroundProps {
  fixed?: boolean;
  className?: string;
}

// Sparse deterministic mosaic tiles [col, row, opacity] on a 22x16 grid (48px cells)
const TOP_LEFT_SHADED_TILES: ReadonlyArray<readonly [number, number, number]> = [
  [1, 1, 0.032],
  [5, 0, 0.024],
  [9, 2, 0.022],
  [2, 4, 0.028],
  [6, 3, 0.034],
  [13, 1, 0.018],
  [0, 7, 0.026],
  [4, 6, 0.022],
  [10, 5, 0.02],
  [3, 10, 0.022],
  [7, 8, 0.018],
];

// Deterministic mosaic tiles [col, row, opacity] on a 28x20 grid (48px cells)
const BOTTOM_RIGHT_SHADED_TILES: ReadonlyArray<readonly [number, number, number]> = [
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
  const topGridPatternId = `${uid}-grid-top`;
  const bottomGridPatternId = `${uid}-grid-bottom`;

  return (
    <div
      aria-hidden="true"
      className={cn(
        fixed ? 'fixed' : 'absolute',
        'inset-0 z-0 pointer-events-none overflow-hidden select-none',
        className
      )}
    >
      {/* Top-left fading square grid with sparse mosaic shading */}
      <div
        className="absolute left-0 top-0 h-[min(88vh,768px)] w-[min(92vw,1056px)]"
        style={{
          maskImage:
            'radial-gradient(ellipse 92% 92% at 8% 10%, #000 20%, rgba(0,0,0,0.62) 54%, transparent 86%)',
          WebkitMaskImage:
            'radial-gradient(ellipse 92% 92% at 8% 10%, #000 20%, rgba(0,0,0,0.62) 54%, transparent 86%)',
        }}
      >
        <svg
          viewBox="0 0 1056 768"
          className="h-full w-full text-foreground dark:text-white"
          preserveAspectRatio="xMinYMin slice"
        >
          <defs>
            <pattern
              id={topGridPatternId}
              width="48"
              height="48"
              patternUnits="userSpaceOnUse"
            >
              <path
                d="M 0 48 L 48 48 48 0"
                fill="none"
                className="stroke-foreground/[0.07] dark:stroke-white/[0.075]"
                strokeWidth="1"
              />
            </pattern>
          </defs>

          <rect width="1056" height="768" fill={`url(#${topGridPatternId})`} />

          {TOP_LEFT_SHADED_TILES.map(([col, row, opacity]) => (
            <rect
              key={`tl-${col}-${row}`}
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
              id={bottomGridPatternId}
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

          <rect width="1344" height="960" fill={`url(#${bottomGridPatternId})`} />

          {BOTTOM_RIGHT_SHADED_TILES.map(([col, row, opacity]) => (
            <rect
              key={`br-${col}-${row}`}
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
