'use client';

import React, { useEffect, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import { useTheme } from 'next-themes';
import { SiteData } from '@/lib/types';
import { GithubIcon, LinkedinIcon } from '@/components/ui/icons';

const GradientWaves = dynamic(
  () => import('@/components/ui/gradient-waves').then((mod) => mod.GradientWaves),
  { ssr: false }
);

interface SiteFooterProps {
  site: SiteData;
}

export function SiteFooter({ site }: SiteFooterProps) {
  const footerRef = useRef<HTMLElement>(null);
  const { resolvedTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  const [isVisible, setIsVisible] = useState(false);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);

  useEffect(() => {
    setMounted(true);
    setPrefersReducedMotion(
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    );

    const el = footerRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setIsVisible(true);
      return;
    }

    const observer = new IntersectionObserver(
      ([entry]) => setIsVisible(entry.isIntersecting),
      { rootMargin: '200px' }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const currentYear = new Date().getFullYear();
  const closingText =
    site.footer.closingLine ||
    'Make it work, make it right, make it fast.';
  const closingAuthor = site.footer.closingAuthor?.trim() || '';
  const copyrightText =
    site.footer.copyrightName?.toUpperCase() ||
    site.identity.name.toUpperCase();

  return (
    <footer
      ref={footerRef}
      className="relative z-10 border-t border-border bg-surface text-foreground overflow-hidden"
    >
      {/* Ambient Gradient Waves Background */}
      {mounted && isVisible && !prefersReducedMotion && (
        <div className="absolute inset-0 pointer-events-none opacity-35 dark:opacity-30 transition-opacity duration-700">
          <GradientWaves
            lightMode={resolvedTheme === 'light'}
            horizonColor="#1d4ed8"
            waveColor="#3b82f6"
            crestColor="#ffffff"
            backgroundColor="transparent"
            speed={0.3}
            amplitude={2.2}
            waveScale={0.55}
            waveRatio={0.85}
            swell={28}
            turbulence={18}
            tilt={62}
            zoom={0.95}
            fogDepth={16}
            relief={0.9}
            sheen={0.4}
            brightness={1.15}
            opacity={0.95}
            grain={0.05}
            quality="medium"
            mouseInteraction={true}
            swellOnClick={false}
            className="w-full h-full pointer-events-auto"
          />
        </div>
      )}

      <div className="relative z-10 max-w-site mx-auto px-4 sm:px-6 lg:px-10 pt-12 pb-28 sm:py-16 lg:py-20 flex flex-col justify-between gap-10 sm:gap-14 lg:gap-16">
        <figure className="max-w-2xl">
          <blockquote className="italic text-xl sm:text-2xl md:text-3xl text-foreground/90 font-normal leading-snug sm:leading-relaxed tracking-normal text-pretty">
            &ldquo;{closingText}&rdquo;
          </blockquote>
          {closingAuthor && (
            <figcaption className="mt-2.5 text-xs font-mono uppercase tracking-widest text-muted">
              <cite className="not-italic">{closingAuthor}</cite>
            </figcaption>
          )}
        </figure>

        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-2 text-center sm:text-left w-full">
          <p className="font-mono text-[11px] sm:text-xs tracking-widest uppercase text-foreground/80 select-none">
            &copy; {currentYear} {copyrightText}
          </p>

          <div className="flex items-center justify-center gap-2.5">
            {site.contact.github && (
              <a
                href={site.contact.github}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="GitHub Profile"
                className="w-11 h-11 rounded-full border border-border/80 flex items-center justify-center text-foreground/80 hover:text-foreground hover:border-foreground/40 hover:bg-surface-raised transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              >
                <GithubIcon className="w-4 h-4" />
              </a>
            )}
            {site.contact.linkedin && (
              <a
                href={site.contact.linkedin}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="LinkedIn Profile"
                className="w-11 h-11 rounded-full border border-border/80 flex items-center justify-center text-foreground/80 hover:text-foreground hover:border-foreground/40 hover:bg-surface-raised transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              >
                <LinkedinIcon className="w-4 h-4" />
              </a>
            )}
          </div>
        </div>
      </div>
    </footer>
  );
}
