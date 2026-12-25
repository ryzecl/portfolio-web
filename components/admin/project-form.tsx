// components/admin/project-form.tsx
'use client';

import React, { useState, useEffect, useActionState, useRef, useMemo } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { Project, ProjectCategory, ProjectActionState } from '@/types/projects';
import { Technology } from '@/types/tech-stack';
import {
  createProjectAction,
  updateProjectAction,
} from '@/app/admin/projects/actions';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronsUpDown,
  Image as ImageIcon,
  Link as LinkIcon,
  Loader2,
  Trash2,
  UploadCloud,
  X,
} from 'lucide-react';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from '@/components/ui/command';
import { TechIcon } from '@/components/ui/tech-icon';
import { DynamicPointList } from '@/components/ui/dynamic-point-list';
import { PrioritySlotPicker } from '@/components/admin/priority-slot-picker';
import { cn } from '@/lib/utils';

interface ProjectFormProps {
  project?: Project | null;
  categories: ProjectCategory[];
  technologies: Technology[];
  existingProjects?: Array<{ id: string; title: string; priority?: number | null }>;
}

type StepId = 1 | 2 | 3 | 4;

const STEP_ITEMS: Array<{
  id: StepId;
  title: string;
}> = [
  { id: 1, title: 'Core Info' },
  { id: 2, title: 'Visual Media' },
  { id: 3, title: 'Case Study' },
  { id: 4, title: 'Tech & Publish' },
];

