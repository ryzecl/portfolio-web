import React from 'react';
import type { Metadata } from 'next';
import { getCertificateCategories, getSiteData } from '@/lib/data';
import {
  getPublicCertificates,
  getPublicEducations,
  getPublicExperiences,
  getPublicTechStack,
} from '@/lib/queries';
import { CredentialsClientView } from '@/components/credentials/credentials-client-view';
import { JsonLd } from '@/components/ui/json-ld';

export const revalidate = 3600;

export async function generateMetadata(): Promise<Metadata> {
  const site = getSiteData();
  const baseUrl = `https://${site.identity.domain}`;
  const fullTitle = `Resume · ${site.identity.name}`;
  const description =
    'Resume, work experience, academic background, technical stack, and verified certifications for Ferry Noer Hendriawan.';

  return {
    title: 'Resume',
    description,
    openGraph: {
      title: fullTitle,
      description,
      url: `${baseUrl}/credentials`,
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
      canonical: `${baseUrl}/credentials`,
    },
  };
}

export default async function CredentialsPage() {
  const site = getSiteData();
  const baseUrl = `https://${site.identity.domain}`;

  const [certificates, techStack, experiences, educations] = await Promise.all([
    getPublicCertificates(),
    getPublicTechStack(),
    getPublicExperiences(),
    getPublicEducations(),
  ]);

  const certCategories = Array.from(
    new Set(certificates.map((c) => c.category))
  ).filter(Boolean);

  const credentialsSchema = {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: `Resume · ${site.identity.name}`,
    url: `${baseUrl}/credentials`,
    description:
      'Work experience, academic background, technical stack, and verified certifications.',
    author: {
      '@type': 'Person',
      name: site.identity.name,
      url: baseUrl,
    },
  };

  return (
    <>
      <JsonLd data={credentialsSchema} />
      <CredentialsClientView
        site={site}
        allCertificates={certificates}
        allSkillGroups={techStack.skillGroups}
        experiences={experiences}
        educations={educations}
        certCategories={
          certCategories.length > 0 ? certCategories : getCertificateCategories()
        }
      />
    </>
  );
}
