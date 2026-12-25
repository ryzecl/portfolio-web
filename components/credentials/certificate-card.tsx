'use client';

import React from 'react';
import { CertificateItem } from '@/lib/types';
import { ArrowUpRight } from 'lucide-react';
import { cn } from '@/lib/utils';

interface CertificateCardProps {
  certificate: CertificateItem;
  onSelect: (cert: CertificateItem) => void;
  featured?: boolean;
}

export function CertificateCard({
  certificate,
  onSelect,
  featured = false,
}: CertificateCardProps) {
  return (
    <button
      type="button"
      onClick={() => onSelect(certificate)}
      className={cn(
        'group relative flex flex-col justify-between text-left w-full rounded-2xl bg-surface border border-border hover:border-accent/60 hover:bg-surface-raised transition-all duration-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent h-full',
        featured ? 'p-4 sm:p-5' : 'p-4'
      )}
      aria-label={`View certificate details for ${certificate.title}`}
    >
      {/* Top Row: Category Pill + Up-Right Arrow Icon */}
      <div className="flex items-center justify-between gap-2 w-full mb-3">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <span className="inline-block text-[10px] sm:text-[11px] font-mono font-medium tracking-wider uppercase px-2 py-0.5 rounded-md bg-surface-raised border border-border/80 text-muted group-hover:text-accent group-hover:border-accent/30 transition-colors">
            {certificate.category}
          </span>
          {featured && (
            <span className="text-[11px] font-mono text-muted">
              {certificate.issueDate}
            </span>
          )}
        </div>
        <div className="w-8 h-8 rounded-full border border-border bg-surface-raised flex items-center justify-center text-muted group-hover:text-foreground group-hover:border-accent/50 group-hover:bg-accent/10 transition-all shrink-0">
          <ArrowUpRight className="w-4 h-4 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-accent" />
        </div>
      </div>

      {/* Body Content */}
      <div className="mt-auto w-full space-y-2">
        <h4
          title={certificate.title}
          className={cn(
            'font-semibold text-foreground group-hover:text-accent transition-colors leading-snug line-clamp-2',
            featured ? 'text-base sm:text-lg font-bold tracking-tight' : 'text-sm sm:text-[15px]'
          )}
        >
          {certificate.title}
        </h4>

        <p className="text-xs text-muted font-mono">
          {certificate.issuer}
          {!featured && certificate.issueDate ? ` · ${certificate.issueDate}` : ''}
        </p>

        {featured && certificate.summary && (
          <p className="text-xs sm:text-sm text-muted leading-relaxed line-clamp-2 pt-1">
            {certificate.summary}
          </p>
        )}

        {featured && certificate.skills && certificate.skills.length > 0 && (
          <div className="flex flex-wrap gap-1.5 pt-2">
            {certificate.skills.slice(0, 3).map((skill) => (
              <span
                key={skill}
                className="text-[11px] font-mono px-2 py-0.5 rounded-md bg-surface-raised border border-border/80 text-foreground/85"
              >
                {skill}
              </span>
            ))}
          </div>
        )}
      </div>
    </button>
  );
}
