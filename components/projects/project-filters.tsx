'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ProjectItem } from '@/lib/types';
import { ProjectCard } from './project-card';
import { Search, FolderGit2, X } from 'lucide-react';

if (typeof window !== 'undefined') {
  gsap.registerPlugin(ScrollTrigger);
}

interface ProjectFiltersProps {
  initialProjects: ProjectItem[];
  categories: string[];
}

export function ProjectFilters({
  initialProjects,
  categories,
}: ProjectFiltersProps) {
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const gridRef = useRef<HTMLDivElement>(null);
  const hasMountedRef = useRef(false);

  useEffect(() => {
    if (!hasMountedRef.current) {
      hasMountedRef.current = true;
      return;
    }

    const rafId = requestAnimationFrame(() => {
      ScrollTrigger.refresh();
    });

    if (
      typeof window !== 'undefined' &&
      !window.matchMedia('(prefers-reduced-motion: reduce)').matches &&
      gridRef.current
    ) {
      const items = gridRef.current.querySelectorAll<HTMLElement>('[data-motion-item]');
      if (items.length > 0) {
        gsap.fromTo(
          items,
          { y: 16, opacity: 0 },
          {
            y: 0,
            opacity: 1,
            duration: 0.42,
            stagger: 0.06,
            ease: 'power2.out',
            clearProps: 'transform,opacity',
            overwrite: 'auto',
          }
        );
      }
    }

    return () => cancelAnimationFrame(rafId);
  }, [selectedCategory, searchQuery]);

  const filteredProjects = useMemo(() => {
    const query = searchQuery.toLowerCase().trim();

    return initialProjects.filter((project) => {
      const matchesCategory =
        selectedCategory === 'All' ||
        project.category.toLowerCase() === selectedCategory.toLowerCase();

      const matchesQuery =
        !query ||
        project.title.toLowerCase().includes(query) ||
        project.summary.toLowerCase().includes(query) ||
        project.category.toLowerCase().includes(query) ||
        project.technologies.some((t) => t.toLowerCase().includes(query)) ||
        project.role.toLowerCase().includes(query);

      return matchesCategory && matchesQuery;
    });
  }, [initialProjects, selectedCategory, searchQuery]);

  const isUnfiltered = selectedCategory === 'All' && !searchQuery.trim();
  const showFlagship = isUnfiltered && filteredProjects.length > 1;
  const flagshipProject = showFlagship ? filteredProjects[0] : null;
  const gridProjects = showFlagship ? filteredProjects.slice(1) : filteredProjects;

  const resetFilters = () => {
    setSelectedCategory('All');
    setSearchQuery('');
  };

  return (
    <div className="space-y-8 relative z-10">
      {/* Single-Row Consolidated Filter Toolbar */}
      <div
        data-motion="hero-actions"
        className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 pb-6 border-b border-border"
      >
        <div
          className="flex items-center gap-2 overflow-x-auto lg:flex-wrap py-1 scrollbar-none"
          role="group"
          aria-label="Filter projects by category"
        >
          <button
            type="button"
            aria-pressed={selectedCategory === 'All'}
            onClick={() => setSelectedCategory('All')}
            className={`text-xs px-3.5 min-h-11 sm:min-h-9 rounded-full font-mono transition-all shrink-0 border cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
              selectedCategory === 'All'
                ? 'bg-surface-raised text-accent border-accent/40 font-semibold shadow-2xs'
                : 'bg-surface text-muted border-border hover:text-foreground'
            }`}
          >
            All ({initialProjects.length})
          </button>

          {categories.map((cat) => {
            const count = initialProjects.filter(
              (p) => p.category.toLowerCase() === cat.toLowerCase()
            ).length;
            const isActive =
              selectedCategory.toLowerCase() === cat.toLowerCase();

            return (
              <button
                key={cat}
                type="button"
                aria-pressed={isActive}
                onClick={() => setSelectedCategory(cat)}
                className={`text-xs px-3.5 min-h-11 sm:min-h-9 rounded-full font-mono transition-all shrink-0 border cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                  isActive
                    ? 'bg-surface-raised text-accent border-accent/40 font-semibold shadow-2xs'
                    : 'bg-surface text-muted border-border hover:text-foreground'
                }`}
              >
                {cat} ({count})
              </button>
            );
          })}
        </div>

        {/* Search Bar */}
        <div className="relative w-full lg:w-72 shrink-0">
          <Search
            className="w-4 h-4 text-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="text"
            aria-label="Search projects by title, stack, or role"
            placeholder="Search project, stack, or role..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-11 py-2.5 min-h-11 text-base sm:text-sm rounded-xl bg-surface border border-border text-foreground placeholder:text-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:border-accent transition-colors"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Clear search query"
              className="absolute right-0.5 top-1/2 -translate-y-1/2 min-w-10 min-h-10 flex items-center justify-center text-muted hover:text-foreground cursor-pointer rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Results Count Row */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono text-muted px-0.5">
        <span>
          Showing {filteredProjects.length} of {initialProjects.length}{' '}
          {initialProjects.length === 1 ? 'project' : 'projects'}
        </span>
        {(selectedCategory !== 'All' || searchQuery.trim() !== '') && (
          <button
            type="button"
            onClick={resetFilters}
            className="text-accent font-semibold hover:underline cursor-pointer min-h-8 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent rounded-sm"
          >
            Reset filters
          </button>
        )}
      </div>

      {/* Projects Editorial Showcase */}
      {filteredProjects.length > 0 ? (
        <div
          ref={gridRef}
          data-motion="scroll-stagger"
          className="space-y-10 lg:space-y-12"
        >
          {flagshipProject && (
            <div data-motion-item>
              <ProjectCard
                project={flagshipProject}
                index={0}
                featuredLayout={true}
              />
            </div>
          )}

          {filteredProjects.length === 1 && !flagshipProject ? (
            <div data-motion-item>
              <ProjectCard
                project={filteredProjects[0]}
                index={0}
                featuredLayout={true}
              />
            </div>
          ) : (
            gridProjects.length > 0 && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-8 lg:gap-10">
                {gridProjects.map((project, idx) => (
                  <div key={project.slug} data-motion-item className="h-full">
                    <ProjectCard
                      project={project}
                      index={showFlagship ? idx + 1 : idx}
                      featuredLayout={false}
                    />
                  </div>
                ))}
              </div>
            )
          )}
        </div>
      ) : (
        <div className="text-center py-20 bg-surface border border-dashed border-border rounded-2xl p-8 space-y-3">
          <FolderGit2 className="w-10 h-10 text-muted mx-auto stroke-1" aria-hidden="true" />
          <h2 className="text-base font-semibold text-foreground">
            No projects matched your criteria
          </h2>
          <p className="text-sm text-muted max-w-sm mx-auto">
            Try adjusting your search query or selecting &ldquo;All&rdquo; to view the complete catalog.
          </p>
          <button
            type="button"
            onClick={resetFilters}
            className="inline-flex items-center justify-center min-h-11 px-5 mt-2 rounded-full border border-border bg-surface-raised text-xs font-mono text-accent font-semibold hover:border-accent/50 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            Reset all filters
          </button>
        </div>
      )}
    </div>
  );
}
