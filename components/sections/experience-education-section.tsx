'use client';

import React, { useState, useEffect, useMemo, useRef } from 'react';
import { ExperienceItem, EducationItem } from '@/lib/types';
import { formatExperienceDate, parseExperienceTimestamp } from '@/lib/utils';
import { Plus, Minus, ArrowUpRight, Award, GitBranch } from 'lucide-react';
import { FormattedPoint } from '@/components/ui/dynamic-point-list';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

if (typeof window !== 'undefined') {
  gsap.registerPlugin(ScrollTrigger);
}

interface ExperienceEducationSectionProps {
  experiences: ExperienceItem[];
  education: EducationItem[];
}

interface GroupedExperience {
  key: string;
  organization: string;
  industry: string;
  url: string;
  isCurrent: boolean;
  dateRange: string;
  roles: ExperienceItem[];
}

function normalizeOrganizationKey(val?: string | null): string {
  return (val || '').trim().toLowerCase().replace(/\s+/g, ' ');
}

function getRoleStartRaw(exp: ExperienceItem): string {
  return exp.startDate || (exp as any).start_date || '';
}

function getRoleEndRaw(exp: ExperienceItem): string {
  return exp.endDate || (exp as any).end_date || '';
}

function getRoleIsCurrent(exp: ExperienceItem): boolean {
  const rawEnd = getRoleEndRaw(exp);
  return Boolean(
    exp.current ??
      ((exp as any).is_current || !rawEnd || rawEnd.trim().toLowerCase() === 'present')
  );
}

function formatRoleDateRange(exp: ExperienceItem): string {
  const startFormatted = formatExperienceDate(getRoleStartRaw(exp));
  const isCurrent = getRoleIsCurrent(exp);
  const endFormatted = isCurrent ? 'Present' : formatExperienceDate(getRoleEndRaw(exp));
  return startFormatted ? `${startFormatted} - ${endFormatted}` : endFormatted;
}

function groupExperiencesByCompany(experiences: ExperienceItem[]): GroupedExperience[] {
  const groupMap = new Map<string, { organization: string; items: ExperienceItem[] }>();

  experiences.forEach((exp, idx) => {
    const normKey = normalizeOrganizationKey(exp.organization);
    const mapKey = normKey || `__single_${idx}`;
    const existing = groupMap.get(mapKey);
    if (existing) {
      existing.items.push(exp);
    } else {
      groupMap.set(mapKey, {
        organization: (exp.organization || '').trim(),
        items: [exp],
      });
    }
  });

  return Array.from(groupMap.entries()).map(([key, bucket]) => {
    // Sort roles inside the same company: active role first, then newest start date first
    const sortedRoles = [...bucket.items].sort((a, b) => {
      const aCurrent = getRoleIsCurrent(a);
      const bCurrent = getRoleIsCurrent(b);
      if (aCurrent !== bCurrent) return aCurrent ? -1 : 1;

      const aStart = parseExperienceTimestamp(getRoleStartRaw(a));
      const bStart = parseExperienceTimestamp(getRoleStartRaw(b));
      if (aStart !== bStart) return bStart - aStart;

      const aEnd = parseExperienceTimestamp(getRoleEndRaw(a));
      const bEnd = parseExperienceTimestamp(getRoleEndRaw(b));
      return bEnd - aEnd;
    });

    const latestRole = sortedRoles[0];
    const isGroupCurrent = sortedRoles.some((r) => getRoleIsCurrent(r));

    // Cumulative start = earliest valid start date across all roles in this company
    let earliestStartRaw = getRoleStartRaw(sortedRoles[sortedRoles.length - 1]);
    let earliestTs = parseExperienceTimestamp(earliestStartRaw);
    for (const r of sortedRoles) {
      const raw = getRoleStartRaw(r);
      const ts = parseExperienceTimestamp(raw);
      if (ts > 0 && (earliestTs === 0 || ts < earliestTs)) {
        earliestTs = ts;
        earliestStartRaw = raw;
      }
    }

    // Cumulative end = Present if any role is active, otherwise latest valid end date
    let latestEndRaw = getRoleEndRaw(latestRole);
    if (!isGroupCurrent) {
      let latestTs = parseExperienceTimestamp(latestEndRaw);
      for (const r of sortedRoles) {
        const raw = getRoleEndRaw(r);
        const ts = parseExperienceTimestamp(raw);
        if (ts > latestTs) {
          latestTs = ts;
          latestEndRaw = raw;
        }
      }
    }

    const startFormatted = formatExperienceDate(earliestStartRaw);
    const endFormatted = isGroupCurrent ? 'Present' : formatExperienceDate(latestEndRaw);
    const cumulativeRange = startFormatted ? `${startFormatted} - ${endFormatted}` : endFormatted;

    const industry =
      latestRole.industry ||
      latestRole.type ||
      sortedRoles.find((r) => r.industry || r.type)?.industry ||
      sortedRoles.find((r) => r.industry || r.type)?.type ||
      '';

    const url =
      latestRole.url ||
      sortedRoles.find((r) => r.url && r.url.trim() !== '')?.url ||
      '';

    return {
      key,
      organization: latestRole.organization?.trim() || bucket.organization,
      industry,
      url,
      isCurrent: isGroupCurrent,
      dateRange: cumulativeRange,
      roles: sortedRoles,
    };
  });
}

