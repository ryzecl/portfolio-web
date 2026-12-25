import {
  getSiteData,
  getAllProjects,
  getProjectCategories,
  getProjectBySlug,
  getAllProjectSlugs,
  getAllExperiences,
  getAllSkillGroups,
  getAllCertificates,
  getFeaturedCertificates,
} from '@/lib/data';
import { createPublicClient } from '@/lib/supabase-public';
import {
  CertificateItem,
  EducationItem,
  ExperienceItem,
  ProjectItem,
  SkillGroup,
} from '@/lib/types';

const PROJECT_SELECT = `
  id,
  title,
  slug,
  summary,
  description,
  problem,
  solution,
  contribution,
  role,
  year,
  status,
  cover_image,
  preview_images,
  demo_url,
  repo_url,
  highlights,
  architecture,
  priority,
  category:project_categories(id, name),
  technologies(id, name, slug)
`;

function mapDbProject(item: any): ProjectItem {
  return {
    slug: item.slug,
    title: item.title,
    category: item.category?.name || 'General',
    summary: item.summary,
    description: item.description || item.summary || '',
    coverImage: item.cover_image || '/images/project-placeholder.png',
    previewImages: Array.isArray(item.preview_images) ? item.preview_images : [],
    technologies: Array.isArray(item.technologies)
      ? item.technologies.map((t: any) => t.name)
      : [],
    featured: (item.priority ?? 0) > 0,
    status: item.status || 'Completed',
    year: item.year || '2026',
    role: item.role || 'Full-Stack Developer',
    problem: item.problem || '',
    solution: item.solution || '',
    architecture: item.architecture || [],
    highlights: item.highlights || [],
    contribution: item.contribution || '',
    challenges: [],
    learnings: [],
    links: {
      demo: item.demo_url || undefined,
      repository: item.repo_url || undefined,
    },
    visual: {
      type: 'mockup',
      coverImage: item.cover_image || '/images/project-placeholder.png',
      alt: item.title,
    },
  };
}

function formatIssueYear(issueDate?: string | null): string {
  const raw = issueDate || '';
  if (raw.includes('-') && raw.length >= 4) {
    try {
      const d = new Date(raw);
      if (!isNaN(d.getTime())) return d.getFullYear().toString();
    } catch {
      return raw;
    }
  }
  return raw;
}

export async function getPublicProjects(): Promise<{
  projects: ProjectItem[];
  categories: string[];
}> {
  try {
    const supabase = createPublicClient();
    if (supabase) {
      const { data: dbProjects } = await supabase
        .from('projects')
        .select(PROJECT_SELECT)
        .order('priority', { ascending: true })
        .order('created_at', { ascending: false });

      if (dbProjects && dbProjects.length > 0) {
        const sorted = [...dbProjects].sort((a, b) => {
          const pA = a.priority && a.priority > 0 ? a.priority : 999;
          const pB = b.priority && b.priority > 0 ? b.priority : 999;
          return pA - pB;
        });

        const projects = sorted.map(mapDbProject);
        const catSet = new Set<string>();
        projects.forEach((p) => {
          if (p.category) catSet.add(p.category);
        });

        return {
          projects,
          categories: catSet.size > 0 ? Array.from(catSet) : getProjectCategories(),
        };
      }
    }
  } catch {
    // Fall back to local JSON data when Supabase is unavailable
  }

  return {
    projects: getAllProjects(),
    categories: getProjectCategories(),
  };
}

export async function getPublicProjectBySlug(slug: string): Promise<ProjectItem | null> {
  try {
    const supabase = createPublicClient();
    if (supabase) {
      const { data: item } = await supabase
        .from('projects')
        .select(PROJECT_SELECT)
        .eq('slug', slug)
        .maybeSingle();

      if (item) {
        return mapDbProject(item);
      }
    }
  } catch {
    // Fall back to local JSON data when Supabase is unavailable
  }

  return getProjectBySlug(slug) ?? null;
}

export async function getPublicProjectSlugs(): Promise<string[]> {
  const fallbackSlugs = getAllProjectSlugs();
  try {
    const supabase = createPublicClient();
    if (supabase) {
      const { data } = await supabase.from('projects').select('slug');
      if (data && data.length > 0) {
        const dbSlugs = data
          .map((row: { slug?: string | null }) => row.slug)
          .filter((s): s is string => Boolean(s && s.trim() !== ''));
        return Array.from(new Set([...dbSlugs, ...fallbackSlugs]));
      }
    }
  } catch {
    // Fall back to local JSON slugs
  }
  return fallbackSlugs;
}

