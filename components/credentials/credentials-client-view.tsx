'use client';

import React, { useEffect, useState, useMemo, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import {
  CertificateItem,
  EducationItem,
  ExperienceItem,
  SkillGroup,
  SiteData,
} from '@/lib/types';
import { PageBreadcrumb } from '@/components/ui/page-breadcrumb';
import { PageMotionScope, ReadingProgressBar } from '@/components/ui/page-motion';
import { Button } from '@/components/ui/button';
import { CertificateCard } from '@/components/credentials/certificate-card';
import { TechStackCatalog } from '@/components/credentials/tech-stack-catalog';
import { CredentialDialog } from '@/components/credentials/credential-dialog';
import { FormattedPoint } from '@/components/ui/dynamic-point-list';
import { ContactCta } from '@/components/sections/contact-cta';
import { formatExperienceDate, cn } from '@/lib/utils';
import {
  Award,
  Search,
  Cpu,
  Briefcase,
  GraduationCap,
  FileText,
  ArrowUpRight,
  ChevronDown,
  Mail,
  X,
} from 'lucide-react';
import { GithubIcon, LinkedinIcon } from '@/components/ui/icons';

if (typeof window !== 'undefined') {
  gsap.registerPlugin(ScrollTrigger);
}

interface CredentialsClientViewProps {
  site: SiteData;
  allCertificates: CertificateItem[];
  allSkillGroups: SkillGroup[];
  experiences: ExperienceItem[];
  educations: EducationItem[];
  certCategories: string[];
}

type SectionId =
  | 'resume-experience'
  | 'resume-education'
  | 'resume-stack'
  | 'resume-certifications';

function normalizeUrl(raw?: string): string {
  const trimmed = raw?.trim() || '';
  if (!trimmed) return '';
  return /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
}

function splitGpa(gpa?: string): { value: string; scale: string } | null {
  if (!gpa) return null;
  const trimmed = gpa.trim();
  if (!trimmed) return null;
  const parts = trimmed.split('/');
  if (parts.length === 2) {
    return {
      value: parts[0].trim(),
      scale: `/ ${parts[1].trim()}`,
    };
  }
  return { value: trimmed, scale: '' };
}

export function CredentialsClientView({
  site,
  allCertificates,
  allSkillGroups,
  experiences,
  educations,
  certCategories,
}: CredentialsClientViewProps) {
  const totalTechCount = useMemo(
    () => allSkillGroups.reduce((acc, g) => acc + g.technologies.length, 0),
    [allSkillGroups]
  );

  const [activeSection, setActiveSection] = useState<SectionId>('resume-experience');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedCert, setSelectedCert] = useState<CertificateItem | null>(null);
  const [openExp, setOpenExp] = useState<Record<number, boolean>>({});
  const [openEdu, setOpenEdu] = useState<Record<number, boolean>>({});
  const [showAllCerts, setShowAllCerts] = useState(false);

  const toggleExp = (index: number) => {
    setOpenExp((prev) => ({ ...prev, [index]: !prev[index] }));
  };

  const toggleEdu = (index: number) => {
    setOpenEdu((prev) => ({ ...prev, [index]: !prev[index] }));
  };

  const certListRef = useRef<HTMLDivElement>(null);
  const hasMountedCertRef = useRef(false);

  const navItems: Array<{
    id: SectionId;
    num: string;
    label: string;
    count: number;
  }> = useMemo(
    () => [
      { id: 'resume-experience', num: '01', label: 'Experience', count: experiences.length },
      { id: 'resume-education', num: '02', label: 'Education', count: educations.length },
      { id: 'resume-stack', num: '03', label: 'Technical Stack', count: totalTechCount },
      { id: 'resume-certifications', num: '04', label: 'Certifications', count: allCertificates.length },
    ],
    [experiences.length, educations.length, totalTechCount, allCertificates.length]
  );

  // Scroll-spy for sticky index rail and mobile jump strip
  useEffect(() => {
    if (typeof window === 'undefined' || typeof IntersectionObserver === 'undefined') return;

    const sectionIds: SectionId[] = [
      'resume-experience',
      'resume-education',
      'resume-stack',
      'resume-certifications',
    ];

    const elements = sectionIds
      .map((id) => document.getElementById(id))
      .filter((el): el is HTMLElement => Boolean(el));

    if (elements.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((entry) => entry.isIntersecting);
        if (visible.length === 0) return;
        const topmost = visible.sort(
          (a, b) => a.boundingClientRect.top - b.boundingClientRect.top
        )[0];
        if (topmost?.target?.id) {
          setActiveSection(topmost.target.id as SectionId);
        }
      },
      {
        rootMargin: '-20% 0px -65% 0px',
        threshold: 0,
      }
    );

    elements.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, []);

  // Animate certificate filter updates and refresh ScrollTrigger for footer CTA
  useEffect(() => {
    if (!hasMountedCertRef.current) {
      hasMountedCertRef.current = true;
      return;
    }

    const rafId = requestAnimationFrame(() => {
      ScrollTrigger.refresh();
    });

    if (
      typeof window !== 'undefined' &&
      !window.matchMedia('(prefers-reduced-motion: reduce)').matches &&
      certListRef.current
    ) {
      const items = certListRef.current.querySelectorAll<HTMLElement>('[data-cert-item]');
      if (items.length > 0) {
        gsap.fromTo(
          items,
          { y: 12, opacity: 0 },
          {
            y: 0,
            opacity: 1,
            duration: 0.35,
            stagger: 0.035,
            ease: 'power2.out',
            clearProps: 'transform,opacity',
            overwrite: 'auto',
          }
        );
      }
    }

    return () => cancelAnimationFrame(rafId);
  }, [selectedCategory, searchQuery]);

  // Keep ScrollTrigger synced after expandable sections or certificate list change height
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const rafId = requestAnimationFrame(() => ScrollTrigger.refresh());
    const timer = window.setTimeout(() => ScrollTrigger.refresh(), 320);
    return () => {
      cancelAnimationFrame(rafId);
      window.clearTimeout(timer);
    };
  }, [openExp, openEdu, showAllCerts]);

  const primaryExp = experiences.find((e) => e.current) || experiences[0];
  const primaryEdu = educations[0];

  const normalizedQuery = searchQuery.toLowerCase().trim();

  const filteredCertificates = useMemo(() => {
    return allCertificates.filter((cert) => {
      const matchesCategory =
        selectedCategory === 'All' || cert.category === selectedCategory;
      const matchesSearch =
        !normalizedQuery ||
        cert.title.toLowerCase().includes(normalizedQuery) ||
        cert.issuer.toLowerCase().includes(normalizedQuery) ||
        cert.category.toLowerCase().includes(normalizedQuery) ||
        cert.skills.some((s) => s.toLowerCase().includes(normalizedQuery));
      return matchesCategory && matchesSearch;
    });
  }, [allCertificates, selectedCategory, normalizedQuery]);

  const isCertUnfiltered = selectedCategory === 'All' && !normalizedQuery;
  const featuredCerts = useMemo(() => {
    if (!isCertUnfiltered) return [];
    return filteredCertificates.filter((c) => c.featured).slice(0, 2);
  }, [filteredCertificates, isCertUnfiltered]);

  const remainingCerts = useMemo(() => {
    if (!isCertUnfiltered || featuredCerts.length === 0) return filteredCertificates;
    const featuredIds = new Set(featuredCerts.map((c) => c.id));
    return filteredCertificates.filter((c) => !featuredIds.has(c.id));
  }, [filteredCertificates, featuredCerts, isCertUnfiltered]);

  const INITIAL_VISIBLE_CERTS = 4;
  const hasMoreCerts = isCertUnfiltered && remainingCerts.length > INITIAL_VISIBLE_CERTS;
  const visibleRemainingCerts =
    isCertUnfiltered && !showAllCerts
      ? remainingCerts.slice(0, INITIAL_VISIBLE_CERTS)
      : remainingCerts;

  const resetCertFilters = () => {
    setSelectedCategory('All');
    setSearchQuery('');
  };

  return (
    <>
      <ReadingProgressBar />
      <PageMotionScope className="relative min-h-screen pt-24 sm:pt-36 bg-transparent text-foreground overflow-x-clip">
        <div className="max-w-site mx-auto px-4 sm:px-6 lg:px-10 pb-12 sm:pb-16 w-full relative z-10">
          <div data-motion="breadcrumb">
            <PageBreadcrumb
              items={[
                { label: 'Home', href: '/' },
                { label: 'Resume' },
              ]}
              rightElement={
                <span className="font-mono text-xs text-muted uppercase tracking-wider">
                  {site.identity.location} · {site.identity.statusLabel}
                </span>
              }
            />
          </div>

          {/* Compact Editorial Header */}
          <header className="flex flex-col md:flex-row md:items-end md:justify-between gap-6 mb-8 sm:mb-10">
            <div className="space-y-3 max-w-3xl">
              <h1
                data-motion="hero-line"
                className="text-3xl sm:text-5xl lg:text-6xl font-black tracking-tight text-foreground text-balance"
              >
                Resume
              </h1>
              <p
                data-motion="hero-line"
                className="text-sm font-mono text-muted"
              >
                {site.identity.name} · {site.identity.title}
              </p>
              <p
                data-motion="hero-line"
                className="text-base sm:text-lg text-muted leading-relaxed"
              >
                {site.hero.description}
              </p>
            </div>

            <div
              data-motion="hero-actions"
              className="flex flex-wrap items-center gap-3 shrink-0"
            >
              {site.contact.cv && (
                <Button
                  href={site.contact.cv}
                  external
                  variant="primary"
                  size="md"
                  className="min-h-11"
                >
                  <FileText className="w-4 h-4" aria-hidden="true" />
                  <span>Download CV (PDF)</span>
                </Button>
              )}
              <Button
                href="/contact"
                variant="secondary"
                size="md"
                className="min-h-11"
              >
                <span>Get in Touch</span>
                <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
              </Button>
            </div>
          </header>

          {/* At-a-Glance Resume Snapshot (2x2 on mobile) */}
          <div
            data-motion="hero-actions"
            className="grid grid-cols-2 lg:grid-cols-4 gap-px bg-border rounded-2xl border border-border overflow-hidden mb-6 sm:mb-10"
          >
            <div className="bg-surface p-3.5 sm:p-5 space-y-1">
              <span className="text-[10px] sm:text-[11px] font-mono uppercase tracking-wider text-muted block">
                Current Role
              </span>
              <p className="text-xs sm:text-sm font-bold text-foreground leading-snug">
                {primaryExp?.role || site.about?.currentRole?.role || 'Full-Stack Developer'}
              </p>
              {(primaryExp?.organization || site.about?.currentRole?.organization) && (
                <p className="text-[11px] sm:text-xs text-muted truncate">
                  {primaryExp?.organization || site.about?.currentRole?.organization}
                </p>
              )}
            </div>

            <div className="bg-surface p-3.5 sm:p-5 space-y-1">
              <span className="text-[10px] sm:text-[11px] font-mono uppercase tracking-wider text-muted block">
                Education
              </span>
              <p className="text-xs sm:text-sm font-bold text-foreground leading-snug">
                {primaryEdu?.institution || 'Information Systems'}
              </p>
              <p className="text-[11px] sm:text-xs font-mono text-accent">
                {primaryEdu?.gpa
                  ? `GPA ${primaryEdu.gpa}`
                  : primaryEdu?.major || primaryEdu?.program || ''}
              </p>
            </div>

            <div className="bg-surface p-3.5 sm:p-5 space-y-1">
              <span className="text-[10px] sm:text-[11px] font-mono uppercase tracking-wider text-muted block">
                Location
              </span>
              <p className="text-xs sm:text-sm font-bold text-foreground leading-snug">
                {site.identity.location}
              </p>
              <p className="text-[11px] sm:text-xs text-muted">Remote / Hybrid</p>
            </div>

            <div className="bg-surface p-3.5 sm:p-5 space-y-1">
              <span className="text-[10px] sm:text-[11px] font-mono uppercase tracking-wider text-muted block">
                Availability
              </span>
              <p className="text-xs sm:text-sm font-bold text-foreground leading-snug flex items-center gap-1.5">
                <span
                  className="inline-block w-2 h-2 rounded-full bg-accent shrink-0"
                  aria-hidden="true"
                />
                <span>{site.identity.statusLabel}</span>
              </p>
              <p className="text-[11px] sm:text-xs font-mono text-muted">UTC+7 · WIB</p>
            </div>
          </div>

          {/* Mobile Section Jump Strip */}
          <nav
            aria-label="Resume sections"
            className="lg:hidden mb-8 flex items-center gap-2 overflow-x-auto py-1 scrollbar-none"
          >
            {navItems.map((item) => {
              const isActive = activeSection === item.id;
              return (
                <a
                  key={item.id}
                  href={`#${item.id}`}
                  className={cn(
                    'min-h-11 px-3.5 rounded-full border text-xs font-medium shrink-0 inline-flex items-center gap-1.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent',
                    isActive
                      ? 'bg-surface-raised border-accent/50 text-foreground font-semibold'
                      : 'bg-surface border-border text-muted hover:text-foreground'
                  )}
                >
                  <span className="font-mono text-accent font-bold">{item.num}</span>
                  <span>{item.label}</span>
                </a>
              );
            })}
          </nav>

          {/* 2-Column Editorial Resume Body */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
            {/* Desktop Sticky Index Rail (3 cols) */}
            <aside className="hidden lg:block lg:col-span-3 lg:sticky lg:top-28">
              <div data-motion="scroll-block" className="space-y-8">
                <nav aria-label="On this page" className="space-y-3">
                  <span className="text-[11px] font-mono uppercase tracking-wider text-muted font-semibold block">
                    On This Page
                  </span>
                  <ul className="space-y-1">
                    {navItems.map((item) => {
                      const isActive = activeSection === item.id;
                      return (
                        <li key={item.id}>
                          <a
                            href={`#${item.id}`}
                            className={cn(
                              'flex items-center justify-between gap-2 pl-3.5 py-2 border-l-2 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent rounded-r-md',
                              isActive
                                ? 'border-accent text-foreground font-semibold'
                                : 'border-border/70 text-muted hover:text-foreground hover:border-border'
                            )}
                          >
                            <span className="flex items-center gap-2">
                              <span
                                className={cn(
                                  'font-mono text-xs',
                                  isActive ? 'text-accent font-bold' : 'text-muted'
                                )}
                              >
                                {item.num}
                              </span>
                              <span>{item.label}</span>
                            </span>
                            <span className="font-mono text-xs text-muted">
                              {item.count}
                            </span>
                          </a>
                        </li>
                      );
                    })}
                  </ul>
                </nav>

                {/* Quick External & CV Links */}
                <div className="pt-6 border-t border-border/80 space-y-2.5">
                  <span className="text-[11px] font-mono uppercase tracking-wider text-muted font-semibold block">
                    Quick Links
                  </span>
                  <div className="flex flex-col space-y-1">
                    {site.contact.cv && (
                      <a
                        href={site.contact.cv}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center justify-between min-h-9 text-xs font-medium text-foreground hover:text-accent transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent rounded-sm"
                      >
                        <span className="inline-flex items-center gap-2">
                          <FileText className="w-3.5 h-3.5 text-accent" aria-hidden="true" />
                          <span>Download CV (PDF)</span>
                        </span>
                        <ArrowUpRight className="w-3.5 h-3.5 text-muted" aria-hidden="true" />
                      </a>
                    )}
                    {site.contact.email && (
                      <a
                        href={`mailto:${site.contact.email}`}
                        className="inline-flex items-center justify-between min-h-9 text-xs font-medium text-muted hover:text-foreground transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent rounded-sm"
                      >
                        <span className="inline-flex items-center gap-2">
                          <Mail className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Email</span>
                        </span>
                        <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                      </a>
                    )}
                    {site.contact.github && (
                      <a
                        href={site.contact.github}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center justify-between min-h-9 text-xs font-medium text-muted hover:text-foreground transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent rounded-sm"
                      >
                        <span className="inline-flex items-center gap-2">
                          <GithubIcon className="w-3.5 h-3.5" />
                          <span>GitHub</span>
                        </span>
                        <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                      </a>
                    )}
                    {site.contact.linkedin && (
                      <a
                        href={site.contact.linkedin}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center justify-between min-h-9 text-xs font-medium text-muted hover:text-foreground transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent rounded-sm"
                      >
                        <span className="inline-flex items-center gap-2">
                          <LinkedinIcon className="w-3.5 h-3.5" />
                          <span>LinkedIn</span>
                        </span>
                        <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                      </a>
                    )}
                  </div>
                </div>
              </div>
            </aside>

            {/* Right Flowing Resume Content (9 cols) */}
            <div className="lg:col-span-9 space-y-12 sm:space-y-16">
              {/* 01 / Experience: Vertical Timeline with Expandable Highlights */}
              <section
                id="resume-experience"
                aria-labelledby="resume-experience-heading"
                className="scroll-mt-24 sm:scroll-mt-28 space-y-5"
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span className="text-xs font-mono font-bold text-accent">01</span>
                    <h2
                      id="resume-experience-heading"
                      className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground flex items-center gap-2.5"
                    >
                      <Briefcase className="w-5 h-5 text-accent" aria-hidden="true" />
                      <span>Experience</span>
                    </h2>
                  </div>
                  <span className="text-xs font-mono text-muted">
                    {experiences.length} {experiences.length === 1 ? 'role' : 'roles'}
                  </span>
                </div>

                {experiences.length === 0 ? (
                  <p className="py-6 border-t border-border text-sm text-muted">
                    No experience entries added yet.
                  </p>
                ) : (
                  <div
                    data-motion="scroll-stagger"
                    className="relative space-y-7 pt-1 before:content-[''] before:absolute before:left-[6px] before:top-3 before:bottom-3 before:w-px before:bg-border"
                  >
                    {experiences.map((exp, idx) => {
                      const isOpen = Boolean(openExp[idx]);
                      const startFormatted = formatExperienceDate(exp.startDate);
                      const endFormatted =
                        exp.current || !exp.endDate
                          ? 'Present'
                          : formatExperienceDate(exp.endDate);
                      const dateRange = startFormatted
                        ? `${startFormatted} - ${endFormatted}`
                        : endFormatted;
                      const externalUrl = normalizeUrl(exp.url);
                      const subType = exp.industry || exp.type;
                      const highlights = exp.responsibilities || [];

                      return (
                        <article
                          key={`${exp.organization}-${exp.role}-${idx}`}
                          data-motion-item
                          className="relative pl-6 sm:pl-8 space-y-2.5"
                        >
                          <span
                            className={cn(
                              'absolute left-0 top-1.5 w-3.5 h-3.5 rounded-full border-2',
                              exp.current
                                ? 'bg-accent/20 border-accent'
                                : 'bg-background border-border'
                            )}
                            aria-hidden="true"
                          />

                          <div className="space-y-1">
                            <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <h3 className="text-base sm:text-lg font-bold tracking-tight text-foreground">
                                  {exp.role}
                                </h3>
                                {exp.current && (
                                  <span className="text-[11px] font-mono font-semibold px-2 py-0.5 rounded-md bg-accent/10 border border-accent/30 text-accent">
                                    Current
                                  </span>
                                )}
                              </div>
                              <p className="text-xs font-mono text-muted shrink-0">
                                {dateRange}
                              </p>
                            </div>

                            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
                              <span className="font-semibold text-foreground/90">
                                {exp.organization}
                              </span>
                              {subType && (
                                <span className="text-xs text-muted">· {subType}</span>
                              )}
                              {externalUrl && (
                                <a
                                  href={externalUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 min-h-8 text-xs font-mono font-medium text-accent hover:underline ml-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent rounded-sm"
                                >
                                  <span>Visit site</span>
                                  <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                                </a>
                              )}
                            </div>
                          </div>

                          {exp.summary && (
                            <p className="text-sm text-muted leading-relaxed">
                              {exp.summary}
                            </p>
                          )}

                          {exp.technologies && exp.technologies.length > 0 && (
                            <div className="flex flex-wrap gap-1.5 pt-0.5">
                              {exp.technologies.map((tech) => (
                                <span
                                  key={tech}
                                  className="text-[11px] font-mono px-2 py-0.5 rounded-md bg-surface-raised border border-border/80 text-muted"
                                >
                                  {tech}
                                </span>
                              ))}
                            </div>
                          )}

                          {highlights.length > 0 && (
                            <div className="pt-0.5">
                              <button
                                type="button"
                                onClick={() => toggleExp(idx)}
                                aria-expanded={isOpen}
                                aria-controls={`resume-exp-highlights-${idx}`}
                                className="inline-flex items-center gap-1.5 min-h-10 text-xs font-mono font-semibold text-accent hover:text-foreground transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent rounded-md"
                              >
                                <span>
                                  {isOpen
                                    ? 'Hide highlights'
                                    : `View ${highlights.length} highlights`}
                                </span>
                                <ChevronDown
                                  className={cn(
                                    'w-3.5 h-3.5 transition-transform duration-200',
                                    isOpen && 'rotate-180'
                                  )}
                                  aria-hidden="true"
                                />
                              </button>

                              <div
                                id={`resume-exp-highlights-${idx}`}
                                className={cn(
                                  'grid transition-all duration-300 ease-in-out',
                                  isOpen
                                    ? 'grid-rows-[1fr] opacity-100 mt-2'
                                    : 'grid-rows-[0fr] opacity-0'
                                )}
                              >
                                <ul className="overflow-hidden space-y-2 text-sm text-foreground/90">
                                  {highlights.map((item, rIdx) => (
                                    <li key={rIdx} className="flex items-start gap-2.5">
                                      <span
                                        className="w-1.5 h-1.5 rounded-full bg-accent mt-2 shrink-0"
                                        aria-hidden="true"
                                      />
                                      <FormattedPoint text={item} className="leading-relaxed" />
                                    </li>
                                  ))}
                                </ul>
                              </div>
                            </div>
                          )}
                        </article>
                      );
                    })}
                  </div>
                )}
              </section>

              {/* 02 / Education: 2-Column Academic Metric Cards */}
              <section
                id="resume-education"
                aria-labelledby="resume-education-heading"
                className="scroll-mt-24 sm:scroll-mt-28 space-y-5"
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span className="text-xs font-mono font-bold text-accent">02</span>
                    <h2
                      id="resume-education-heading"
                      className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground flex items-center gap-2.5"
                    >
                      <GraduationCap className="w-5 h-5 text-accent" aria-hidden="true" />
                      <span>Education</span>
                    </h2>
                  </div>
                  <span className="text-xs font-mono text-muted">
                    {educations.length} {educations.length === 1 ? 'entry' : 'entries'}
                  </span>
                </div>

                {educations.length === 0 ? (
                  <p className="py-6 border-t border-border text-sm text-muted">
                    No education entries added yet.
                  </p>
                ) : (
                  <div
                    data-motion="scroll-stagger"
                    className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start"
                  >
                    {educations.map((edu, idx) => {
                      const isOpen = Boolean(openEdu[idx]);
                      const startFormatted = formatExperienceDate(edu.startDate);
                      const isCurrent =
                        Boolean(edu.current ?? edu.is_current) ||
                        !edu.endDate ||
                        edu.endDate.toLowerCase() === 'present';
                      const endFormatted = isCurrent
                        ? 'Present'
                        : formatExperienceDate(edu.endDate);
                      const dateRange = startFormatted
                        ? `${startFormatted} - ${endFormatted}`
                        : endFormatted;
                      const primaryTitle = edu.major || edu.program;
                      const secondaryProgram =
                        edu.major && edu.program && edu.program !== edu.major
                          ? edu.program
                          : '';
                      const detailText = edu.description || edu.note;
                      const gpa = splitGpa(edu.gpa);
                      const achievements = edu.achievements || [];
                      const hasExtraDetails = Boolean(detailText) || achievements.length > 1;

                      return (
                        <article
                          key={`${edu.institution}-${primaryTitle}-${idx}`}
                          data-motion-item
                          className="rounded-2xl bg-surface border border-border p-5 flex flex-col justify-between gap-4"
                        >
                          <div className="space-y-3">
                            {/* Top Row: Period + Focal GPA Metric */}
                            <div className="flex items-start justify-between gap-3">
                              <span className="text-xs font-mono text-muted">
                                {dateRange}
                              </span>
                              {gpa && (
                                <div className="text-right shrink-0">
                                  <span className="text-2xl font-black tracking-tight text-foreground tabular-nums leading-none">
                                    {gpa.value}
                                  </span>
                                  {gpa.scale && (
                                    <span className="text-xs font-mono text-muted ml-1">
                                      {gpa.scale}
                                    </span>
                                  )}
                                </div>
                              )}
                            </div>

                            {/* Degree / Institution */}
                            <div className="space-y-0.5">
                              <h3 className="text-base sm:text-lg font-bold tracking-tight text-foreground leading-snug">
                                {primaryTitle}
                              </h3>
                              <p className="text-sm font-medium text-muted">
                                {edu.institution}
                              </p>
                              {secondaryProgram && (
                                <p className="text-xs text-muted">{secondaryProgram}</p>
                              )}
                            </div>
                          </div>

                          {/* Top Distinction Preview + Progressive Details */}
                          {(achievements.length > 0 || detailText) && (
                            <div className="pt-3 border-t border-border/70 space-y-2">
                              {achievements.length > 0 && (
                                <div className="flex items-start gap-2 text-xs text-foreground/90">
                                  <Award
                                    className="w-3.5 h-3.5 text-accent mt-0.5 shrink-0"
                                    aria-hidden="true"
                                  />
                                  <FormattedPoint
                                    text={achievements[0]}
                                    className="leading-relaxed"
                                  />
                                </div>
                              )}

                              {hasExtraDetails && (
                                <>
                                  <div
                                    id={`resume-edu-details-${idx}`}
                                    className={cn(
                                      'grid transition-all duration-300 ease-in-out',
                                      isOpen
                                        ? 'grid-rows-[1fr] opacity-100'
                                        : 'grid-rows-[0fr] opacity-0'
                                    )}
                                  >
                                    <div className="overflow-hidden space-y-2 pt-1">
                                      {achievements.slice(1).map((ach, aIdx) => (
                                        <div
                                          key={aIdx}
                                          className="flex items-start gap-2 text-xs text-foreground/90"
                                        >
                                          <Award
                                            className="w-3.5 h-3.5 text-accent mt-0.5 shrink-0"
                                            aria-hidden="true"
                                          />
                                          <FormattedPoint
                                            text={ach}
                                            className="leading-relaxed"
                                          />
                                        </div>
                                      ))}
                                      {detailText && (
                                        <p className="text-xs text-muted leading-relaxed pt-1">
                                          {detailText}
                                        </p>
                                      )}
                                    </div>
                                  </div>

                                  <button
                                    type="button"
                                    onClick={() => toggleEdu(idx)}
                                    aria-expanded={isOpen}
                                    aria-controls={`resume-edu-details-${idx}`}
                                    className="inline-flex items-center gap-1.5 min-h-9 text-xs font-mono font-semibold text-accent hover:text-foreground transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent rounded-md"
                                  >
                                    <span>
                                      {isOpen ? 'Hide details' : 'View distinctions & notes'}
                                    </span>
                                    <ChevronDown
                                      className={cn(
                                        'w-3.5 h-3.5 transition-transform duration-200',
                                        isOpen && 'rotate-180'
                                      )}
                                      aria-hidden="true"
                                    />
                                  </button>
                                </>
                              )}
                            </div>
                          )}
                        </article>
                      );
                    })}
                  </div>
                )}
              </section>

              {/* 03 / Technical Stack */}
              <section
                id="resume-stack"
                aria-labelledby="resume-stack-heading"
                className="scroll-mt-24 sm:scroll-mt-28 space-y-5"
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span className="text-xs font-mono font-bold text-accent">03</span>
                    <h2
                      id="resume-stack-heading"
                      className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground flex items-center gap-2.5"
                    >
                      <Cpu className="w-5 h-5 text-accent" aria-hidden="true" />
                      <span>Technical Stack</span>
                    </h2>
                  </div>
                  <span className="text-xs font-mono text-muted">
                    {totalTechCount} tools · {allSkillGroups.length} disciplines
                  </span>
                </div>

                <div data-motion="scroll-block">
                  <TechStackCatalog groups={allSkillGroups} />
                </div>
              </section>

              {/* 04 / Certifications & Licenses (with local filter toolbar) */}
              <section
                id="resume-certifications"
                aria-labelledby="resume-certifications-heading"
                className="scroll-mt-24 sm:scroll-mt-28 space-y-6"
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span className="text-xs font-mono font-bold text-accent">04</span>
                    <h2
                      id="resume-certifications-heading"
                      className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground flex items-center gap-2.5"
                    >
                      <Award className="w-5 h-5 text-accent" aria-hidden="true" />
                      <span>Certifications &amp; Licenses</span>
                    </h2>
                  </div>
                  <span className="text-xs font-mono text-muted">
                    Showing {filteredCertificates.length} of {allCertificates.length}
                  </span>
                </div>

                {/* Scoped Local Filter Toolbar for Certifications Only */}
                <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3 pb-4 border-b border-border">
                  <div
                    className="flex items-center gap-2 overflow-x-auto md:flex-wrap py-1 scrollbar-none"
                    role="group"
                    aria-label="Filter certifications by category"
                  >
                    <button
                      type="button"
                      aria-pressed={selectedCategory === 'All'}
                      onClick={() => setSelectedCategory('All')}
                      className={cn(
                        'text-xs px-3.5 min-h-11 sm:min-h-9 rounded-full font-mono transition-all shrink-0 border cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent',
                        selectedCategory === 'All'
                          ? 'bg-surface-raised text-accent border-accent/40 font-semibold shadow-2xs'
                          : 'bg-surface text-muted border-border hover:text-foreground'
                      )}
                    >
                      All ({allCertificates.length})
                    </button>
                    {certCategories.map((cat) => {
                      const count = allCertificates.filter((c) => c.category === cat).length;
                      const isActive = selectedCategory === cat;
                      return (
                        <button
                          key={cat}
                          type="button"
                          aria-pressed={isActive}
                          onClick={() => setSelectedCategory(cat)}
                          className={cn(
                            'text-xs px-3.5 min-h-11 sm:min-h-9 rounded-full font-mono transition-all shrink-0 border cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent',
                            isActive
                              ? 'bg-surface-raised text-accent border-accent/40 font-semibold shadow-2xs'
                              : 'bg-surface text-muted border-border hover:text-foreground'
                          )}
                        >
                          {cat} ({count})
                        </button>
                      );
                    })}
                  </div>

                  <div className="relative w-full md:w-64 shrink-0">
                    <Search
                      className="w-4 h-4 text-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                      aria-hidden="true"
                    />
                    <input
                      type="text"
                      aria-label="Filter certificates or issuer"
                      placeholder="Filter certificates or issuer..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="w-full pl-9 pr-11 py-2.5 min-h-11 text-base sm:text-sm rounded-xl bg-surface border border-border text-foreground placeholder:text-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:border-accent transition-colors"
                    />
                    {searchQuery && (
                      <button
                        type="button"
                        onClick={() => setSearchQuery('')}
                        aria-label="Clear certificate search"
                        className="absolute right-0.5 top-1/2 -translate-y-1/2 min-w-10 min-h-10 flex items-center justify-center text-muted hover:text-foreground cursor-pointer rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>

                {/* 2-Tier Editorial Certifications View */}
                <div ref={certListRef} className="space-y-6">
                  {filteredCertificates.length === 0 ? (
                    <div className="p-12 text-center rounded-2xl bg-surface border border-dashed border-border space-y-3">
                      <Award className="w-9 h-9 text-muted mx-auto stroke-1" aria-hidden="true" />
                      <p className="text-sm font-semibold text-foreground">
                        No certifications matched your filters
                      </p>
                      <p className="text-xs text-muted max-w-sm mx-auto">
                        Try clearing the search query or selecting All categories.
                      </p>
                      <button
                        type="button"
                        onClick={resetCertFilters}
                        className="inline-flex items-center justify-center min-h-11 px-4 rounded-full border border-border bg-surface-raised text-xs font-mono font-semibold text-accent hover:border-accent/50 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                      >
                        Reset filters
                      </button>
                    </div>
                  ) : isCertUnfiltered && featuredCerts.length > 0 ? (
                    <>
                      <div
                        data-motion="scroll-stagger"
                        className="grid grid-cols-1 sm:grid-cols-2 gap-4"
                      >
                        {featuredCerts.map((cert) => (
                          <div key={cert.id} data-motion-item data-cert-item className="h-full">
                            <CertificateCard
                              certificate={cert}
                              onSelect={setSelectedCert}
                              featured
                            />
                          </div>
                        ))}
                      </div>

                      {visibleRemainingCerts.length > 0 && (
                        <div className="space-y-2.5">
                          <span className="text-[11px] font-mono uppercase tracking-wider text-muted font-semibold block">
                            Additional Accreditations ({remainingCerts.length})
                          </span>
                          <div
                            data-motion="scroll-stagger"
                            className="rounded-2xl bg-surface border border-border divide-y divide-border/80 overflow-hidden"
                          >
                            {visibleRemainingCerts.map((cert) => (
                              <button
                                key={cert.id}
                                type="button"
                                data-motion-item
                                data-cert-item
                                onClick={() => setSelectedCert(cert)}
                                className="group w-full text-left px-4 sm:px-5 py-3.5 min-h-13 flex items-center justify-between gap-4 hover:bg-surface-raised/70 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent"
                              >
                                <div className="min-w-0 space-y-0.5">
                                  <p className="text-sm font-semibold text-foreground group-hover:text-accent transition-colors leading-snug">
                                    {cert.title}
                                  </p>
                                  <p className="text-xs font-mono text-muted">
                                    {cert.issuer}
                                  </p>
                                </div>

                                <div className="flex items-center gap-3 shrink-0">
                                  <span className="hidden sm:inline-flex text-[11px] font-mono px-2 py-0.5 rounded-md bg-surface-raised border border-border/80 text-muted">
                                    {cert.category}
                                  </span>
                                  {cert.issueDate && (
                                    <span className="text-xs font-mono text-muted tabular-nums">
                                      {cert.issueDate}
                                    </span>
                                  )}
                                  <ArrowUpRight
                                    className="w-4 h-4 text-muted group-hover:text-accent group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all"
                                    aria-hidden="true"
                                  />
                                </div>
                              </button>
                            ))}

                            {hasMoreCerts && (
                              <button
                                type="button"
                                aria-expanded={showAllCerts}
                                onClick={() => setShowAllCerts((prev) => !prev)}
                                className="w-full min-h-11 px-4 py-2.5 text-xs font-mono font-semibold text-accent hover:bg-surface-raised/80 transition-colors flex items-center justify-center gap-1.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent"
                              >
                                <span>
                                  {showAllCerts
                                    ? 'Show fewer certifications'
                                    : `Show ${remainingCerts.length - INITIAL_VISIBLE_CERTS} more certifications`}
                                </span>
                                <ChevronDown
                                  className={cn(
                                    'w-3.5 h-3.5 transition-transform duration-200',
                                    showAllCerts && 'rotate-180'
                                  )}
                                  aria-hidden="true"
                                />
                              </button>
                            )}
                          </div>
                        </div>
                      )}
                    </>
                  ) : (
                    <div className="rounded-2xl bg-surface border border-border divide-y divide-border/80 overflow-hidden">
                      {filteredCertificates.map((cert) => (
                        <button
                          key={cert.id}
                          type="button"
                          data-cert-item
                          onClick={() => setSelectedCert(cert)}
                          className="group w-full text-left px-5 py-4 min-h-14 flex items-center justify-between gap-4 hover:bg-surface-raised/70 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent"
                        >
                          <div className="min-w-0 space-y-0.5">
                            <p className="text-sm font-semibold text-foreground group-hover:text-accent transition-colors leading-snug">
                              {cert.title}
                            </p>
                            <p className="text-xs font-mono text-muted">
                              {cert.issuer}
                            </p>
                          </div>

                          <div className="flex items-center gap-3 shrink-0">
                            <span className="hidden sm:inline-flex text-[11px] font-mono px-2 py-0.5 rounded-md bg-surface-raised border border-border/80 text-muted">
                              {cert.category}
                            </span>
                            {cert.issueDate && (
                              <span className="text-xs font-mono text-muted tabular-nums">
                                {cert.issueDate}
                              </span>
                            )}
                            <ArrowUpRight
                              className="w-4 h-4 text-muted group-hover:text-accent group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all"
                              aria-hidden="true"
                            />
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </section>
            </div>
          </div>
        </div>

        <div className="relative z-10">
          <ContactCta
            contact={site.contact}
            identity={site.identity}
            badgeNumber={null}
            badgeLabel="Opportunities"
            secondaryButtonText="Explore Projects"
            secondaryButtonHref="/projects"
          />
        </div>

        <CredentialDialog
          item={selectedCert}
          type="certificate"
          isOpen={Boolean(selectedCert)}
          onClose={() => setSelectedCert(null)}
        />
      </PageMotionScope>
    </>
  );
}
