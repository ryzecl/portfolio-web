import React from 'react';
import type { Metadata } from 'next';
import { getSiteData } from '@/lib/data';
import { getPublicProjects } from '@/lib/queries';
import { ProjectFilters } from '@/components/projects/project-filters';
import { PageBreadcrumb } from '@/components/ui/page-breadcrumb';
import { JsonLd } from '@/components/ui/json-ld';
import { ContactCta } from '@/components/sections/contact-cta';
import { PageMotionScope } from '@/components/ui/page-motion';

export const revalidate = 3600;

export async function generateMetadata(): Promise<Metadata> {
  const site = getSiteData();
  const baseUrl = `https://${site.identity.domain}`;
  const fullTitle = `Projects · ${site.identity.name}`;
  const description =
    'A catalog of client software, full-stack web applications, backend APIs, and personal engineering projects built by Ferry Noer Hendriawan.';

  return {
    title: 'Projects',
    description,
    openGraph: {
      title: fullTitle,
      description,
      url: `${baseUrl}/projects`,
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
      canonical: `${baseUrl}/projects`,
    },
  };
}

export default async function ProjectsPage() {
  const site = getSiteData();
  const baseUrl = `https://${site.identity.domain}`;
  const { projects, categories } = await getPublicProjects();

  const collectionSchema = {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: `Projects · ${site.identity.name}`,
    url: `${baseUrl}/projects`,
    description:
      'A catalog of client software, full-stack web applications, backend APIs, and personal engineering projects.',
    author: {
      '@type': 'Person',
      name: site.identity.name,
      url: baseUrl,
    },
    hasPart: projects.map((p) => ({
      '@type': 'SoftwareSourceCode',
      name: p.title,
      description: p.summary,
      url: `${baseUrl}/projects/${p.slug}`,
      programmingLanguage: p.technologies,
      ...(p.links?.repository ? { codeRepository: p.links.repository } : {}),
      ...(p.links?.demo ? { sameAs: p.links.demo } : {}),
    })),
  };

  return (
    <PageMotionScope className="relative min-h-screen pt-24 sm:pt-36 bg-transparent text-foreground overflow-x-clip">
      <JsonLd data={collectionSchema} />
      <div className="max-w-site mx-auto px-4 sm:px-6 lg:px-10 relative z-10">
        <div data-motion="breadcrumb">
          <PageBreadcrumb
            items={[
              { label: 'Home', href: '/' },
              { label: 'Projects' },
            ]}
            rightElement={
              <span className="font-mono text-xs text-muted uppercase tracking-wider">
                {String(projects.length).padStart(2, '0')} ARCHIVED WORKS
              </span>
            }
          />
        </div>

        <header className="space-y-4 max-w-3xl mb-10 sm:mb-12">
          <h1
            data-motion="hero-line"
            className="text-3xl sm:text-5xl lg:text-6xl font-black tracking-tight text-foreground text-balance"
          >
            All Projects
          </h1>
          <p
            data-motion="hero-line"
            className="text-base sm:text-lg text-muted leading-relaxed"
          >
            A comprehensive archive of client deliverables, full-stack applications, and technical prototypes.
          </p>
        </header>

        <ProjectFilters
          initialProjects={projects}
          categories={categories}
        />
      </div>

      <div className="relative z-10">
        <ContactCta
          contact={site.contact}
          identity={site.identity}
          badgeNumber={null}
          badgeLabel="Next Step"
          secondaryButtonText="View Resume & Credentials"
          secondaryButtonHref="/credentials"
        />
      </div>
    </PageMotionScope>
  );
}
