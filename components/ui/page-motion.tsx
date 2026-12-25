'use client';

import React, { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

if (typeof window !== 'undefined') {
  gsap.registerPlugin(ScrollTrigger);
}

interface PageMotionScopeProps {
  children: React.ReactNode;
  className?: string;
}

export function PageMotionScope({ children, className }: PageMotionScopeProps) {
  const scopeRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const scope = scopeRef.current;
    if (!scope || typeof window === 'undefined') return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const ctx = gsap.context(() => {
      const breadcrumbs = gsap.utils.toArray<HTMLElement>('[data-motion="breadcrumb"]', scope);
      const heroLines = gsap.utils.toArray<HTMLElement>('[data-motion="hero-line"]', scope);
      const heroActions = gsap.utils.toArray<HTMLElement>('[data-motion="hero-actions"]', scope);
      const mediaReveals = gsap.utils.toArray<HTMLElement>('[data-motion="media-reveal"]', scope);

      if (
        breadcrumbs.length > 0 ||
        heroLines.length > 0 ||
        heroActions.length > 0 ||
        mediaReveals.length > 0
      ) {
        const tl = gsap.timeline({ defaults: { ease: 'power3.out' } });

        if (breadcrumbs.length > 0) {
          tl.fromTo(
            breadcrumbs,
            { x: -14, opacity: 0 },
            {
              x: 0,
              opacity: 1,
              duration: 0.45,
              clearProps: 'transform,opacity',
            }
          );
        }

        if (heroLines.length > 0) {
          tl.fromTo(
            heroLines,
            { y: 24, opacity: 0, clipPath: 'inset(0 0 100% 0)' },
            {
              y: 0,
              opacity: 1,
              clipPath: 'inset(0 0 0% 0)',
              duration: 0.7,
              stagger: 0.08,
              clearProps: 'transform,opacity,clipPath',
            },
            breadcrumbs.length > 0 ? '-=0.25' : 0
          );
        }

        if (heroActions.length > 0) {
          tl.fromTo(
            heroActions,
            { y: 16, opacity: 0 },
            {
              y: 0,
              opacity: 1,
              duration: 0.55,
              stagger: 0.06,
              clearProps: 'transform,opacity',
            },
            heroLines.length > 0 ? '-=0.45' : 0
          );
        }

        if (mediaReveals.length > 0) {
          tl.fromTo(
            mediaReveals,
            { y: 24, scale: 0.985, opacity: 0 },
            {
              y: 0,
              scale: 1,
              opacity: 1,
              duration: 0.75,
              clearProps: 'transform,opacity',
            },
            '-=0.4'
          );
        }
      }

      const scrollBlocks = gsap.utils.toArray<HTMLElement>('[data-motion="scroll-block"]', scope);
      scrollBlocks.forEach((el) => {
        gsap.fromTo(
          el,
          { y: 24, opacity: 0 },
          {
            y: 0,
            opacity: 1,
            duration: 0.65,
            ease: 'power3.out',
            clearProps: 'transform,opacity',
            scrollTrigger: {
              trigger: el,
              start: 'top 88%',
              once: true,
            },
          }
        );
      });

      const staggerGroups = gsap.utils.toArray<HTMLElement>('[data-motion="scroll-stagger"]', scope);
      staggerGroups.forEach((group) => {
        const items = gsap.utils.toArray<HTMLElement>('[data-motion-item]', group);
        if (items.length === 0) return;

        const isHorizontal = group.dataset.motionDir === 'x';
        const fromVars = isHorizontal
          ? { x: -16, opacity: 0 }
          : { y: 22, opacity: 0 };
        const toVars = isHorizontal
          ? { x: 0, opacity: 1 }
          : { y: 0, opacity: 1 };

        gsap.fromTo(items, fromVars, {
          ...toVars,
          duration: 0.55,
          stagger: 0.075,
          ease: 'power3.out',
          clearProps: 'transform,opacity',
          scrollTrigger: {
            trigger: group,
            start: 'top 88%',
            once: true,
          },
        });
      });
    }, scope);

    return () => ctx.revert();
  }, []);

  return (
    <div ref={scopeRef} className={className}>
      {children}
    </div>
  );
}

export function ReadingProgressBar() {
  const barRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const bar = barRef.current;
    if (!bar || typeof window === 'undefined') return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const ctx = gsap.context(() => {
      gsap.to(bar, {
        scaleX: 1,
        ease: 'none',
        scrollTrigger: {
          trigger: document.documentElement,
          start: 'top top',
          end: 'bottom bottom',
          scrub: 0.15,
        },
      });
    });

    return () => ctx.revert();
  }, []);

  return (
    <div
      aria-hidden="true"
      className="fixed top-0 left-0 right-0 h-[2px] z-[60] pointer-events-none bg-transparent"
    >
      <div
        ref={barRef}
        className="h-full w-full bg-accent origin-left scale-x-0"
      />
    </div>
  );
}
