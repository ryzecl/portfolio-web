'use client';

import React from 'react';
import { SkillGroup } from '@/lib/types';
import { TechIcon } from '@/components/ui/tech-icon';
import { Code2, Smartphone, Server, Database, Cpu } from 'lucide-react';

interface TechStackCatalogProps {
  groups: SkillGroup[];
  searchQuery?: string;
  onResetSearch?: () => void;
}

function getGroupIcon(title: string) {
  const normalized = title.toLowerCase();
  if (normalized.includes('programming') || normalized.includes('language')) {
    return <Code2 className="w-3.5 h-3.5 text-accent" aria-hidden="true" />;
  }
  if (normalized.includes('frontend') || normalized.includes('mobile')) {
    return <Smartphone className="w-3.5 h-3.5 text-accent" aria-hidden="true" />;
  }
  if (normalized.includes('backend') || normalized.includes('cloud')) {
    return <Server className="w-3.5 h-3.5 text-accent" aria-hidden="true" />;
  }
  if (normalized.includes('data') || normalized.includes('devops')) {
    return <Database className="w-3.5 h-3.5 text-accent" aria-hidden="true" />;
  }
  return <Cpu className="w-3.5 h-3.5 text-accent" aria-hidden="true" />;
}

export function TechStackCatalog({
  groups,
  searchQuery = '',
  onResetSearch,
}: TechStackCatalogProps) {
  if (groups.length === 0) {
    return (
      <div className="p-10 text-center rounded-2xl bg-surface border border-dashed border-border space-y-3">
        <p className="text-sm font-semibold text-foreground">
          No matching technologies found
        </p>
        <p className="text-xs text-muted max-w-sm mx-auto">
          {searchQuery
            ? `No tools or disciplines matched "${searchQuery}".`
            : 'No technologies are listed yet.'}
        </p>
        {onResetSearch && searchQuery && (
          <button
            type="button"
            onClick={onResetSearch}
            className="inline-flex items-center justify-center min-h-11 px-4 rounded-full border border-border bg-surface-raised text-xs font-mono font-semibold text-accent hover:border-accent/50 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            Reset search
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="rounded-2xl bg-surface border border-border divide-y divide-border/70 overflow-hidden shadow-2xs">
      {groups.map((group) => {
        const icon = getGroupIcon(group.title);
        return (
          <div
            key={group.title}
            className="p-4 sm:p-5 lg:p-6 hover:bg-surface-raised/25 transition-colors duration-200"
          >
            <div className="grid grid-cols-1 md:grid-cols-12 gap-3 md:gap-6 items-start">
              {/* Left Column: Compact Category Label */}
              <div className="md:col-span-4 space-y-1">
                <div className="flex items-center justify-between md:justify-start gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="w-6 h-6 rounded-md bg-surface-raised border border-border flex items-center justify-center shrink-0">
                      {icon}
                    </span>
                    <h3 className="text-sm sm:text-base font-bold text-foreground tracking-tight truncate">
                      {group.title}
                    </h3>
                  </div>
                  <span className="text-xs font-mono text-muted shrink-0">
                    {group.technologies.length}
                  </span>
                </div>

                {group.description && (
                  <p className="hidden sm:block text-xs text-muted leading-relaxed pl-8 md:pl-0">
                    {group.description}
                  </p>
                )}
              </div>

              {/* Right Column: Wrapping Inline Chips */}
              <div className="md:col-span-8">
                <div className="flex flex-wrap gap-1.5 sm:gap-2">
                  {group.technologies.map((tech) => (
                    <span
                      key={tech}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-surface-raised/70 border border-border/70 hover:border-accent/40 hover:bg-surface-raised transition-colors text-xs font-medium text-foreground/90 cursor-default"
                    >
                      <TechIcon
                        name={tech}
                        className="w-3.5 h-3.5 shrink-0"
                        colored={true}
                      />
                      <span>{tech}</span>
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
