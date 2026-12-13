// app/admin/projects/[id]/edit/page.tsx
import React from 'react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { createClient } from '@/lib/server';
import { ProjectForm } from '@/components/admin/project-form';

export const metadata: Metadata = {
  title: 'Edit Project · Admin CMS',
};

interface EditProjectPageProps {
  params: Promise<{ id: string }>;
}

export default async function EditProjectPage({ params }: EditProjectPageProps) {
  const { id } = await params;
  const supabase = await createClient();

  // Ambil data proyek beserta kategori, technologies, dan daftar proyek lain (untuk informasi slot priority) secara paralel
  const [projectRes, categoriesRes, technologiesRes, existingProjectsRes] = await Promise.all([
    supabase
      .from('projects')
      .select('*, technologies(id, name, slug)')
      .eq('id', id)
      .single(),
    supabase.from('project_categories').select('*').order('name', { ascending: true }),
    supabase
      .from('technologies')
      .select('*, category:tech_categories(id, title, priority)')
      .order('name', { ascending: true }),
    supabase
      .from('projects')
      .select('id, title, priority, created_at')
      .order('priority', { ascending: true })
      .order('created_at', { ascending: false }),
  ]);

  if (projectRes.error || !projectRes.data) {
    notFound();
  }

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-xl font-bold font-mono tracking-tight text-foreground">
          Edit Project: {projectRes.data.title}
        </h1>
        <p className="text-xs text-muted">
          Update case study copy, cover asset, interactive gallery images, and synced technology tags.
        </p>
      </div>

      <ProjectForm
        project={projectRes.data}
        categories={categoriesRes.data || []}
        technologies={technologiesRes.data || []}
        existingProjects={existingProjectsRes.data || []}
      />
    </div>
  );
}
