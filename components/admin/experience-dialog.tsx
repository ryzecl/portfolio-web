// components/admin/experience-dialog.tsx
'use client';

import React, { useActionState, useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { ExperienceItem, GenericActionState } from '@/types/credentials';
import { upsertExperienceAction } from '@/app/admin/experience/actions';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Loader2, AlertCircle, GitBranch } from 'lucide-react';
import { DynamicPointList } from '@/components/ui/dynamic-point-list';
import { DatePicker } from '@/components/ui/date-picker';
import { PrioritySlotPicker } from '@/components/admin/priority-slot-picker';
import { cn } from '@/lib/utils';

export interface CompanyPrefill {
  organization: string;
  industry?: string | null;
  organization_url?: string | null;
  priority?: number;
}

interface ExperienceDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  experience?: ExperienceItem | null;
  prefillCompany?: CompanyPrefill | null;
  existingExperiences?: ExperienceItem[];
}

function normalizeOrgKey(val?: string | null): string {
  return (val || '').trim().toLowerCase().replace(/\s+/g, ' ');
}

function ExperienceFormContent({
  experience,
  prefillCompany,
  existingExperiences = [],
  onClose,
}: {
  experience?: ExperienceItem | null;
  prefillCompany?: CompanyPrefill | null;
  existingExperiences?: ExperienceItem[];
  onClose: () => void;
}) {
  const [state, formAction, isPending] = useActionState<GenericActionState | null, FormData>(
    upsertExperienceAction,
    null
  );

  const [role, setRole] = useState(experience?.role || '');
  const [organization, setOrganization] = useState(
    experience?.organization || prefillCompany?.organization || ''
  );
  const [industry, setIndustry] = useState(
    experience?.industry || experience?.location || prefillCompany?.industry || ''
  );
  const [organizationUrl, setOrganizationUrl] = useState(
    experience?.organization_url || prefillCompany?.organization_url || ''
  );
  const [priority, setPriority] = useState<number>(
    experience?.priority ?? prefillCompany?.priority ?? 1
  );
  const [description, setDescription] = useState(experience?.description || '');
  const [isCurrent, setIsCurrent] = useState(
    experience ? (experience.is_current ?? !experience.end_date) : true
  );
  const [startDate, setStartDate] = useState<Date | undefined>(
    experience?.start_date ? new Date(experience.start_date) : undefined
  );
  const [endDate, setEndDate] = useState<Date | undefined>(
    experience?.end_date ? new Date(experience.end_date) : undefined
  );

  // Build deduplicated list of existing organizations for 1-click autofill
  const uniqueCompanies = useMemo(() => {
    const map = new Map<
      string,
      {
        organization: string;
        industry: string;
        organization_url: string;
        priority: number;
        count: number;
      }
    >();

    for (const item of existingExperiences) {
      const key = normalizeOrgKey(item.organization);
      if (!key) continue;
      const existing = map.get(key);
      if (existing) {
        existing.count += 1;
        if (!existing.industry && (item.industry || item.location)) {
          existing.industry = item.industry || item.location || '';
        }
        if (!existing.organization_url && item.organization_url) {
          existing.organization_url = item.organization_url;
        }
      } else {
        map.set(key, {
          organization: item.organization.trim(),
          industry: item.industry || item.location || '',
          organization_url: item.organization_url || '',
          priority: item.priority ?? 1,
          count: 1,
        });
      }
    }

    return Array.from(map.values());
  }, [existingExperiences]);

  // Count how many other roles share the currently typed organization
  const matchingOtherRolesCount = useMemo(() => {
    const currentKey = normalizeOrgKey(organization);
    if (!currentKey) return 0;
    return existingExperiences.filter(
      (item) => item.id !== experience?.id && normalizeOrgKey(item.organization) === currentKey
    ).length;
  }, [organization, existingExperiences, experience?.id]);

  useEffect(() => {
    if (state?.success) {
      toast.success(experience ? 'Experience updated' : 'Experience created', {
        description: experience
          ? `Changes saved for "${role}".`
          : `Work experience "${role}" created successfully.`,
      });
      onClose();
    } else if (state?.error && !state?.errors) {
      toast.error('Failed to save experience', {
        description: state.error,
      });
    }
  }, [state, onClose, experience, role]);

  return (
    <>
      <DialogHeader>
        <DialogTitle className="font-mono text-foreground text-lg">
          {experience
            ? 'Edit Work Experience'
            : prefillCompany
              ? `Add Role at ${prefillCompany.organization}`
              : 'Add Work Experience'}
        </DialogTitle>
        <DialogDescription className="text-muted text-xs">
          {prefillCompany && !experience
            ? 'Add a new role or promotion with its own dates, responsibilities, and tech stack. Roles under the same company automatically group into one timeline.'
            : 'Professional career history displayed on the portfolio timeline.'}
        </DialogDescription>
      </DialogHeader>

      <form action={formAction} noValidate className="space-y-5 pt-2">
        {experience?.id && <input type="hidden" name="id" value={experience.id} />}

        {state?.error && !state?.errors && (
          <div className="flex items-center gap-2 p-3 text-xs rounded-lg bg-destructive/10 border border-destructive/20 text-destructive font-medium">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{state.error}</span>
          </div>
        )}

        {/* 1. Position / Role */}
        <div className="space-y-1.5">
          <Label
            htmlFor="exp-role"
            className={cn(
              'text-xs font-mono text-muted',
              state?.errors?.role && 'text-destructive font-semibold'
            )}
          >
            Position / Title *
          </Label>
          <Input
            id="exp-role"
            name="role"
            value={role}
            onChange={(e) => setRole(e.target.value)}
            placeholder="e.g. Co-founder · Full-Stack Developer"
            className={cn(
              'bg-surface-raised border-border text-sm font-semibold',
              state?.errors?.role && 'border-destructive focus-visible:ring-destructive'
            )}
          />
          {state?.errors?.role && (
            <p className="text-[11px] text-destructive font-mono flex items-center gap-1 mt-1">
              <AlertCircle className="w-3 h-3 shrink-0" />
              <span>{state.errors.role}</span>
            </p>
          )}
        </div>

        {/* 2. Organization & Industry */}
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label
              htmlFor="exp-org"
              className={cn(
                'text-xs font-mono text-muted',
                state?.errors?.organization && 'text-destructive font-semibold'
              )}
            >
              Organization / Company *
            </Label>
            <Input
              id="exp-org"
              name="organization"
              value={organization}
              onChange={(e) => setOrganization(e.target.value)}
              placeholder="e.g. JDNirwana"
              className={cn(
                'bg-surface-raised border-border text-xs',
                state?.errors?.organization && 'border-destructive focus-visible:ring-destructive'
              )}
            />
            {state?.errors?.organization && (
              <p className="text-[11px] text-destructive font-mono flex items-center gap-1 mt-1">
                <AlertCircle className="w-3 h-3 shrink-0" />
                <span>{state.errors.organization}</span>
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="exp-industry" className="text-xs font-mono text-muted">
              Industry / Sector
            </Label>
            <Input
              id="exp-industry"
              name="industry"
              value={industry}
              onChange={(e) => setIndustry(e.target.value)}
              placeholder="e.g. Software Development Agency"
              className="bg-surface-raised border-border text-xs"
            />
          </div>
        </div>

        {/* Existing Companies Quick-Pick & Auto-Grouping Notice */}
        {(uniqueCompanies.length > 0 || matchingOtherRolesCount > 0) && (
          <div className="space-y-2">
            {!experience && uniqueCompanies.length > 0 && (
              <div className="space-y-1">
                <span className="text-[10px] font-mono text-muted block">
                  Same company promotion / role change? Click to autofill exact company info:
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {uniqueCompanies.map((comp) => {
                    const isSelected =
                      normalizeOrgKey(organization) === normalizeOrgKey(comp.organization);
                    return (
                      <button
                        key={comp.organization}
                        type="button"
                        onClick={() => {
                          setOrganization(comp.organization);
                          if (comp.industry) setIndustry(comp.industry);
                          if (comp.organization_url) setOrganizationUrl(comp.organization_url);
                          setPriority(comp.priority);
                        }}
                        className={cn(
                          'px-2.5 py-1 rounded-md border text-[11px] font-mono transition-colors cursor-pointer',
                          isSelected
                            ? 'bg-accent/15 border-accent/40 text-accent-strong dark:text-blue-400 font-semibold'
                            : 'bg-surface-raised hover:bg-accent/10 hover:border-accent/30 border-border text-muted hover:text-foreground'
                        )}
                      >
                        +{comp.organization}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {matchingOtherRolesCount > 0 && (
              <div className="flex items-start gap-2 p-2.5 rounded-lg bg-accent/10 border border-accent/20 text-[11px] text-foreground/90">
                <GitBranch className="w-3.5 h-3.5 text-accent dark:text-blue-400 shrink-0 mt-0.5" />
                <span>
                  <strong className="font-semibold">Role Progression Active:</strong> This entry will automatically group with{' '}
                  {matchingOtherRolesCount} other {matchingOtherRolesCount === 1 ? 'role' : 'roles'} at{' '}
                  <strong className="font-semibold">{organization.trim()}</strong> into one combined company timeline on the public page, while keeping its own dates and bullet points separate.
                </span>
              </div>
            )}
          </div>
        )}

        {/* 3. Company Website & Priority Slot Picker */}
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label
              htmlFor="exp-url"
              className={cn(
                'text-xs font-mono text-muted',
                state?.errors?.organization_url && 'text-destructive font-semibold'
              )}
            >
              Company Website (Optional)
            </Label>
            <Input
              id="exp-url"
              name="organization_url"
              type="text"
              value={organizationUrl}
              onChange={(e) => setOrganizationUrl(e.target.value)}
              placeholder="https://example.com"
              className={cn(
                'bg-surface-raised border-border font-mono text-xs',
                state?.errors?.organization_url && 'border-destructive focus-visible:ring-destructive'
              )}
            />
            {state?.errors?.organization_url && (
              <p className="text-[11px] text-destructive font-mono flex items-center gap-1 mt-1">
                <AlertCircle className="w-3 h-3 shrink-0" />
                <span>{state.errors.organization_url}</span>
              </p>
            )}
          </div>

          <PrioritySlotPicker
            name="priority"
            label="Company Timeline Order"
            value={priority}
            onChange={setPriority}
            existingItems={uniqueCompanies.map((comp) => ({
              id: normalizeOrgKey(comp.organization),
              label:
                comp.count > 1
                  ? `${comp.organization} (${comp.count} roles)`
                  : comp.organization,
              priority: comp.priority,
            }))}
            currentItemId={
              normalizeOrgKey(organization) &&
              uniqueCompanies.some(
                (c) => normalizeOrgKey(c.organization) === normalizeOrgKey(organization)
              )
                ? normalizeOrgKey(organization)
                : experience
                  ? normalizeOrgKey(experience.organization)
                  : undefined
            }
            currentItemLabel={
              organization.trim() || role.trim() || 'New Work Experience'
            }
            allowZero={false}
            helperText="Orders companies top-to-bottom on the Experiences section. Click Change Order to adjust."
          />
        </div>

        {/* 4. Period */}
        <div className="p-4 rounded-xl border border-border bg-surface-raised/40 space-y-3">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label
                htmlFor="exp-start"
                className={cn(
                  'text-xs font-mono text-muted',
                  state?.errors?.start_date && 'text-destructive font-semibold'
                )}
              >
                Start Date *
              </Label>
              <DatePicker
                name="start_date"
                value={startDate}
                onChange={setStartDate}
                placeholder="Select start date"
                displayFormat="MMM yyyy"
                className={cn(state?.errors?.start_date && 'border-destructive')}
              />
              {state?.errors?.start_date && (
                <p className="text-[11px] text-destructive font-mono flex items-center gap-1 mt-1">
                  <AlertCircle className="w-3 h-3 shrink-0" />
                  <span>{state.errors.start_date}</span>
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label
                htmlFor="exp-end"
                className={cn(
                  'text-xs font-mono text-muted',
                  state?.errors?.end_date && 'text-destructive font-semibold'
                )}
              >
                End Date
              </Label>
              <DatePicker
                name="end_date"
                value={endDate}
                onChange={setEndDate}
                disabled={isCurrent}
                disabledPlaceholder="Present (Currently Active)"
                placeholder="Select end date"
                displayFormat="MMM yyyy"
                allowClear
                className={cn(state?.errors?.end_date && 'border-destructive')}
              />
              {state?.errors?.end_date && (
                <p className="text-[11px] text-destructive font-mono flex items-center gap-1 mt-1">
                  <AlertCircle className="w-3 h-3 shrink-0" />
                  <span>{state.errors.end_date}</span>
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center justify-between pt-1">
            <div className="space-y-0.5">
              <Label htmlFor="exp-current" className="text-xs font-medium cursor-pointer">
                Currently Working Here (Present)
              </Label>
              <p className="text-[11px] text-muted">
                If active or end date is empty, status will display as &quot;Present&quot;.
              </p>
            </div>
            <Switch
              id="exp-current"
              name="is_current"
              checked={isCurrent}
              onCheckedChange={(checked) => {
                setIsCurrent(checked);
                if (checked) {
                  setEndDate(undefined);
                }
              }}
            />
          </div>
        </div>

        {/* 5. Role Summary */}
        <div className="space-y-1.5">
          <Label htmlFor="exp-desc" className="text-xs font-mono text-muted">
            Role Summary / Description
          </Label>
          <Textarea
            id="exp-desc"
            name="description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Co-founding a digital agency initiative, leading full-stack web development and translating real-world client needs into practical, high-performance digital products."
            rows={3}
            className="bg-surface-raised border-border text-xs leading-relaxed"
          />
        </div>

        {/* 6. Key Focus & Responsibilities */}
        <DynamicPointList
          allowKey={false}
          label="Key Focus &amp; Responsibilities"
          name="highlights"
          initialItems={experience?.highlights}
          placeholderValue="e.g. Architect and engineer end-to-end fullstack web applications using Next.js, TypeScript, and Laravel."
          description="Add key responsibilities and achievements."
        />

        {/* 7. Technologies Used */}
        <DynamicPointList
          allowKey={false}
          label="Technologies Used"
          name="technologies"
          initialItems={experience?.technologies}
          placeholderValue="e.g. Next.js / TypeScript / Laravel / MySQL / REST API"
          description="Technologies used, displayed as badges at the bottom of the card."
        />

        <DialogFooter className="pt-2">
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            disabled={isPending}
            className="cursor-pointer font-mono text-xs"
          >
            Cancel
          </Button>
          <Button type="submit" disabled={isPending} className="cursor-pointer font-mono text-xs">
            {isPending ? (
              <>
                <Loader2 className="w-3.5 h-3.5 mr-2 animate-spin" />
                Saving...
              </>
            ) : (
              'Save Experience'
            )}
          </Button>
        </DialogFooter>
      </form>
    </>
  );
}

export function ExperienceDialog({
  open,
  onOpenChange,
  experience,
  prefillCompany,
  existingExperiences,
}: ExperienceDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="bg-surface border-border sm:max-w-2xl max-h-[90vh] overflow-y-auto">
        {open && (
          <ExperienceFormContent
            key={experience?.id || (prefillCompany ? `prefill-${prefillCompany.organization}` : 'new')}
            experience={experience}
            prefillCompany={prefillCompany}
            existingExperiences={existingExperiences}
            onClose={() => onOpenChange(false)}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