export async function getPublicExperiences(): Promise<ExperienceItem[]> {
  try {
    const supabase = createPublicClient();
    if (supabase) {
      const { data: dbExperiences } = await supabase
        .from('experiences')
        .select('*')
        .order('priority', { ascending: true })
        .order('created_at', { ascending: false });

      if (dbExperiences && dbExperiences.length > 0) {
        return dbExperiences.map((item) => ({
          organization: item.organization,
          role: item.role,
          type: item.industry || '',
          industry: item.industry || '',
          startDate: item.start_date,
          endDate: item.end_date || '',
          current: item.is_current ?? !item.end_date,
          summary: item.description || '',
          responsibilities: item.highlights || [],
          technologies: item.technologies || [],
          url: item.organization_url || '',
          priority: item.priority ?? 999,
        }));
      }
    }
  } catch {
    // Fall back to local JSON data
  }

  return getAllExperiences();
}

export async function getPublicEducations(): Promise<EducationItem[]> {
  const site = getSiteData();
  try {
    const supabase = createPublicClient();
    if (supabase) {
      const { data: dbEducations } = await supabase
        .from('educations')
        .select('*')
        .order('priority', { ascending: true })
        .order('start_date', { ascending: false });

      if (dbEducations && dbEducations.length > 0) {
        return dbEducations.map((item) => ({
          institution: item.institution || item.organization || '',
          program: item.program || '',
          major: item.major || item.role || '',
          startDate: item.start_date,
          endDate: item.is_current || !item.end_date ? 'Present' : item.end_date,
          is_current: item.is_current ?? !item.end_date,
          gpa: item.gpa || '',
          achievements: item.achievements || item.highlights || [],
          note: item.description || '',
          description: item.description || '',
        }));
      }
    }
  } catch {
    // Fall back to local JSON data
  }

  return site.education;
}

export async function getPublicCertificates(limit?: number): Promise<CertificateItem[]> {
  try {
    const supabase = createPublicClient();
    if (supabase) {
      const { data: dbCertificates } = await supabase
        .from('certificates')
        .select('*')
        .order('priority', { ascending: true })
        .order('created_at', { ascending: false });

      if (dbCertificates && dbCertificates.length > 0) {
        const sorted =
          typeof limit === 'number'
            ? [...dbCertificates].sort((a, b) => {
                const pA = a.priority && a.priority > 0 ? a.priority : 999;
                const pB = b.priority && b.priority > 0 ? b.priority : 999;
                return pA - pB;
              })
            : dbCertificates;

        const chosen = typeof limit === 'number' ? sorted.slice(0, limit) : sorted;

        return chosen.map((item) => ({
          id: item.id,
          title: item.title,
          issuer: item.issuer,
          issueDate: formatIssueYear(item.issue_date),
          category: item.category || 'General',
          credentialId: item.credential_id || '',
          credentialUrl: item.credential_url || '',
          imageUrl: '',
          skills: item.skills || [],
          featured: (item.priority ?? 0) > 0,
          summary: item.summary || '',
        }));
      }
    }
  } catch {
    // Fall back to local JSON data
  }

  return typeof limit === 'number'
    ? getFeaturedCertificates(limit)
    : getAllCertificates();
}

export async function getPublicTechStack(): Promise<{
  technologies: { name: string; category: string; iconKey: string }[];
  skillGroups: SkillGroup[];
}> {
  const fallbackGroups = getAllSkillGroups();
  try {
    const supabase = createPublicClient();
    if (supabase) {
      const { data: dbTechCategories } = await supabase
        .from('tech_categories')
        .select('id, title, slug, priority, description, technologies(id, name, slug, icon_key)')
        .order('priority', { ascending: true });

      if (dbTechCategories && dbTechCategories.length > 0) {
        const allTechs: { name: string; category: string; iconKey: string }[] = [];
        const groups: SkillGroup[] = [];

        for (const cat of dbTechCategories) {
          const techList = cat.technologies || [];
          if (techList.length > 0) {
            groups.push({
              title: cat.title,
              priority: cat.priority,
              description: cat.description || undefined,
              technologies: techList.map((t: any) => t.name),
            });

            for (const t of techList) {
              allTechs.push({
                name: t.name,
                category: cat.title,
                iconKey: t.icon_key,
              });
            }
          }
        }

        if (allTechs.length > 0 || groups.length > 0) {
          return {
            technologies: allTechs,
            skillGroups: groups.length > 0 ? groups : fallbackGroups,
          };
        }
      }
    }
  } catch {
    // Fall back to local JSON data
  }

  return {
    technologies: [],
    skillGroups: fallbackGroups,
  };
}
