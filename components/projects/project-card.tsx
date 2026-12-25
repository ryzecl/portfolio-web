'use client';

import React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { ProjectItem } from '@/lib/types';
import { ArrowUpRight } from 'lucide-react';
import { Badge } from '@/components/ui/badge';

interface ProjectCardProps {
  project: ProjectItem;
  index: number;
  featuredLayout?: boolean;
}

export function ProjectCard({
  project,
  index,
  featuredLayout = false,
}: ProjectCardProps) {
  const hasCoverImage = Boolean(project.coverImage && project.coverImage.trim() !== '');
  const coverSrc = hasCoverImage ? project.coverImage! : '/images/project-placeholder.png';
  const yearText = project.year || '2026';
  const projectIndex = String(index + 1).padStart(2, '0');
  const maxTags = featuredLayout ? 5 : 4;
  const visibleTechs = (project.technologies || []).slice(0, maxTags);
  const overflowCount = Math.max(0, (project.technologies || []).length - maxTags);

  if (featuredLayout) {
    return (
      <article>
        <Link
          href={`/projects/${project.slug}`}
          className="group grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10 items-center p-4 sm:p-6 rounded-3xl bg-surface border border-border hover:border-accent/50 transition-all duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        >
          {/* Media (7 cols) */}
          <div className="lg:col-span-7 relative aspect-16/10 w-full rounded-2xl border border-border/80 bg-surface-raised overflow-hidden">
            <Image
              src={coverSrc}
              alt={project.visual?.alt || `${project.title} Preview`}
              fill
              className="object-cover object-center transition-transform duration-500 ease-out group-hover:scale-[1.03]"
              sizes="(max-width: 1024px) 100vw, 760px"
              priority
            />
          </div>

          {/* Editorial Metadata (5 cols) */}
          <div className="lg:col-span-5 flex flex-col justify-center space-y-4 px-1 sm:px-0">
            <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-muted">
              <span className="text-accent font-bold">{projectIndex}</span>
              <span className="text-border">/</span>
              <span className="uppercase tracking-wider">{project.category}</span>
              <span className="text-border">/</span>
              <span>{yearText}</span>
              {project.status && (
                <Badge
                  variant={project.status === 'Completed' ? 'success' : 'accent'}
                  className="ml-1"
                >
                  {project.status}
                </Badge>
              )}
            </div>

            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground group-hover:text-accent transition-colors leading-tight">
              {project.title}
            </h2>

            <p className="text-sm sm:text-base text-muted leading-relaxed">
              {project.summary}
            </p>

            {project.role && (
              <p className="text-xs font-mono text-muted uppercase tracking-wider">
                Role: <span className="text-foreground font-medium normal-case tracking-normal">{project.role}</span>
              </p>
            )}

            {visibleTechs.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {visibleTechs.map((tech) => (
                  <span
                    key={tech}
                    className="text-[11px] font-mono px-2.5 py-0.5 rounded-md bg-surface-raised border border-border/80 text-foreground/85"
                  >
                    {tech}
                  </span>
                ))}
                {overflowCount > 0 && (
                  <span className="text-[11px] font-mono px-2 py-0.5 rounded-md bg-surface-raised border border-border/80 text-muted">
                    +{overflowCount}
                  </span>
                )}
              </div>
            )}

            <div className="pt-2 inline-flex items-center gap-2 text-sm font-semibold text-foreground group-hover:text-accent transition-colors">
              <span>Read case study</span>
              <ArrowUpRight
                className="w-4 h-4 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                aria-hidden="true"
              />
            </div>
          </div>
        </Link>
      </article>
    );
  }

  return (
    <article className="h-full">
      <Link
        href={`/projects/${project.slug}`}
        className="group flex flex-col space-y-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent rounded-2xl h-full"
      >
        {/* Image Preview Container */}
        <div className="relative aspect-16/10 w-full rounded-2xl border border-border/80 bg-surface-raised overflow-hidden shadow-xs transition-all duration-300 group-hover:border-accent/40 group-hover:shadow-md">
          <Image
            src={coverSrc}
            alt={project.visual?.alt || `${project.title} Preview`}
            fill
            className="object-cover object-center transition-transform duration-500 ease-out group-hover:scale-[1.03]"
            sizes="(max-width: 768px) 100vw, 600px"
            priority={index < 2}
          />

          <div
            className="absolute bottom-4 right-4 w-11 h-11 rounded-full bg-foreground text-background flex items-center justify-center shadow-lg transition-all duration-300 group-hover:scale-105 group-hover:bg-accent-strong group-hover:text-white"
            aria-hidden="true"
          >
            <ArrowUpRight className="w-5 h-5 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
          </div>
        </div>

        {/* Metadata Below Image */}
        <div className="flex flex-col flex-1 space-y-2 px-0.5">
          <div className="flex items-center justify-between gap-3">
            <span className="text-xs font-mono text-muted uppercase tracking-wider truncate">
              <span className="text-accent font-bold">{projectIndex}</span>
              <span className="text-border mx-1.5">/</span>
              {project.category}
            </span>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-mono border border-border bg-surface-raised text-muted font-medium shrink-0">
              {yearText}
            </span>
          </div>

          <h3 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground group-hover:text-accent transition-colors">
            {project.title}
          </h3>

          {project.summary && (
            <p className="text-sm text-muted leading-relaxed line-clamp-2">
              {project.summary}
            </p>
          )}

          {visibleTechs.length > 0 && (
            <div className="flex flex-wrap gap-1.5 pt-1 mt-auto">
              {visibleTechs.map((tech) => (
                <span
                  key={tech}
                  className="text-[11px] font-mono px-2 py-0.5 rounded-md bg-surface-raised border border-border/80 text-muted"
                >
                  {tech}
                </span>
              ))}
              {overflowCount > 0 && (
                <span className="text-[11px] font-mono px-2 py-0.5 rounded-md bg-surface-raised border border-border/80 text-muted">
                  +{overflowCount}
                </span>
              )}
            </div>
          )}
        </div>
      </Link>
    </article>
  );
}