export function ExperienceEducationSection({
  experiences,
  education,
}: ExperienceEducationSectionProps) {
  const containerRef = useRef<HTMLElement>(null);
  const expBlockRef = useRef<HTMLDivElement>(null);
  const eduBlockRef = useRef<HTMLDivElement>(null);

  // First item open by default (matching the reference design)
  const [openExp, setOpenExp] = useState<Record<number, boolean>>({ 0: true });
  const [openEdu, setOpenEdu] = useState<Record<number, boolean>>({ 0: true });

  const groupedExperiences = useMemo(
    () => groupExperiencesByCompany(experiences),
    [experiences]
  );

  const toggleExp = (index: number) => {
    setOpenExp((prev) => ({
      ...prev,
      [index]: !prev[index],
    }));
  };

  const toggleEdu = (index: number) => {
    setOpenEdu((prev) => ({
      ...prev,
      [index]: !prev[index],
    }));
  };

  // Recalculate ScrollTrigger positions when accordion items toggle
  useEffect(() => {
    if (typeof window === 'undefined') return;

    // Immediate refresh on state change
    ScrollTrigger.refresh();

    // The accordion transition in CSS takes 300ms (duration-300)
    // Refresh midway and after it fully completes
    const t1 = setTimeout(() => {
      ScrollTrigger.refresh();
    }, 150);

    const t2 = setTimeout(() => {
      ScrollTrigger.refresh();
    }, 350);

    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [openExp, openEdu]);

  // Dynamically observe layout height shifts of this section via ResizeObserver
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (!containerRef.current) return;

    let rafId: number | null = null;
    const observer = new ResizeObserver(() => {
      if (rafId !== null) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => {
        ScrollTrigger.refresh();
      });
    });

    observer.observe(containerRef.current);

    return () => {
      if (rafId !== null) cancelAnimationFrame(rafId);
      observer.disconnect();
    };
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const ctx = gsap.context(() => {
      // Reveal for Experiences block
      if (expBlockRef.current) {
        gsap.fromTo(
          expBlockRef.current,
          { y: 35, opacity: 0 },
          {
            y: 0,
            opacity: 1,
            duration: 0.8,
            ease: 'power3.out',
            scrollTrigger: {
              trigger: expBlockRef.current,
              start: 'top 85%',
              toggleActions: 'play none none reverse',
            },
          }
        );
      }

      // Reveal for Education block
      if (eduBlockRef.current) {
        gsap.fromTo(
          eduBlockRef.current,
          { y: 35, opacity: 0 },
          {
            y: 0,
            opacity: 1,
            duration: 0.8,
            ease: 'power3.out',
            scrollTrigger: {
              trigger: eduBlockRef.current,
              start: 'top 85%',
              toggleActions: 'play none none reverse',
            },
          }
        );
      }
    }, containerRef);

    return () => ctx.revert();
  }, []);

  return (
    <section
      ref={containerRef}
      id="experience-education"
      className="relative z-10 py-16 sm:py-24 lg:py-32 bg-transparent text-foreground overflow-hidden"
    >
      <div className="max-w-site mx-auto px-4 sm:px-6 lg:px-10 space-y-20 sm:space-y-28">
        {/* ==================== 1. EXPERIENCES ==================== */}
        <div ref={expBlockRef} id="experiences" className="space-y-8 sm:space-y-12">
          {/* Header */}
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-accent" />
              <span className="text-xs font-mono uppercase tracking-widest text-muted font-medium">
                Career &amp; Practical Journey
              </span>
            </div>
            <h2 className="text-3xl sm:text-4xl lg:text-5xl font-black tracking-tight text-foreground">
              Experiences
            </h2>
          </div>

          {/* Accordion List */}
          <div className="border-t border-border divide-y divide-border">
            {groupedExperiences.map((group, index) => {
              const isOpen = !!openExp[index];
              const isMultiRole = group.roles.length > 1;
              const primaryRole = group.roles[0];
              const previousRoles = group.roles.slice(1);
              const formattedUrl = group.url
                ? group.url.startsWith('http')
                  ? group.url
                  : `https://${group.url}`
                : '';

              return (
                <div key={group.key} className="transition-colors">
                  {/* Accordion Trigger Header */}
                  <button
                    type="button"
                    onClick={() => toggleExp(index)}
                    aria-expanded={isOpen}
                    aria-controls={`exp-content-${index}`}
                    className="w-full py-6 sm:py-8 flex items-start justify-between gap-4 text-left group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent rounded-sm cursor-pointer"
                  >
                    <div className="space-y-1.5 pr-2">
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                        <h3 className="text-xl sm:text-2xl md:text-3xl font-bold tracking-tight text-foreground group-hover:text-accent transition-colors">
                          {primaryRole.role}
                        </h3>
                        {isMultiRole && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-mono font-semibold bg-accent/10 text-accent-strong dark:text-blue-400 border border-accent/20">
                            <GitBranch className="w-3 h-3" aria-hidden="true" />
                            <span>{group.roles.length} Roles</span>
                          </span>
                        )}
                      </div>

                      <p className="text-xs sm:text-sm font-mono text-muted flex flex-wrap items-center gap-1.5">
                        <span>{group.dateRange}</span>
                        <span className="text-border">/</span>
                        <span className="text-foreground/85 font-medium">
                          {group.organization}
                        </span>
                        {group.industry && (
                          <span className="text-muted text-xs">
                            · {group.industry}
                          </span>
                        )}
                      </p>

                      {isMultiRole && !isOpen && previousRoles.length > 0 && (
                        <p className="text-[11px] font-mono text-muted pt-0.5">
                          Progressed from {previousRoles.map((r) => r.role).join(' · ')}
                        </p>
                      )}
                    </div>

                    {/* Plus / Minus Indicator Button */}
                    <div
                      className={`w-9 h-9 sm:w-10 sm:h-10 rounded-full border border-border flex items-center justify-center shrink-0 mt-1 transition-all duration-200 ${
                        isOpen
                          ? 'bg-foreground text-background border-foreground shadow-xs'
                          : 'bg-surface-raised text-muted group-hover:text-foreground group-hover:border-accent/50'
                      }`}
                      aria-hidden="true"
                    >
                      {isOpen ? (
                        <Minus className="w-4 h-4 sm:w-5 sm:h-5 transition-transform" />
                      ) : (
                        <Plus className="w-4 h-4 sm:w-5 sm:h-5 transition-transform group-hover:rotate-90 duration-200" />
                      )}
                    </div>
                  </button>

                  {/* Expandable Accordion Content */}
                  <div
                    id={`exp-content-${index}`}
                    className={`grid transition-all duration-300 ease-in-out ${
                      isOpen
                        ? 'grid-rows-[1fr] opacity-100 pb-6 sm:pb-8'
                        : 'grid-rows-[0fr] opacity-0 pb-0'
                    }`}
                  >
                    <div className="overflow-hidden space-y-5">
                      {!isMultiRole ? (
                        /* Single-Role View (Clean & Direct) */
                        <div className="space-y-4">
                          {primaryRole.summary && (
                            <p className="text-sm sm:text-base text-foreground/80 leading-relaxed max-w-3xl text-pretty">
                              {primaryRole.summary}
                            </p>
                          )}

                          {primaryRole.responsibilities && primaryRole.responsibilities.length > 0 && (
                            <div className="space-y-2 pt-1">
                              <span className="text-[11px] font-mono uppercase tracking-wider text-muted font-semibold block">
                                Key Focus &amp; Responsibilities:
                              </span>
                              <ul className="space-y-2 text-xs sm:text-sm text-foreground/90 max-w-3xl">
                                {primaryRole.responsibilities.map((resp, rIdx) => (
                                  <li key={rIdx} className="flex items-start gap-2.5">
                                    <span className="w-1.5 h-1.5 rounded-full bg-accent mt-2 shrink-0" />
                                    <FormattedPoint text={resp} className="leading-relaxed" />
                                  </li>
                                ))}
                              </ul>
                            </div>
                          )}

                          {(Boolean(primaryRole.technologies?.length) || Boolean(formattedUrl)) && (
                            <div className="flex flex-wrap items-center gap-2 pt-2">
                              {primaryRole.technologies?.map((tech) => (
                                <span
                                  key={tech}
                                  className="px-2.5 py-1 rounded-md bg-surface-raised border border-border text-[11px] font-mono font-medium text-muted"
                                >
                                  {tech}
                                </span>
                              ))}
                              {formattedUrl && (
                                <a
                                  href={formattedUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 py-1 text-xs font-mono font-semibold text-accent-strong dark:text-blue-400 hover:underline ml-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent rounded-sm"
                                >
                                  <span>Visit {group.organization}</span>
                                  <ArrowUpRight className="w-3.5 h-3.5" />
                                </a>
                              )}
                            </div>
                          )}
                        </div>
                      ) : (
                        /* Multi-Role Progression Stepper View (Same Company) */
                        <div className="pt-1 space-y-4">
                          <div>
                            {group.roles.map((roleItem, roleIdx) => {
                              const isLatestNode = roleIdx === 0;
                              const isLastNode = roleIdx === group.roles.length - 1;
                              const roleIsCurrent = getRoleIsCurrent(roleItem);
                              const roleDateRange = formatRoleDateRange(roleItem);

                              return (
                                <div
                                  key={`${roleItem.role}-${roleIdx}`}
                                  className={`relative pl-6 sm:pl-8 ${
                                    isLastNode ? 'pb-1' : 'pb-8'
                                  }`}
                                >
                                  {/* Vertical Stepper Line */}
                                  {!isLastNode && (
                                    <span
                                      className="absolute left-[6px] top-3.5 bottom-0 w-px bg-border"
                                      aria-hidden="true"
                                    />
                                  )}

                                  {/* Timeline Node Dot */}
                                  <span
                                    className={`absolute top-1.5 rounded-full ${
                                      isLatestNode
                                        ? 'left-0 w-3.5 h-3.5 bg-accent/15 border-2 border-accent dark:border-blue-400'
                                        : 'left-[2px] w-2.5 h-2.5 bg-surface-raised border-2 border-muted-dark'
                                    }`}
                                    aria-hidden="true"
                                  />

                                  <div className="space-y-3">
                                    {/* Role Title & Individual Period */}
                                    <div className="space-y-0.5">
                                      <div className="flex flex-wrap items-center gap-2">
                                        <h4 className="text-base sm:text-lg font-bold text-foreground tracking-tight">
                                          {roleItem.role}
                                        </h4>
                                        {roleIsCurrent && (
                                          <span className="px-2 py-0.5 rounded-md text-[10px] font-mono font-semibold uppercase tracking-wider bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/20">
                                            Current
                                          </span>
                                        )}
                                      </div>
                                      <p className="text-xs font-mono text-muted">
                                        {roleDateRange}
                                      </p>
                                    </div>

                                    {/* Role Summary */}
                                    {roleItem.summary && (
                                      <p className="text-sm sm:text-base text-foreground/80 leading-relaxed max-w-3xl text-pretty">
                                        {roleItem.summary}
                                      </p>
                                    )}

                                    {/* Role-Specific Responsibilities */}
                                    {roleItem.responsibilities &&
                                      roleItem.responsibilities.length > 0 && (
                                        <div className="space-y-2 pt-0.5">
                                          <span className="text-[11px] font-mono uppercase tracking-wider text-muted font-semibold block">
                                            Key Focus &amp; Responsibilities:
                                          </span>
                                          <ul className="space-y-2 text-xs sm:text-sm text-foreground/90 max-w-3xl">
                                            {roleItem.responsibilities.map((resp, rIdx) => (
                                              <li key={rIdx} className="flex items-start gap-2.5">
                                                <span className="w-1.5 h-1.5 rounded-full bg-accent mt-2 shrink-0" />
                                                <FormattedPoint
                                                  text={resp}
                                                  className="leading-relaxed"
                                                />
                                              </li>
                                            ))}
                                          </ul>
                                        </div>
                                      )}

                                    {/* Role-Specific Tech Stack */}
                                    {roleItem.technologies && roleItem.technologies.length > 0 && (
                                      <div className="flex flex-wrap items-center gap-2 pt-1">
                                        {roleItem.technologies.map((tech) => (
                                          <span
                                            key={tech}
                                            className="px-2.5 py-1 rounded-md bg-surface-raised border border-border text-[11px] font-mono font-medium text-muted"
                                          >
                                            {tech}
                                          </span>
                                        ))}
                                      </div>
                                    )}
                                  </div>
                                </div>
                              );
                            })}
                          </div>

                          {/* Company Link (Shown Once Below Stepper) */}
                          {formattedUrl && (
                            <div className="pl-6 sm:pl-8 pt-2 border-t border-border/50">
                              <a
                                href={formattedUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 py-1 text-xs font-mono font-semibold text-accent-strong dark:text-blue-400 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent rounded-sm"
                              >
                                <span>Visit {group.organization}</span>
                                <ArrowUpRight className="w-3.5 h-3.5" />
                              </a>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* ==================== 2. EDUCATION ==================== */}
        <div ref={eduBlockRef} id="education" className="space-y-8 sm:space-y-12">
          {/* Header */}
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-accent" />
              <span className="text-xs font-mono uppercase tracking-widest text-muted font-medium">
                Academic Background
              </span>
            </div>
            <h2 className="text-3xl sm:text-4xl lg:text-5xl font-black tracking-tight text-foreground">
              Education
            </h2>
          </div>

          {/* Accordion List */}
          <div className="border-t border-border divide-y divide-border">
            {education.map((edu, index) => {
              const isOpen = !!openEdu[index];
              const rawStart = edu.startDate || (edu as any).start_date;
              const rawEnd = edu.endDate || (edu as any).end_date;
              const isCurrent = edu.current ?? ((edu as any).is_current || !rawEnd);
              const startFormatted = formatExperienceDate(rawStart);
              const endFormatted = isCurrent || !rawEnd ? 'Present' : formatExperienceDate(rawEnd);
              const dateRange = startFormatted ? `${startFormatted} - ${endFormatted}` : endFormatted;
              const baseMajor = edu.major || (edu as any).role || 'Program Studi';
              const programDegree = edu.program && edu.program !== baseMajor ? edu.program : '';
              const instName = edu.institution || (edu as any).organization || 'Institusi';
              const descriptionText = edu.description || edu.note;
              const achievementsList = edu.achievements || (edu as any).highlights || [];

              return (
                <div key={index} className="transition-colors">
                  {/* Accordion Trigger Header */}
                  <button
                    type="button"
                    onClick={() => toggleEdu(index)}
                    aria-expanded={isOpen}
                    aria-controls={`edu-content-${index}`}
                    className="w-full py-6 sm:py-8 flex items-start justify-between gap-4 text-left group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent rounded-sm cursor-pointer"
                  >
                    <div className="space-y-1.5 pr-2">
                      <h3 className="text-xl sm:text-2xl md:text-3xl font-bold tracking-tight text-foreground group-hover:text-accent transition-colors">
                        {baseMajor}
                      </h3>
                      <p className="text-xs sm:text-sm font-mono text-muted flex flex-wrap items-center gap-1.5">
                        <span>{dateRange}</span>
                        <span className="text-border">/</span>
                        <span className="text-foreground/80 font-medium">
                          {instName}
                        </span>
                        {programDegree && (
                          <span className="text-muted/70 text-xs">
                            {programDegree}
                          </span>
                        )}
                      </p>
                    </div>

                    {/* Plus / Minus Indicator Button */}
                    <div
                      className={`w-9 h-9 sm:w-10 sm:h-10 rounded-full border border-border flex items-center justify-center shrink-0 mt-1 transition-all duration-200 ${
                        isOpen
                          ? 'bg-foreground text-background border-foreground shadow-xs'
                          : 'bg-surface-raised text-muted group-hover:text-foreground group-hover:border-accent/50'
                      }`}
                      aria-hidden="true"
                    >
                      {isOpen ? (
                        <Minus className="w-4 h-4 sm:w-5 sm:h-5 transition-transform" />
                      ) : (
                        <Plus className="w-4 h-4 sm:w-5 sm:h-5 transition-transform group-hover:rotate-90 duration-200" />
                      )}
                    </div>
                  </button>

                  {/* Expandable Accordion Content */}
                  <div
                    id={`edu-content-${index}`}
                    className={`grid transition-all duration-300 ease-in-out ${
                      isOpen
                        ? 'grid-rows-[1fr] opacity-100 pb-6 sm:pb-8'
                        : 'grid-rows-[0fr] opacity-0 pb-0'
                    }`}
                  >
                    <div className="overflow-hidden space-y-4">
                      {/* GPA Line (Matching Reference Screenshot) */}
                      {edu.gpa && (
                        <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-surface-raised border border-border text-xs sm:text-sm font-mono">
                          <span className="font-semibold text-foreground">GPA:</span>
                          <span className="text-accent font-bold">{edu.gpa}</span>
                        </div>
                      )}

                      {/* Note / Description */}
                      {descriptionText && (
                        <p className="text-sm sm:text-base text-foreground/80 leading-relaxed max-w-3xl text-pretty">
                          {descriptionText}
                        </p>
                      )}

                      {/* Achievements / Honors */}
                      {achievementsList && achievementsList.length > 0 && (
                        <div className="space-y-2 pt-1">
                          <span className="text-[11px] font-mono uppercase tracking-wider text-muted font-semibold block">
                            Key Distinctions &amp; Honors:
                          </span>
                          <ul className="space-y-2 text-xs sm:text-sm text-foreground/90 max-w-3xl">
                            {achievementsList.map((ach: string, aIdx: number) => (
                              <li key={aIdx} className="flex items-start gap-2.5">
                                <Award className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                                <FormattedPoint text={ach} className="leading-relaxed" />
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
