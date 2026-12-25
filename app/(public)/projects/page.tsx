import React from 'react';
import type { Metadata } from 'next';
import { getSiteData } from '@/lib/data';
import { getPublicProjects } from '@/lib/queries';
import { ProjectFilters } from '@/components/projects/project-filters';
import { DotBackground } from '@/components/ui/dot-background';
import { SectionHeading } from '@/components/ui/section-heading';
import { JsonLd } from '@/components/ui/json-ld';
import { ContactCta } from '@/components/sections/contact-cta';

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
    <div className="relative min-h-screen pt-32 sm:pt-40 bg-background text-foreground overflow-hidden">
      <DotBackground />
      <JsonLd data={collectionSchema} />
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        <SectionHeading
          as="h1"
          breadcrumb={[
            { label: 'Home', href: '/' },
            { label: 'Projects' },
          ]}
          title="All Projects"
          description="A comprehensive archive of client deliverables, full-stack applications, and technical prototypes."
        />

        <ProjectFilters
          initialProjects={projects}
          categories={categories}
        />
      </div>

      <div className="relative z-10">
        <ContactCta contact={site.contact} identity={site.identity} />
      </div>
    </div>
  );
}
