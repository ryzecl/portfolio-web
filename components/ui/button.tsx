'use client';

import React, { useCallback, useRef, useState } from 'react';
import Link from 'next/link';
import { Slot } from 'radix-ui';
import { cn } from '@/lib/utils';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  asChild?: boolean;
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'destructive';
  size?: 'sm' | 'md' | 'lg' | 'icon';
  href?: string;
  external?: boolean;
  children?: React.ReactNode;
}

interface Ripple {
  id: number;
  x: number;
  y: number;
}

function setLiquidOrigin(el: HTMLElement, clientX: number, clientY: number) {
  const rect = el.getBoundingClientRect();
  el.style.setProperty('--liquid-x', `${clientX - rect.left}px`);
  el.style.setProperty('--liquid-y', `${clientY - rect.top}px`);
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      className,
      variant = 'primary',
      size = 'md',
      href,
      external,
      asChild = false,
      onPointerEnter,
      onPointerLeave,
      onPointerDown,
      children,
      ...props
    },
    ref
  ) => {
    const isLiquid =
      !asChild &&
      size !== 'icon' &&
      (variant === 'primary' || variant === 'secondary' || variant === 'outline');

    const [ripples, setRipples] = useState<Ripple[]>([]);
    const rippleIdRef = useRef(0);

    const handlePointerEnter = useCallback(
      (e: React.PointerEvent<HTMLElement>) => {
        if (isLiquid) {
          setLiquidOrigin(e.currentTarget, e.clientX, e.clientY);
        }
        onPointerEnter?.(e as React.PointerEvent<HTMLButtonElement>);
      },
      [isLiquid, onPointerEnter]
    );

    const handlePointerLeave = useCallback(
      (e: React.PointerEvent<HTMLElement>) => {
        if (isLiquid) {
          setLiquidOrigin(e.currentTarget, e.clientX, e.clientY);
        }
        onPointerLeave?.(e as React.PointerEvent<HTMLButtonElement>);
      },
      [isLiquid, onPointerLeave]
    );

    const handlePointerDown = useCallback(
      (e: React.PointerEvent<HTMLElement>) => {
        if (isLiquid) {
          const rect = e.currentTarget.getBoundingClientRect();
          const x = e.clientX - rect.left;
          const y = e.clientY - rect.top;
          e.currentTarget.style.setProperty('--liquid-x', `${x}px`);
          e.currentTarget.style.setProperty('--liquid-y', `${y}px`);

          if (
            typeof window !== 'undefined' &&
            !window.matchMedia('(prefers-reduced-motion: reduce)').matches
          ) {
            const id = ++rippleIdRef.current;
            setRipples((prev) => [...prev.slice(-3), { id, x, y }]);
          }
        }
        onPointerDown?.(e as React.PointerEvent<HTMLButtonElement>);
      },
      [isLiquid, onPointerDown]
    );

    const removeRipple = useCallback((id: number) => {
      setRipples((prev) => prev.filter((r) => r.id !== id));
    }, []);

    const baseStyles =
      'inline-flex items-center justify-center font-medium transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent disabled:opacity-50 disabled:pointer-events-none select-none';

    const variants = {
      primary:
        'bg-foreground text-background font-semibold shadow-sm btn-liquid btn-liquid-primary',
      secondary:
        'bg-surface-raised text-foreground border border-border btn-liquid btn-liquid-secondary',
      outline:
        'border border-border text-foreground btn-liquid btn-liquid-outline',
      ghost:
        'text-muted hover:text-foreground hover:bg-surface-raised active:translate-y-[1px]',
      destructive:
        'bg-red-600 text-white hover:bg-red-700 font-semibold shadow-sm active:translate-y-[1px]',
    };

    const sizes = {
      sm: 'text-xs px-3.5 py-2 min-h-[36px] rounded-full gap-1.5',
      md: 'text-sm px-5 py-2.5 min-h-[44px] rounded-full gap-2',
      lg: 'text-base px-6 py-3 min-h-[48px] rounded-full gap-2.5',
      icon: 'size-9 p-0 rounded-lg flex items-center justify-center shrink-0',
    };

    const liquidClass = isLiquid ? '' : '';
    const nonLiquidVariants = {
      primary: 'bg-foreground text-background font-semibold hover:opacity-90 shadow-sm active:translate-y-[1px]',
      secondary: 'bg-surface-raised text-foreground border border-border hover:border-foreground/30 active:translate-y-[1px]',
      outline: 'border border-border text-foreground hover:bg-surface-raised active:translate-y-[1px]',
      ghost: variants.ghost,
      destructive: variants.destructive,
    };

    const combinedClassName = cn(
      baseStyles,
      isLiquid ? variants[variant] : nonLiquidVariants[variant],
      sizes[size],
      liquidClass,
      className
    );

    const liquidLayers = isLiquid ? (
      <>
        <span className="btn-liquid-fill" aria-hidden="true" />
        {ripples.map((r) => (
          <span
            key={r.id}
            className="btn-liquid-ripple"
            style={{ left: `${r.x}px`, top: `${r.y}px` }}
            onAnimationEnd={() => removeRipple(r.id)}
            aria-hidden="true"
          />
        ))}
      </>
    ) : null;

    if (asChild) {
      return (
        <Slot.Root className={combinedClassName} {...(props as any)}>
          {children}
        </Slot.Root>
      );
    }

    if (href) {
      if (external) {
        return (
          <a
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            className={combinedClassName}
            title={props.title}
            aria-label={props['aria-label']}
            onPointerEnter={handlePointerEnter}
            onPointerLeave={handlePointerLeave}
            onPointerDown={handlePointerDown}
          >
            {liquidLayers}
            {children}
          </a>
        );
      }
      return (
        <Link
          href={href}
          className={combinedClassName}
          title={props.title}
          aria-label={props['aria-label']}
          onPointerEnter={handlePointerEnter}
          onPointerLeave={handlePointerLeave}
          onPointerDown={handlePointerDown}
        >
          {liquidLayers}
          {children}
        </Link>
      );
    }

    return (
      <button
        ref={ref}
        className={combinedClassName}
        onPointerEnter={handlePointerEnter}
        onPointerLeave={handlePointerLeave}
        onPointerDown={handlePointerDown}
        {...props}
      >
        {liquidLayers}
        {children}
      </button>
    );
  }
);

Button.displayName = 'Button';
