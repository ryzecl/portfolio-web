// components/ui/theme-toggle.tsx
'use client';

import * as React from 'react';
import { flushSync } from 'react-dom';
import { useTheme } from 'next-themes';
import { Sun, Moon } from 'lucide-react';
import { cn } from '@/lib/utils';

interface ThemeToggleProps {
  className?: string;
}

type ViewTransitionLike = {
  ready: Promise<void>;
  finished: Promise<void>;
};

export function ThemeToggle({ className }: ThemeToggleProps) {
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = React.useState(false);
  const iconRef = React.useRef<HTMLSpanElement>(null);
  const transitionIdRef = React.useRef(0);

  React.useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) {
    return (
      <button
        type="button"
        disabled
        aria-label="Toggle theme"
        className={cn(
          'relative inline-flex size-9 items-center justify-center rounded-full border border-border/80 bg-surface/80 backdrop-blur-md opacity-70 pointer-events-none',
          className
        )}
      >
        <span className="size-4" />
      </button>
    );
  }

  const isDark = resolvedTheme === 'dark';

  const handleToggle = (e: React.MouseEvent<HTMLButtonElement>) => {
    const nextTheme = isDark ? 'light' : 'dark';
    const goingLight = nextTheme === 'light';
    const iconEl = iconRef.current;
    const prefersReducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches;
    const doc = document as Document & {
      startViewTransition?: (cb: () => void) => ViewTransitionLike;
    };

    if (prefersReducedMotion) {
      setTheme(nextTheme);
      return;
    }

    if (typeof doc.startViewTransition !== 'function') {
      setTheme(nextTheme);
      iconEl?.animate(
        [
          {
            transform: `rotate(${goingLight ? -120 : 120}deg) scale(0.35)`,
            opacity: 0,
          },
          { transform: 'rotate(0deg) scale(1)', opacity: 1 },
        ],
        {
          duration: 460,
          easing: 'cubic-bezier(0.34, 1.56, 0.64, 1)',
        }
      );
      return;
    }

    const rect = e.currentTarget.getBoundingClientRect();
    const x = rect.left + rect.width / 2;
    const y = rect.top + rect.height / 2;
    const endRadius = Math.hypot(
      Math.max(x, window.innerWidth - x),
      Math.max(y, window.innerHeight - y)
    );

    const currentId = ++transitionIdRef.current;
    if (iconEl) {
      iconEl.style.viewTransitionName = 'theme-toggle-icon';
    }

    const transition = doc.startViewTransition(() => {
      document.documentElement.classList.remove('light', 'dark');
      document.documentElement.classList.add(nextTheme);
      document.documentElement.style.colorScheme = nextTheme;
      flushSync(() => {
        setTheme(nextTheme);
      });
    });

    transition.ready
      .then(() => {
        document.documentElement.animate(
          {
            clipPath: [
              `circle(0px at ${x}px ${y}px)`,
              `circle(${endRadius}px at ${x}px ${y}px)`,
            ],
          },
          {
            duration: 520,
            easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
            pseudoElement: '::view-transition-new(root)',
          }
        );

        document.documentElement.animate(
          {
            transform: [
              'rotate(0deg) scale(1)',
              `rotate(${goingLight ? 120 : -120}deg) scale(0.35)`,
            ],
            opacity: [1, 0],
          },
          {
            duration: 320,
            easing: 'cubic-bezier(0.4, 0, 0.2, 1)',
            fill: 'forwards',
            pseudoElement: '::view-transition-old(theme-toggle-icon)',
          }
        );

        document.documentElement.animate(
          {
            transform: [
              `rotate(${goingLight ? -120 : 120}deg) scale(0.35)`,
              'rotate(0deg) scale(1)',
            ],
            opacity: [0, 1],
          },
          {
            duration: 480,
            easing: 'cubic-bezier(0.34, 1.56, 0.64, 1)',
            fill: 'forwards',
            pseudoElement: '::view-transition-new(theme-toggle-icon)',
          }
        );
      })
      .catch(() => {});

    transition.finished
      .catch(() => {})
      .finally(() => {
        if (transitionIdRef.current === currentId && iconEl) {
          iconEl.style.viewTransitionName = '';
        }
      });
  };

  return (
    <button
      type="button"
      onClick={handleToggle}
      className={cn(
        'group relative inline-flex size-9 items-center justify-center rounded-full border border-border bg-surface/90 backdrop-blur-md text-foreground transition-all duration-300 hover:border-accent/50 hover:bg-surface-raised active:scale-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent cursor-pointer shadow-2xs',
        className
      )}
      title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      aria-label="Toggle theme"
    >
      <span
        ref={iconRef}
        className="relative flex size-4 items-center justify-center transition-transform duration-300 group-hover:rotate-12"
      >
        {isDark ? (
          <Moon className="size-4 text-zinc-100" />
        ) : (
          <Sun className="size-4 text-amber-500" />
        )}
      </span>
      <span className="sr-only">Toggle theme</span>
    </button>
  );
}
