// app/admin/projects/page.tsx
import React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { createClient } from '@/lib/server';
import { ProjectsTable, AdminProjectRow } from '@/components/admin/projects-table';
import { Button } from '@/components/ui/button';
import { Plus } from 'lucide-react';

export const metadata: Metadata = {
  title: 'Projects Management · Admin CMS',
};

export default async function AdminProjectsPage() {
  const supabase = await createClient();

  // Query seluruh proyek beserta kategori dan tag teknologi
  const { data: rawProjects } = await supabase
    .from('projects')
    .select(`
      id,
      title,
      slug,
      summary,
      year,
      status,
      cover_image,
      priority,
      category:project_categories(id, name),
      technologies(id, name, slug)
    `)
    .order('priority', { ascending: true })
    .order('created_at', { ascending: false });

  // Urutkan proyek berprioritas aktif (1, 2, 3, 4...) di atas, lalu Catalog Only (0) di bawah
  const projects = ((rawProjects || []) as unknown as AdminProjectRow[]).sort((a, b) => {
    const pA = a.priority && a.priority > 0 ? a.priority : 9999;
    const pB = b.priority && b.priority > 0 ? b.priority : 9999;
    return pA - pB;
  });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center justify-between">
        <div className="space-y-1">
          <h1 className="text-xl font-bold font-mono tracking-tight text-foreground">
            Projects
          </h1>
          <p className="text-xs text-muted">
            Manage portfolio case studies, architecture blueprints, and homepage display priority.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button asChild variant="outline" size="sm" className="font-mono text-xs">
            <Link href="/admin/projects/categories">
              Categories
            </Link>
          </Button>

          <Button asChild size="sm" className="font-mono text-xs">
            <Link href="/admin/projects/new">
              <Plus className="w-3.5 h-3.5 mr-1.5" />
              New Project
            </Link>
          </Button>
        </div>
      </div>

      <ProjectsTable projects={projects} />
    </div>
  );
}