function isValidOptionalUrl(val: string): boolean {
  const trimmed = val.trim();
  if (!trimmed) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function ProjectForm({
  project,
  categories,
  technologies,
  existingProjects = [],
}: ProjectFormProps) {
  const isEditing = Boolean(project?.id);
  const actionToUse = isEditing ? updateProjectAction : createProjectAction;
  const router = useRouter();

  const [state, formAction, isPending] = useActionState<ProjectActionState | null, FormData>(
    actionToUse,
    null
  );

  const [currentStep, setCurrentStep] = useState<StepId>(1);
  const [clientErrors, setClientErrors] = useState<Record<string, string>>({});
  const formTopRef = useRef<HTMLFormElement>(null);

  // Controlled States agar input tidak pernah hilang saat pindah step atau validasi gagal
  const [title, setTitle] = useState(project?.title || '');
  const [slug, setSlug] = useState(project?.slug || '');
  const [isSlugManual, setIsSlugManual] = useState(Boolean(project?.slug));
  const [categoryId, setCategoryId] = useState<string>(project?.category_id || '');
  const [role, setRole] = useState(project?.role || 'Full-Stack Developer');
  const [year, setYear] = useState(project?.year || '2026');
  const [status, setStatus] = useState<'Completed' | 'In Progress' | 'Archived'>(
    project?.status || 'Completed'
  );
  const [summary, setSummary] = useState(project?.summary || '');
  const [description, setDescription] = useState(project?.description || '');
  const [problem, setProblem] = useState(project?.problem || '');
  const [solution, setSolution] = useState(project?.solution || '');
  const [contribution, setContribution] = useState(project?.contribution || '');
  const [demoUrl, setDemoUrl] = useState(project?.demo_url || '');
  const [repoUrl, setRepoUrl] = useState(project?.repo_url || '');

  const defaultNewPriority = useMemo(() => {
    const activeCount = existingProjects.filter((p) => p.priority && p.priority > 0).length;
    return activeCount + 1;
  }, [existingProjects]);

  const [priority, setPriority] = useState<number>(
    project ? (project.priority ?? 0) : defaultNewPriority
  );

  // State Cover Image
  const [coverImageUrl, setCoverImageUrl] = useState(project?.cover_image || '');
  const [previewCover, setPreviewCover] = useState<string | null>(
    project?.cover_image || null
  );
  const [removeCover, setRemoveCover] = useState(false);
  const [fileSizeError, setFileSizeError] = useState<string | null>(null);
  const coverFileInputRef = useRef<HTMLInputElement>(null);

  // State Preview Images / Galeri Interaktif
  const [existingPreviews, setExistingPreviews] = useState<string[]>(
    project?.preview_images || []
  );
  const [newPreviewUrls, setNewPreviewUrls] = useState<string[]>([]);

  // State Many-to-Many Tags Teknologi
  const initialTechIds = project?.technologies?.map((t) => t.id) || [];
  const [selectedTechIds, setSelectedTechIds] = useState<string[]>(initialTechIds);
  const [techPopoverOpen, setTechPopoverOpen] = useState(false);

  const clearFieldError = (field: string) => {
    setClientErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  };

  const getFieldError = (field: string): string | undefined => {
    return clientErrors[field] || state?.errors?.[field];
  };

  // Kelompokkan teknologi berdasarkan kategori untuk tampilan CommandGroup
  const groupedTechnologies = useMemo(() => {
    const groups = new Map<string, { title: string; priority: number; items: Technology[] }>();
    for (const tech of technologies) {
      const catTitle = tech.category?.title || 'Other';
      const catPriority = tech.category?.priority ?? 999;
      if (!groups.has(catTitle)) {
        groups.set(catTitle, { title: catTitle, priority: catPriority, items: [] });
      }
      groups.get(catTitle)!.items.push(tech);
    }
    return Array.from(groups.values()).sort((a, b) => a.priority - b.priority);
  }, [technologies]);

  const selectedTechnologies = useMemo(
    () => technologies.filter((t) => selectedTechIds.includes(t.id)),
    [technologies, selectedTechIds]
  );

  // Cek kesiapan Step 1 secara reaktif untuk indikator checklist
  const isStep1Complete = useMemo(() => {
    return (
      title.trim().length >= 3 &&
      /^[a-z0-9-]+$/.test(slug.trim()) &&
      Boolean(categoryId && categoryId !== 'none') &&
      role.trim().length > 0 &&
      /^\d{4}$/.test(year.trim()) &&
      summary.trim().length >= 10
    );
  }, [title, slug, categoryId, role, year, summary]);

  const validateStep1Fields = (): boolean => {
    const errs: Record<string, string> = {};
    if (!title.trim()) {
      errs.title = 'Project title is required.';
    } else if (title.trim().length < 3) {
      errs.title = 'Project title must be at least 3 characters.';
    }

    if (!slug.trim()) {
      errs.slug = 'Slug URL is required.';
    } else if (!/^[a-z0-9-]+$/.test(slug.trim())) {
      errs.slug = 'Slug may only contain lowercase letters, numbers, and hyphens (-).';
    }

    if (!categoryId || categoryId === 'none') {
      errs.category_id = 'Project category is required.';
    }

    if (!role.trim()) {
      errs.role = 'Your role is required.';
    }

    if (!year.trim()) {
      errs.year = 'Year is required.';
    } else if (!/^\d{4}$/.test(year.trim())) {
      errs.year = 'Year must be a 4-digit number (e.g. 2026).';
    }

    if (!summary.trim()) {
      errs.summary = 'Short summary is required.';
    } else if (summary.trim().length < 10) {
      errs.summary = 'Summary must be at least 10 characters.';
    }

    if (Object.keys(errs).length > 0) {
      setClientErrors((prev) => ({ ...prev, ...errs }));
      return false;
    }
    return true;
  };

  const validateStep4Fields = (): boolean => {
    const errs: Record<string, string> = {};
    if (!isValidOptionalUrl(demoUrl)) {
      errs.demo_url = 'Live Demo URL must start with http:// or https://.';
    }
    if (!isValidOptionalUrl(repoUrl)) {
      errs.repo_url = 'Repository URL must start with http:// or https://.';
    }
    if (Object.keys(errs).length > 0) {
      setClientErrors((prev) => ({ ...prev, ...errs }));
      return false;
    }
    return true;
  };

  const scrollToFormTop = () => {
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const goToStep = (targetStep: StepId) => {
    if (targetStep === currentStep) return;
    // Saat membuat project baru, pastikan Step 1 (Core Info wajib) valid sebelum loncat ke step berikutnya
    if (!isEditing && currentStep === 1 && targetStep > 1) {
      if (!validateStep1Fields()) {
        toast.error('Complete required Core Info fields first', {
          description: 'Please fill in Title, Slug, Category, Role, Year, and Summary.',
        });
        return;
      }
    }
    setCurrentStep(targetStep);
    scrollToFormTop();
  };

  const handleNextStep = () => {
    if (currentStep === 1 && !validateStep1Fields()) {
      toast.error('Complete required Core Info fields first', {
        description: 'Please check the highlighted fields in Step 1.',
      });
      return;
    }
    if (currentStep < 4) {
      setCurrentStep((prev) => (prev + 1) as StepId);
      scrollToFormTop();
    }
  };

  const handlePrevStep = () => {
    if (currentStep > 1) {
      setCurrentStep((prev) => (prev - 1) as StepId);
      scrollToFormTop();
    }
  };

  // Handle Toast feedback & auto-jump ke step yang memiliki error server
  useEffect(() => {
    if (state?.success) {
      toast.success(isEditing ? 'Project updated successfully' : 'Project created successfully', {
        description: isEditing
          ? 'Your changes have been saved.'
          : 'New project published to your portfolio.',
      });
      router.push('/admin/projects');
      router.refresh();
    } else if (state?.error) {
      if (state.errors) {
        const errKeys = Object.keys(state.errors);
        if (
          errKeys.some((k) =>
            ['title', 'slug', 'category_id', 'role', 'year', 'summary'].includes(k)
          )
        ) {
          setCurrentStep(1);
        } else if (errKeys.some((k) => ['cover_file', 'preview_files'].includes(k))) {
          setCurrentStep(2);
        } else if (errKeys.some((k) => ['demo_url', 'repo_url', 'priority'].includes(k))) {
          setCurrentStep(4);
        }
      }
      toast.error('Failed to save project', {
        description: state.error,
      });
      scrollToFormTop();
    }
  }, [state, isEditing, router]);

  const stepHasError = (stepId: StepId): boolean => {
    const hasErr = (keys: string[]) => keys.some((k) => Boolean(getFieldError(k)));
    if (stepId === 1) {
      return hasErr(['title', 'slug', 'category_id', 'role', 'year', 'summary']);
    }
    if (stepId === 2) {
      return Boolean(fileSizeError) || hasErr(['cover_file', 'preview_files']);
    }
    if (stepId === 4) {
      return hasErr(['demo_url', 'repo_url', 'priority']);
    }
    return false;
  };

  const getStepMetaText = (stepId: StepId): string => {
    if (stepId === 1) {
      return isStep1Complete ? 'Complete' : 'Required';
    }
    if (stepId === 2) {
      const galleryTotal = existingPreviews.length + newPreviewUrls.length;
      const coverText = previewCover ? 'Cover set' : 'No cover';
      return galleryTotal > 0 ? `${coverText} · ${galleryTotal} gallery` : coverText;
    }
    if (stepId === 3) {
      const filledCount = [description, problem, solution, contribution].filter((v) =>
        v.trim()
      ).length;
      return filledCount > 0 ? `${filledCount} of 4 filled` : 'Optional';
    }
    const slotText =
      priority > 0 ? (priority <= 4 ? 'Featured' : 'Listed') : 'Catalog only';
    return `${selectedTechIds.length} tech · ${slotText}`;
  };

  const handleTitleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setTitle(val);
    clearFieldError('title');
    if (!isSlugManual) {
      const nextSlug = val
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)/g, '');
      setSlug(nextSlug);
      if (nextSlug) clearFieldError('slug');
    }
  };

  const handleSlugChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setSlug(val);
    clearFieldError('slug');
    setIsSlugManual(val.trim().length > 0);
  };

  const toggleTechnology = (techId: string) => {
    setSelectedTechIds((prev) =>
      prev.includes(techId) ? prev.filter((id) => id !== techId) : [...prev, techId]
    );
  };

  const handleCoverFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    setFileSizeError(null);
    if (file) {
      if (file.size > 10 * 1024 * 1024) {
        setFileSizeError('Cover file size must not exceed 10 MB.');
        e.target.value = '';
        return;
      }
      setRemoveCover(false);
      setPreviewCover(URL.createObjectURL(file));
    }
  };

  const handleCoverUrlChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setCoverImageUrl(val);
    if (val.trim()) {
      setRemoveCover(false);
      setPreviewCover(val.trim());
    } else if (!coverFileInputRef.current?.files?.length) {
      setPreviewCover(null);
      setRemoveCover(true);
    }
  };

  const handleRemoveCover = () => {
    setPreviewCover(null);
    setCoverImageUrl('');
    setRemoveCover(true);
    setFileSizeError(null);
    if (coverFileInputRef.current) {
      coverFileInputRef.current.value = '';
    }
  };

  const handlePreviewFilesChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (files && files.length > 0) {
      const urls = Array.from(files).map((f) => URL.createObjectURL(f));
      setNewPreviewUrls(urls);
    } else {
      setNewPreviewUrls([]);
    }
  };

  const handleRemoveExistingPreview = (indexToRemove: number) => {
    setExistingPreviews((prev) => prev.filter((_, idx) => idx !== indexToRemove));
  };

  const handleFormSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    const step1Ok = validateStep1Fields();
    const step4Ok = validateStep4Fields();
    if (!step1Ok) {
      e.preventDefault();
      setCurrentStep(1);
      toast.error('Missing required Core Info', {
        description: 'Please complete the highlighted fields in Step 1 before saving.',
      });
      scrollToFormTop();
      return;
    }
    if (!step4Ok) {
      e.preventDefault();
      setCurrentStep(4);
      toast.error('Invalid URL format', {
        description: 'Please check Demo or Repository URL in Step 4.',
      });
      scrollToFormTop();
    }
  };

  const handleFormKeyDown = (e: React.KeyboardEvent<HTMLFormElement>) => {
    if (e.key !== 'Enter') return;
    const target = e.target as HTMLElement;
    if (
      target.tagName === 'INPUT' &&
      (target as HTMLInputElement).type !== 'file' &&
      currentStep < 4 &&
      !techPopoverOpen
    ) {
      e.preventDefault();
      handleNextStep();
    }
  };

  const nextStepObj = STEP_ITEMS.find((s) => s.id === currentStep + 1);

  return (
    <form
      ref={formTopRef}
      action={formAction}
      onSubmit={handleFormSubmit}
      onKeyDown={handleFormKeyDown}
      noValidate
      encType="multipart/form-data"
      className="space-y-6 max-w-4xl"
    >
      {project?.id && <input type="hidden" name="id" value={project.id} />}
      {project?.cover_image && (
        <input
          type="hidden"
          name="existing_cover_image"
          value={project.cover_image}
        />
      )}
      <input
        type="hidden"
        name="remove_cover"
        value={removeCover ? 'true' : 'false'}
      />
      <input type="hidden" name="category_id" value={categoryId} />
      <input type="hidden" name="status" value={status} />
      <input
        type="hidden"
        name="existing_preview_images"
        value={JSON.stringify(existingPreviews)}
      />
      <input
        type="hidden"
        name="technology_ids"
        value={selectedTechIds.join(',')}
      />

      {/* Step Navigation (text-only, underline marks the active step) */}
      <nav aria-label="Project form steps" className="grid grid-cols-2 lg:grid-cols-4 border-b border-border">
        {STEP_ITEMS.map((step) => {
          const isActive = currentStep === step.id;
          const hasError = stepHasError(step.id);

          return (
            <button
              key={step.id}
              type="button"
              onClick={() => goToStep(step.id)}
              aria-current={isActive ? 'step' : undefined}
              className={cn(
                'min-h-12 px-1 py-3 -mb-px border-b-2 text-left transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent rounded-t-md',
                isActive
                  ? 'border-foreground'
                  : 'border-transparent hover:border-border'
              )}
            >
              <span
                className={cn(
                  'block text-xs font-semibold',
                  hasError
                    ? 'text-destructive'
                    : isActive
                      ? 'text-foreground'
                      : 'text-muted'
                )}
              >
                {step.title}
              </span>
              <span className="block text-[11px] text-muted truncate mt-0.5">
                {hasError ? 'Needs attention' : getStepMetaText(step.id)}
              </span>
            </button>
          );
        })}
      </nav>

      {/* Global Server Error Banner */}
      {state?.error && (
        <div className="flex items-start gap-2.5 p-4 rounded-xl bg-destructive/10 border border-destructive/20 text-destructive text-xs font-medium">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span className="font-semibold block">{state.error}</span>
        </div>
      )}

      {/* ==================== STEP 1: CORE INFORMATION ==================== */}
      <div
        className={cn(
          'p-6 rounded-2xl border border-border bg-surface space-y-5',
          currentStep !== 1 && 'hidden'
        )}
        aria-hidden={currentStep !== 1}
      >
        <div className="flex items-center justify-between border-b border-border/70 pb-3">
          <div>
            <h2 className="text-sm font-mono font-semibold text-foreground uppercase tracking-wider">
              Step 1 · Core Information
            </h2>
            <p className="text-xs text-muted mt-0.5">
              Essential identity, classification, and card summary for your project.
            </p>
          </div>
          <span className="text-[11px] font-mono text-muted">1 of 4</span>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          {/* Project Title */}
          <div className="space-y-1.5">
            <Label
              htmlFor="title"
              className={cn(
                'text-xs font-mono text-muted',
                getFieldError('title') && 'text-destructive font-semibold'
              )}
            >
              Project Title *
            </Label>
            <Input
              id="title"
              name="title"
              value={title}
              onChange={handleTitleChange}
              placeholder="e.g. Brava : Corporate Company Profile"
              className={cn(
                'bg-surface-raised border-border text-xs',
                getFieldError('title') && 'border-destructive focus-visible:ring-destructive'
              )}
            />
            {getFieldError('title') && (
              <p className="text-[11px] text-destructive font-mono flex items-center gap-1 mt-1">
                <AlertCircle className="w-3 h-3 shrink-0" />
                <span>{getFieldError('title')}</span>
              </p>
            )}
          </div>

          {/* Slug URL */}
          <div className="space-y-1.5">
            <Label
              htmlFor="slug"
              className={cn(
                'text-xs font-mono text-muted',
                getFieldError('slug') && 'text-destructive font-semibold'
              )}
            >
              Slug URL (Auto-generated from Title) *
            </Label>
            <Input
              id="slug"
              name="slug"
              value={slug}
              onChange={handleSlugChange}
              placeholder="brava"
              className={cn(
                'bg-surface-raised border-border font-mono text-xs',
                getFieldError('slug') && 'border-destructive focus-visible:ring-destructive'
              )}
            />
            {getFieldError('slug') && (
              <p className="text-[11px] text-destructive font-mono flex items-center gap-1 mt-1">
                <AlertCircle className="w-3 h-3 shrink-0" />
                <span>{getFieldError('slug')}</span>
              </p>
            )}
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          {/* Project Category */}
          <div className="space-y-1.5">
            <Label
              htmlFor="category_id"
              className={cn(
                'text-xs font-mono text-muted',
                getFieldError('category_id') && 'text-destructive font-semibold'
              )}
            >
              Project Category *
            </Label>
            <Select
              value={categoryId}
              onValueChange={(val) => {
                setCategoryId(val);
                clearFieldError('category_id');
              }}
            >
              <SelectTrigger
                className={cn(
                  'bg-surface-raised border-border text-xs w-full',
                  getFieldError('category_id') &&
                    'border-destructive focus-visible:ring-destructive'
                )}
              >
                <SelectValue placeholder="Select Category..." />
              </SelectTrigger>
              <SelectContent>
                {categories.length === 0 ? (
                  <SelectItem value="none" disabled className="text-xs text-muted">
                    No categories yet (add in Manage Categories)
                  </SelectItem>
                ) : (
                  categories.map((c) => (
                    <SelectItem key={c.id} value={c.id} className="text-xs">
                      {c.name}
                    </SelectItem>
                  ))
                )}
              </SelectContent>
            </Select>
            {getFieldError('category_id') && (
              <p className="text-[11px] text-destructive font-mono flex items-center gap-1 mt-1">
                <AlertCircle className="w-3 h-3 shrink-0" />
                <span>{getFieldError('category_id')}</span>
              </p>
            )}
          </div>

          {/* Role */}
          <div className="space-y-1.5">
            <Label
              htmlFor="role"
              className={cn(
                'text-xs font-mono text-muted',
                getFieldError('role') && 'text-destructive font-semibold'
              )}
            >
              Your Role *
            </Label>
            <Input
              id="role"
              name="role"
              value={role}
              onChange={(e) => {
                setRole(e.target.value);
                clearFieldError('role');
              }}
              placeholder="e.g. Frontend Lead, Full-Stack"
              className={cn(
                'bg-surface-raised border-border text-xs',
                getFieldError('role') && 'border-destructive focus-visible:ring-destructive'
              )}
            />
            {getFieldError('role') && (
              <p className="text-[11px] text-destructive font-mono flex items-center gap-1 mt-1">
                <AlertCircle className="w-3 h-3 shrink-0" />
                <span>{getFieldError('role')}</span>
              </p>
            )}
          </div>

          {/* Year & Status */}
          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1.5">
              <Label
                htmlFor="year"
                className={cn(
                  'text-xs font-mono text-muted',
                  getFieldError('year') && 'text-destructive font-semibold'
                )}
              >
                Year *
              </Label>
              <Input
                id="year"
                name="year"
                value={year}
                onChange={(e) => {
                  setYear(e.target.value);
                  clearFieldError('year');
                }}
                placeholder="2026"
                className={cn(
                  'bg-surface-raised border-border text-xs font-mono',
                  getFieldError('year') && 'border-destructive focus-visible:ring-destructive'
                )}
              />
              {getFieldError('year') && (
                <p className="text-[11px] text-destructive font-mono flex items-center gap-1 mt-1">
                  <AlertCircle className="w-3 h-3 shrink-0" />
                  <span>{getFieldError('year')}</span>
                </p>
              )}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="status" className="text-xs font-mono text-muted">
                Status
              </Label>
              <Select value={status} onValueChange={(val: any) => setStatus(val)}>
                <SelectTrigger className="bg-surface-raised border-border text-xs w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Completed" className="text-xs">Completed</SelectItem>
                  <SelectItem value="In Progress" className="text-xs">In Progress</SelectItem>
                  <SelectItem value="Archived" className="text-xs">Archived</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </div>

        {/* Short Summary */}
        <div className="space-y-1.5">
          <Label
            htmlFor="summary"
            className={cn(
              'text-xs font-mono text-muted',
              getFieldError('summary') && 'text-destructive font-semibold'
            )}
          >
            Short Summary *
          </Label>
          <Textarea
            id="summary"
            name="summary"
            value={summary}
            onChange={(e) => {
              setSummary(e.target.value);
              clearFieldError('summary');
            }}
            placeholder="A concise 1-2 sentence overview for cards and SEO metadata..."
            rows={3}
            className={cn(
              'bg-surface-raised border-border text-xs',
              getFieldError('summary') && 'border-destructive focus-visible:ring-destructive'
            )}
          />
          {getFieldError('summary') && (
            <p className="text-[11px] text-destructive font-mono flex items-center gap-1 mt-1">
              <AlertCircle className="w-3 h-3 shrink-0" />
              <span>{getFieldError('summary')}</span>
            </p>
          )}
        </div>
      </div>

      {/* ==================== STEP 2: VISUAL ASSETS ==================== */}
      <div
        className={cn(
          'p-6 rounded-2xl border border-border bg-surface space-y-6',
          currentStep !== 2 && 'hidden'
        )}
        aria-hidden={currentStep !== 2}
      >
        <div className="flex items-center justify-between border-b border-border/70 pb-3">
          <div>
            <h2 className="text-sm font-mono font-semibold text-foreground uppercase tracking-wider">
              Step 2 · Visual Media
            </h2>
            <p className="text-xs text-muted mt-0.5">
              Upload image files directly or provide local asset paths / external URLs.
            </p>
          </div>
          <span className="text-[11px] font-mono text-muted">2 of 4</span>
        </div>

        {/* 2.1 Main Cover Image */}
        <div className="p-4 rounded-xl border border-border bg-surface-raised space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-mono font-semibold text-foreground">
              A. Primary Cover Image (Homepage &amp; Catalog Cards)
            </span>
            <span className="text-[11px] font-mono text-muted">16:9 / 16:10 Ratio</span>
          </div>

          <div className="grid gap-6 sm:grid-cols-2 items-start">
            <div className="space-y-3">
              <div className="space-y-1.5">
                <Label htmlFor="cover_file" className="text-xs font-mono text-muted">
                  Option 1: Upload Cover File (PNG, JPG, WebP)
                </Label>
                <Input
                  ref={coverFileInputRef}
                  id="cover_file"
                  name="cover_file"
                  type="file"
                  accept="image/*"
                  onChange={handleCoverFileChange}
                  className="bg-surface border-border text-xs cursor-pointer"
                />
                {(fileSizeError || getFieldError('cover_file')) && (
                  <p className="text-[11px] text-destructive font-mono flex items-center gap-1 mt-1">
                    <AlertCircle className="w-3 h-3 shrink-0" />
                    <span>{fileSizeError || getFieldError('cover_file')}</span>
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label
                  htmlFor="cover_image_url"
                  className="text-xs font-mono text-muted flex items-center gap-1"
                >
                  <LinkIcon className="w-3 h-3 text-accent dark:text-blue-400" />
                  <span>Option 2: Direct Image URL / Local Path</span>
                </Label>
                <Input
                  id="cover_image_url"
                  name="cover_image_url"
                  value={coverImageUrl}
                  onChange={handleCoverUrlChange}
                  placeholder="e.g. /images/projects/brava-compro/brava-compro.jpg"
                  className="bg-surface border-border text-xs font-mono"
                />
                <p className="text-[11px] text-muted">
                  Works with local files inside <code>public/</code> or external CDN links.
                </p>
              </div>
            </div>

            {/* Cover Preview Box */}
            <div className="relative aspect-video rounded-xl border border-dashed border-border bg-surface overflow-hidden flex items-center justify-center group">
              {previewCover ? (
                <>
                  <img
                    src={previewCover}
                    alt="Cover Preview"
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-background/80 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity flex items-center justify-center p-2">
                    <button
                      type="button"
                      onClick={handleRemoveCover}
                      className="px-3 py-1.5 rounded bg-destructive text-destructive-foreground text-xs font-mono flex items-center gap-1.5 shadow-sm hover:opacity-90 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Remove Cover</span>
                    </button>
                  </div>
                </>
              ) : (
                <div className="flex flex-col items-center gap-1.5 text-muted text-xs font-mono">
                  <ImageIcon className="w-6 h-6" />
                  <span>No cover selected</span>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* 2.2 Interactive Detail Gallery */}
        <div className="p-4 rounded-xl border border-border bg-surface-raised space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="space-y-0.5">
              <span className="text-xs font-mono font-semibold text-foreground flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-accent dark:bg-blue-400" />
                B. Interactive Detail Gallery (Optional)
              </span>
              <p className="text-[11px] text-muted">
                Displayed in the swipeable media viewer carousel on <code>/projects/[slug]</code>.
              </p>
            </div>
            <Badge variant="outline" className="text-xs font-mono">
              {existingPreviews.length + newPreviewUrls.length} Additional Slides
            </Badge>
          </div>

          <div className="space-y-2">
            <Label
              htmlFor="preview_files"
              className="text-xs font-mono text-muted flex items-center gap-2"
            >
              <UploadCloud className="w-3.5 h-3.5 text-accent dark:text-blue-400" />
              <span>Upload Gallery Images (Select one or multiple files)</span>
            </Label>
            <Input
              id="preview_files"
              name="preview_files"
              type="file"
              multiple
              accept="image/*"
              onChange={handlePreviewFilesChange}
              className="bg-surface border-border text-xs cursor-pointer"
            />
          </div>

          {existingPreviews.length > 0 && (
            <div className="space-y-2 pt-3 border-t border-border/60">
              <span className="text-[11px] font-mono text-muted uppercase tracking-wider block">
                Saved Gallery Images ({existingPreviews.length}):
              </span>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {existingPreviews.map((url, idx) => (
                  <div
                    key={idx}
                    className="relative aspect-video rounded-lg border border-border overflow-hidden group bg-surface"
                  >
                    <img
                      src={url}
                      alt={`Detail Image ${idx + 1}`}
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute inset-0 bg-background/80 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity flex items-center justify-center p-2">
                      <button
                        type="button"
                        onClick={() => handleRemoveExistingPreview(idx)}
                        className="px-2.5 py-1 rounded bg-destructive text-destructive-foreground text-[10px] font-mono flex items-center gap-1.5 shadow-sm hover:opacity-90 cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                        <span>Remove</span>
                      </button>
                    </div>
                    <span className="absolute bottom-1 right-1 px-1.5 py-0.5 rounded bg-background/80 text-[9px] font-mono text-muted">
                      #{idx + 1}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {newPreviewUrls.length > 0 && (
            <div className="space-y-2 pt-3 border-t border-border/60">
              <span className="text-[11px] font-mono text-accent-strong dark:text-blue-400 uppercase tracking-wider block font-semibold">
                Newly Selected Files ({newPreviewUrls.length}):
              </span>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {newPreviewUrls.map((url, idx) => (
                  <div
                    key={idx}
                    className="relative aspect-video rounded-lg border border-accent/40 overflow-hidden bg-surface"
                  >
                    <img
                      src={url}
                      alt={`New file ${idx + 1}`}
                      className="w-full h-full object-cover"
                    />
                    <span className="absolute top-1 left-1 px-1.5 py-0.5 rounded bg-accent-strong text-[9px] font-mono text-white font-bold">
                      New #{idx + 1}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ==================== STEP 3: CASE STUDY & ARCHITECTURE ==================== */}
      <div
        className={cn(
          'p-6 rounded-2xl border border-border bg-surface space-y-5',
          currentStep !== 3 && 'hidden'
        )}
        aria-hidden={currentStep !== 3}
      >
        <div className="flex items-center justify-between border-b border-border/70 pb-3">
          <div>
            <h2 className="text-sm font-mono font-semibold text-foreground uppercase tracking-wider">
              Step 3 · Case Study &amp; Architecture
            </h2>
            <p className="text-xs text-muted mt-0.5">
              Document engineering context, problem-solving approach, highlights, and pipeline topology.
            </p>
          </div>
          <span className="text-[11px] font-mono text-muted">3 of 4</span>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="description" className="text-xs font-mono text-muted">
            Comprehensive Narrative Description
          </Label>
          <Textarea
            id="description"
            name="description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Full background and architectural context of the project..."
            rows={3}
            className="bg-surface-raised border-border text-xs"
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="problem" className="text-xs font-mono text-muted">
              Problem Statement &amp; Bottlenecks
            </Label>
            <Textarea
              id="problem"
              name="problem"
              value={problem}
              onChange={(e) => setProblem(e.target.value)}
              placeholder="Key operational problems or technical bottlenecks solved..."
              rows={3}
              className="bg-surface-raised border-border text-xs"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="solution" className="text-xs font-mono text-muted">
              Engineered Solution
            </Label>
            <Textarea
              id="solution"
              name="solution"
              value={solution}
              onChange={(e) => setSolution(e.target.value)}
              placeholder="Architectural design, system patterns, and technical execution..."
              rows={3}
              className="bg-surface-raised border-border text-xs"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="contribution" className="text-xs font-mono text-muted">
            Engineering Role &amp; Ownership
          </Label>
          <Textarea
            id="contribution"
            name="contribution"
            value={contribution}
            onChange={(e) => setContribution(e.target.value)}
            placeholder="Your direct responsibilities across database design, API, UI, deployment..."
            rows={2}
            className="bg-surface-raised border-border text-xs"
          />
        </div>

        <div className="space-y-6 pt-1">
          <DynamicPointList
            label="Key Project Highlights"
            name="highlights"
            initialItems={project?.highlights}
            placeholderKey="Tag / Feature (optional)"
            placeholderValue="Verified feature implemented in the application..."
            description="Add bullet points highlighting real features and technical capabilities."
          />

          <DynamicPointList
            label="Architecture Pipeline Stages"
            name="architecture"
            initialItems={project?.architecture}
            placeholderKey="Layer (optional, e.g. Frontend, API, Database)"
            placeholderValue="Sequential architecture stage or component..."
            description="Stages rendered inside the horizontal pipeline topology on the case study page."
          />
        </div>
      </div>

      {/* ==================== STEP 4: TECH STACK, LINKS & PUBLISH ==================== */}
      <div
        className={cn('space-y-6', currentStep !== 4 && 'hidden')}
        aria-hidden={currentStep !== 4}
      >
        {/* 4A: Technologies Multi-Select */}
        <div className="p-6 rounded-2xl border border-border bg-surface space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/70 pb-3">
            <div>
              <h2 className="text-sm font-mono font-semibold text-foreground uppercase tracking-wider">
                Step 4 · Tech Stack, Links &amp; Visibility ({selectedTechIds.length} Tech Selected)
              </h2>
              <p className="text-xs text-muted mt-0.5">
                Tag technologies used, attach external links, and pick the homepage display slot.
              </p>
            </div>
            <div className="flex items-center gap-3">
              {selectedTechIds.length > 0 && (
                <button
                  type="button"
                  onClick={() => setSelectedTechIds([])}
                  className="text-[11px] font-mono text-muted hover:text-destructive transition-colors cursor-pointer"
                >
                  Clear Tech
                </button>
              )}
              <span className="text-[11px] font-mono text-muted">4 of 4</span>
            </div>
          </div>

          <Popover open={techPopoverOpen} onOpenChange={setTechPopoverOpen}>
            <PopoverTrigger asChild>
              <Button
                type="button"
                variant="outline"
                role="combobox"
                aria-expanded={techPopoverOpen}
                className="w-full justify-between bg-surface-raised border-border hover:bg-surface-raised/80 hover:border-foreground/30 text-xs font-mono h-10 px-3.5 cursor-pointer"
              >
                <span className="truncate text-muted">
                  {selectedTechIds.length > 0
                    ? `${selectedTechIds.length} technologies selected (click to search or add more)`
                    : 'Search and select technologies (e.g. Next.js, Laravel, Tailwind)...'}
                </span>
                <ChevronsUpDown className="ml-2 h-3.5 w-3.5 shrink-0 text-muted opacity-70" />
              </Button>
            </PopoverTrigger>
            <PopoverContent
              align="start"
              className="w-(--radix-popover-trigger-width) p-0 rounded-xl border border-border bg-surface shadow-2xl backdrop-blur-none"
            >
              <Command>
                <CommandInput placeholder="Type technology name or category..." />
                <CommandList className="max-h-72">
                  <CommandEmpty>No technology found.</CommandEmpty>
                  {groupedTechnologies.map((group, groupIdx) => (
                    <React.Fragment key={group.title}>
                      {groupIdx > 0 && <CommandSeparator />}
                      <CommandGroup heading={group.title}>
                        {group.items.map((tech) => {
                          const isSelected = selectedTechIds.includes(tech.id);
                          return (
                            <CommandItem
                              key={tech.id}
                              value={`${tech.name} ${tech.slug} ${group.title}`}
                              onSelect={() => toggleTechnology(tech.id)}
                              className="flex items-center justify-between gap-2 px-2.5 py-2 text-xs font-mono cursor-pointer"
                            >
                              <div className="flex items-center gap-2.5 truncate">
                                <div
                                  className={cn(
                                    'flex h-4 w-4 shrink-0 items-center justify-center rounded border transition-colors',
                                    isSelected
                                      ? 'bg-accent-strong border-accent-strong text-white'
                                      : 'border-border bg-surface-raised'
                                  )}
                                >
                                  <Check
                                    className={cn(
                                      'h-3 w-3 transition-opacity',
                                      isSelected ? 'opacity-100' : 'opacity-0'
                                    )}
                                  />
                                </div>
                                <TechIcon
                                  name={tech.icon_key || tech.name}
                                  className="w-3.5 h-3.5 shrink-0"
                                />
                                <span
                                  className={cn(
                                    'truncate',
                                    isSelected && 'font-semibold text-foreground'
                                  )}
                                >
                                  {tech.name}
                                </span>
                              </div>
                              {isSelected && (
                                <Badge
                                  variant="outline"
                                  className="text-[10px] font-mono border-accent/40 text-accent-strong dark:text-blue-400 bg-accent/10 px-1.5 py-0"
                                >
                                  Selected
                                </Badge>
                              )}
                            </CommandItem>
                          );
                        })}
                      </CommandGroup>
                    </React.Fragment>
                  ))}
                </CommandList>
              </Command>
            </PopoverContent>
          </Popover>

          {selectedTechnologies.length > 0 ? (
            <div className="flex flex-wrap gap-2 pt-1">
              {selectedTechnologies.map((tech) => (
                <Badge
                  key={tech.id}
                  variant="secondary"
                  className="pl-2.5 pr-1.5 py-1 gap-1.5 rounded-lg bg-accent/15 border border-accent/40 text-foreground font-mono text-xs flex items-center"
                >
                  <TechIcon
                    name={tech.icon_key || tech.name}
                    className="w-3.5 h-3.5 shrink-0"
                  />
                  <span>{tech.name}</span>
                  <button
                    type="button"
                    onClick={() => toggleTechnology(tech.id)}
                    aria-label={`Remove ${tech.name}`}
                    className="ml-0.5 p-0.5 rounded hover:bg-accent/20 text-muted hover:text-foreground transition-colors cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </Badge>
              ))}
            </div>
          ) : (
            <p className="text-[11px] font-mono text-muted">
              No technologies selected yet.
            </p>
          )}
        </div>

        {/* 4B: Links & Priority Slot Picker */}
        <div className="p-6 rounded-2xl border border-border bg-surface space-y-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label
                htmlFor="demo_url"
                className={cn(
                  'text-xs font-mono text-muted',
                  getFieldError('demo_url') && 'text-destructive font-semibold'
                )}
              >
                Live Demo URL (Optional)
              </Label>
              <Input
                id="demo_url"
                name="demo_url"
                type="text"
                value={demoUrl}
                onChange={(e) => {
                  setDemoUrl(e.target.value);
                  clearFieldError('demo_url');
                }}
                placeholder="https://brava.id"
                className={cn(
                  'bg-surface-raised border-border font-mono text-xs',
                  getFieldError('demo_url') &&
                    'border-destructive focus-visible:ring-destructive'
                )}
              />
              {getFieldError('demo_url') && (
                <p className="text-[11px] text-destructive font-mono flex items-center gap-1 mt-1">
                  <AlertCircle className="w-3 h-3 shrink-0" />
                  <span>{getFieldError('demo_url')}</span>
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label
                htmlFor="repo_url"
                className={cn(
                  'text-xs font-mono text-muted',
                  getFieldError('repo_url') && 'text-destructive font-semibold'
                )}
              >
                Source Code Repository URL (Optional)
              </Label>
              <Input
                id="repo_url"
                name="repo_url"
                type="text"
                value={repoUrl}
                onChange={(e) => {
                  setRepoUrl(e.target.value);
                  clearFieldError('repo_url');
                }}
                placeholder="https://github.com/ryzecl/brava"
                className={cn(
                  'bg-surface-raised border-border font-mono text-xs',
                  getFieldError('repo_url') &&
                    'border-destructive focus-visible:ring-destructive'
                )}
              />
              {getFieldError('repo_url') && (
                <p className="text-[11px] text-destructive font-mono flex items-center gap-1 mt-1">
                  <AlertCircle className="w-3 h-3 shrink-0" />
                  <span>{getFieldError('repo_url')}</span>
                </p>
              )}
            </div>
          </div>

          <PrioritySlotPicker
            name="priority"
            label="Landing Page & Catalog Order"
            value={priority}
            onChange={setPriority}
            existingItems={existingProjects.map((p) => ({
              id: p.id,
              label: p.title,
              priority: p.priority,
            }))}
            currentItemId={project?.id}
            currentItemLabel={title.trim() || 'Untitled New Project'}
            allowZero={true}
            featuredLimit={4}
            zeroOptionLabel="Catalog Only (Not Featured on Homepage Grid)"
            helperText="Top 4 items appear on the homepage Featured Projects grid. Click Change Order to adjust."
          />
        </div>
      </div>

      {/* Step Navigation & Submit Bar */}
      <div className="p-4 rounded-2xl border border-border bg-surface flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          {currentStep > 1 ? (
            <Button
              type="button"
              variant="outline"
              onClick={handlePrevStep}
              disabled={isPending}
              className="font-mono text-xs cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5 mr-1.5" />
              <span>Previous</span>
            </Button>
          ) : null}

          <Link
            href="/admin/projects"
            className="inline-flex items-center gap-1.5 px-2 py-1.5 text-xs text-muted hover:text-foreground font-mono transition-colors"
          >
            {currentStep === 1 && <ArrowLeft className="w-3.5 h-3.5" />}
            <span>Cancel</span>
          </Link>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2.5">
          {currentStep < 4 && (
            <Button
              type="button"
              variant={isEditing ? 'outline' : 'primary'}
              onClick={handleNextStep}
              disabled={isPending}
              className="font-mono text-xs cursor-pointer"
            >
              <span>Next: {nextStepObj?.title}</span>
              <ArrowRight className="w-3.5 h-3.5 ml-1.5" />
            </Button>
          )}

          {(currentStep === 4 || isEditing) && (
            <Button
              type="submit"
              disabled={isPending}
              className="px-5 font-mono text-xs cursor-pointer"
            >
              {isPending ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 mr-2 animate-spin" />
                  <span>Saving Project...</span>
                </>
              ) : isEditing ? (
                <span>Update Project</span>
              ) : (
                <span>Publish Project</span>
              )}
            </Button>
          )}
        </div>
      </div>
    </form>
  );
}
