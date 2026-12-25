import React from 'react';
import type { Metadata } from 'next';
import { getSiteData } from '@/lib/data';
import { PageBreadcrumb } from '@/components/ui/page-breadcrumb';
import { PageMotionScope } from '@/components/ui/page-motion';
import { ContactForm } from '@/components/contact/contact-form';
import { ContactBento } from '@/components/contact/contact-bento';
import { JsonLd } from '@/components/ui/json-ld';

export const revalidate = 3600;

export async function generateMetadata(): Promise<Metadata> {
  const site = getSiteData();
  const baseUrl = `https://${site.identity.domain}`;
  const fullTitle = `Contact · ${site.identity.name}`;
  const description = `Reach out to ${site.identity.name} for internship opportunities, software engineering collaborations, or project inquiries. Based in ${site.identity.location}.`;

  return {
    title: 'Contact',
    description,
    openGraph: {
      title: fullTitle,
      description,
      url: `${baseUrl}/contact`,
      type: 'website',
      images: [
        {
          url: `${baseUrl}/images/og-image.png`,
          secureUrl: `${baseUrl}/images/og-image.png`,
          width: 1200,
          height: 630,
          type: 'image/png',
          alt: fullTitle,
        },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title: fullTitle,
      description,
      images: [`${baseUrl}/images/og-image.png`],
      creator: '@ryzecl',
      site: '@ryzecl',
    },
    alternates: {
      canonical: `${baseUrl}/contact`,
    },
  };
}

export default function ContactPage() {
  const site = getSiteData();
  const baseUrl = `https://${site.identity.domain}`;

  const contactPageSchema = {
    '@context': 'https://schema.org',
    '@type': 'ContactPage',
    name: `Contact · ${site.identity.name}`,
    url: `${baseUrl}/contact`,
    description: `Reach out to ${site.identity.name} for internship opportunities and software collaborations.`,
    mainEntity: {
      '@type': 'Person',
      name: site.identity.name,
      email: site.contact.email,
      url: baseUrl,
      sameAs: [site.contact.github, site.contact.linkedin].filter(Boolean),
    },
  };

  return (
    <PageMotionScope className="relative min-h-screen pt-24 pb-20 sm:pt-36 sm:pb-28 bg-transparent text-foreground overflow-x-clip">
      <JsonLd data={contactPageSchema} />

      <div className="max-w-site mx-auto px-4 sm:px-6 lg:px-10 relative z-10">
        <div data-motion="breadcrumb">
          <PageBreadcrumb
            items={[
              { label: 'Home', href: '/' },
              { label: 'Contact' },
            ]}
            rightElement={
              <span className="font-mono text-xs text-muted uppercase tracking-wider">
                UTC+7 · WIB
              </span>
            }
          />
        </div>

        <header className="space-y-4 max-w-3xl mb-10 sm:mb-14">
          <h1
            data-motion="hero-line"
            className="text-3xl sm:text-5xl lg:text-6xl font-black tracking-tight text-foreground text-balance"
          >
            Get in Touch
          </h1>
          <p
            data-motion="hero-line"
            className="text-base sm:text-lg text-muted leading-relaxed"
          >
            Reach out for internship opportunities, software engineering collaborations, or web and mobile project inquiries.
          </p>
        </header>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
          <div
            data-motion="scroll-stagger"
            data-motion-dir="x"
            className="lg:col-span-5 w-full"
          >
            <ContactBento site={site} />
          </div>

          <div
            data-motion="scroll-block"
            className="lg:col-span-7 w-full"
          >
            <ContactForm contactEmail={site.contact.email} />
          </div>
        </div>
      </div>
    </PageMotionScope>
  );
}
