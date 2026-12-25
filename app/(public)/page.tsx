import React from 'react';
import { getSiteData } from '@/lib/data';
import {
  getPublicCertificates,
  getPublicEducations,
  getPublicExperiences,
  getPublicProjects,
  getPublicTechStack,
} from '@/lib/queries';
import { parseExperienceTimestamp } from '@/lib/utils';
import { HeroSection } from '@/components/sections/hero-section';
import { VelocityDivider } from '@/components/sections/velocity-divider';
import { AboutMeSection } from '@/components/sections/about-me-section';
import { ExperienceEducationSection } from '@/components/sections/experience-education-section';
import { FeaturedProjects } from '@/components/sections/featured-projects';
import { CredentialsTeaser } from '@/components/sections/credentials-teaser';
import { TechStack } from '@/components/sections/tech-stack';
import { ContactCta } from '@/components/sections/contact-cta';
import { GradualBlur } from '@/components/ui/gradual-blur';

export const revalidate = 3600;

export default async function HomePage() {
  const site = getSiteData();

  const [
    experiences,
    education,
    certificates,
    techStack,
    projectsData,
  ] = await Promise.all([
    getPublicExperiences(),
    getPublicEducations(),
    getPublicCertificates(4),
    getPublicTechStack(),
    getPublicProjects(),
  ]);

  const dynamicProjects = projectsData.projects.slice(0, 4);

  const activeExperiences = experiences.filter((item) => item.current);
  const primaryCurrentExperience =
    activeExperiences.length > 0
      ? [...activeExperiences].sort((a, b) => {
          const pDiff = (a.priority ?? 999) - (b.priority ?? 999);
          if (pDiff !== 0) return pDiff;
          return (
            parseExperienceTimestamp(b.startDate) -
            parseExperienceTimestamp(a.startDate)
          );
        })[0]
      : experiences[0];

  return (
    <div className="flex flex-col">
      {/* Hero Section */}
      <HeroSection hero={site.hero} identity={site.identity} />

      {/* Velocity Scroll Divider between Hero and About Me */}
      <VelocityDivider items={site.velocityScroll} />

      {/* Main Content Area Below Hero with Dot Matrix Pattern */}
      <div className="relative bg-tech-dots">
        <div
          className="absolute top-0 inset-x-0 h-24 pointer-events-none bg-linear-to-b from-background to-transparent"
          aria-hidden="true"
        />

        <div className="relative z-10">
          <AboutMeSection
            identity={site.identity}
            about={site.about}
            contact={site.contact}
            experience={primaryCurrentExperience}
          />

          <FeaturedProjects projects={dynamicProjects} />

          <ExperienceEducationSection
            experiences={experiences}
            education={education}
          />

          <CredentialsTeaser certificates={certificates} />

          <TechStack
            groups={techStack.skillGroups}
            technologies={techStack.technologies}
            contact={site.contact}
            spotify={site.spotify}
          />
          <ContactCta contact={site.contact} identity={site.identity} />
        </div>
      </div>

      {/* Gradual Blur Effect at the bottom of the viewport (Desktop only) */}
      <GradualBlur
        target="page"
        position="bottom"
        height="6rem"
        strength={1.5}
        zIndex={30}
        autoHide={false}
        className="hidden sm:block"
      />
    </div>
  );
}
