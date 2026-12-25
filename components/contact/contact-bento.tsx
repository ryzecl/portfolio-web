'use client';

import React, { useState } from 'react';
import { SiteData } from '@/lib/types';
import { Mail, MapPin, ArrowUpRight, FileText, Copy, Check } from 'lucide-react';
import { GithubIcon, LinkedinIcon } from '@/components/ui/icons';
import { Button } from '@/components/ui/button';

interface ContactBentoProps {
  site: SiteData;
}

function formatGithubHandle(url: string): string {
  const cleaned = url
    .replace(/^https?:\/\/(www\.)?github\.com\//i, '')
    .replace(/\/$/, '');
  return cleaned ? `@${cleaned}` : url;
}

export function ContactBento({ site }: ContactBentoProps) {
  const [copied, setCopied] = useState(false);

  const handleCopyEmail = async () => {
    try {
      await navigator.clipboard.writeText(site.contact.email);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const channels = [
    site.contact.github
      ? {
          id: 'github',
          label: 'GitHub',
          subtitle: formatGithubHandle(site.contact.github),
          href: site.contact.github,
          icon: <GithubIcon className="w-4 h-4" />,
        }
      : null,
    site.contact.linkedin
      ? {
          id: 'linkedin',
          label: 'LinkedIn',
          subtitle: site.identity.name,
          href: site.contact.linkedin,
          icon: <LinkedinIcon className="w-4 h-4" />,
        }
      : null,
    site.contact.cv
      ? {
          id: 'cv',
          label: 'Resume / CV',
          subtitle: 'Download PDF',
          href: site.contact.cv,
          icon: <FileText className="w-4 h-4" />,
        }
      : null,
  ].filter(Boolean) as Array<{
    id: string;
    label: string;
    subtitle: string;
    href: string;
    icon: React.ReactNode;
  }>;

  return (
    <div className="rounded-2xl bg-surface border border-border divide-y divide-border overflow-hidden">
      {/* Availability Block */}
      <div data-motion-item className="p-6 space-y-3">
        <div className="flex items-center gap-2">
          <span
            className="inline-flex h-2 w-2 rounded-full bg-accent shrink-0"
            aria-hidden="true"
          />
          <span className="text-[11px] font-mono uppercase tracking-wider text-muted font-medium">
            Current Status
          </span>
        </div>

        <h2 className="text-lg font-bold text-foreground tracking-tight">
          {site.identity.statusLabel || 'Open to opportunities'}
        </h2>

        <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-muted">
          <MapPin className="w-3.5 h-3.5 text-accent shrink-0" aria-hidden="true" />
          <span>{site.identity.location} (Remote / Hybrid)</span>
        </div>
      </div>

      {/* Direct Email Block */}
      {site.contact.email && (
        <div data-motion-item className="p-6 space-y-4">
          <div className="space-y-1">
            <span className="text-[11px] font-mono uppercase tracking-wider text-muted block">
              Direct Email
            </span>
            <p className="text-sm sm:text-base font-semibold text-foreground break-all sm:break-normal">
              {site.contact.email}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Button
              type="button"
              onClick={handleCopyEmail}
              variant="secondary"
              size="sm"
              className="min-h-11 rounded-xl px-4 text-xs font-semibold cursor-pointer group"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-accent group-hover:text-background transition-colors" aria-hidden="true" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5 text-muted group-hover:text-background transition-colors" aria-hidden="true" />
                  <span>Copy email</span>
                </>
              )}
            </Button>

            <Button
              href={`mailto:${site.contact.email}`}
              variant="secondary"
              size="sm"
              className="min-h-11 rounded-xl px-4 text-xs font-semibold group"
            >
              <Mail className="w-3.5 h-3.5 text-accent group-hover:text-background transition-colors" aria-hidden="true" />
              <span>Open email app</span>
            </Button>
          </div>

          <span className="sr-only" aria-live="polite">
            {copied ? 'Email address copied to clipboard.' : ''}
          </span>
        </div>
      )}

      {/* Direct Channels List */}
      {channels.length > 0 && (
        <div className="divide-y divide-border/80">
          {channels.map((channel) => (
            <a
              key={channel.id}
              data-motion-item
              href={channel.href}
              target="_blank"
              rel="noopener noreferrer"
              className="group flex items-center justify-between gap-4 px-6 py-4 min-h-12 hover:bg-surface-raised/60 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent"
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <span className="w-9 h-9 rounded-lg bg-surface-raised border border-border flex items-center justify-center text-foreground shrink-0">
                  {channel.icon}
                </span>
                <div className="min-w-0">
                  <span className="text-[11px] font-mono uppercase tracking-wider text-muted block">
                    {channel.label}
                  </span>
                  <span className="text-sm font-semibold text-foreground block truncate">
                    {channel.subtitle}
                  </span>
                </div>
              </div>

              <ArrowUpRight
                className="w-4 h-4 text-muted group-hover:text-accent group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all shrink-0"
                aria-hidden="true"
              />
            </a>
          ))}
        </div>
      )}
    </div>
  );
}
