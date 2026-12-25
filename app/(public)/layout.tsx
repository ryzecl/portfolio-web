// app/(public)/layout.tsx
import React from 'react';
import { getSiteData } from '@/lib/data';
import { SiteHeader } from '@/components/layout/site-header';
import { SiteFooter } from '@/components/layout/site-footer';

export default function PublicLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const site = getSiteData();

  return (
    <div className="relative min-h-screen flex flex-col justify-between">
      {/* Floating Public Header */}
      <SiteHeader site={site} />

      {/* Main Public Content */}
      <main className="flex-1">{children}</main>

      {/* Public Footer */}
      <SiteFooter site={site} />
    </div>
  );
}
