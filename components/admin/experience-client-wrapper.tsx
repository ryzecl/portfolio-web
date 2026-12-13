// components/admin/experience-client-wrapper.tsx
'use client';

import React, { useEffect, useMemo, useState, useTransition } from 'react';
import Link from 'next/link';
import { ExperienceItem } from '@/types/credentials';
import {
  deleteExperienceAction,
  reorderExperiencesAction,
} from '@/app/admin/experience/actions';
import { ExperienceDialog, CompanyPrefill } from '@/components/admin/experience-dialog';
import { DeleteConfirmDialog } from '@/components/admin/delete-confirm-dialog';
import { toast } from 'sonner';
import { cn, formatExperienceDate } from '@/lib/utils';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import {
  ChevronUp,
  ChevronDown,
  Edit2,
  Eye,
  GripVertical,
  Plus,
} from 'lucide-react';

interface ExperienceClientWrapperProps {
  experiences: ExperienceItem[];
}

function normalizeOrgKey(val?: string | null): string {
  return (val || '').trim().toLowerCase().replace(/\s+/g, ' ');
}

function getExpCompanyKey(exp: ExperienceItem): string {
  return normalizeOrgKey(exp.organization) || `__id_${exp.id}`;
}

export function ExperienceClientWrapper({
  experiences,
}: ExperienceClientWrapperProps) {
  const [items, setItems] = useState<ExperienceItem[]>(experiences);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingExp, setEditingExp] = useState<ExperienceItem | null>(null);
  const [prefillCompany, setPrefillCompany] = useState<CompanyPrefill | null>(null);
  const [draggedCompanyKey, setDraggedCompanyKey] = useState<string | null>(null);
  const [dragOverCompanyKey, setDragOverCompanyKey] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    setItems(experiences);
  }, [experiences]);

  const orgRoleCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const item of items) {
      const key = getExpCompanyKey(item);
      counts.set(key, (counts.get(key) || 0) + 1);
    }
    return counts;
  }, [items]);

  const orderedCompanyKeys = useMemo(() => {
    const seen = new Set<string>();
    const ordered: string[] = [];
    for (const item of items) {
      const key = getExpCompanyKey(item);
      if (!seen.has(key)) {
        seen.add(key);
        ordered.push(key);
      }
    }
    return ordered;
  }, [items]);

  const commitCompanyOrder = (nextCompanyKeys: string[]) => {
    const rankMap = new Map(nextCompanyKeys.map((k, idx) => [k, idx + 1]));
    const reorderedRows = [...items]
      .map((item) => ({
        ...item,
        priority: rankMap.get(getExpCompanyKey(item)) ?? item.priority ?? 1,
      }))
      .sort((a, b) => (a.priority ?? 999) - (b.priority ?? 999));

    setItems(reorderedRows);

    startTransition(async () => {
      const res = await reorderExperiencesAction(nextCompanyKeys);
      if (res?.error) {
        toast.error('Failed to reorder experiences', { description: res.error });
        setItems(experiences);
      }
    });
  };

  const moveCompanyGroup = (companyKey: string, direction: -1 | 1) => {
    const idx = orderedCompanyKeys.indexOf(companyKey);
    const targetIdx = idx + direction;
    if (idx === -1 || targetIdx < 0 || targetIdx >= orderedCompanyKeys.length) return;
    const next = [...orderedCompanyKeys];
    const [moved] = next.splice(idx, 1);
    next.splice(targetIdx, 0, moved);
    commitCompanyOrder(next);
  };

  const handleDropOnCompany = (targetCompanyKey: string) => {
    setDragOverCompanyKey(null);
    if (!draggedCompanyKey || draggedCompanyKey === targetCompanyKey) {
      setDraggedCompanyKey(null);
      return;
    }

    const fromIdx = orderedCompanyKeys.indexOf(draggedCompanyKey);
    const toIdx = orderedCompanyKeys.indexOf(targetCompanyKey);
    setDraggedCompanyKey(null);

    if (fromIdx === -1 || toIdx === -1) return;
    const next = [...orderedCompanyKeys];
    const [moved] = next.splice(fromIdx, 1);
    next.splice(toIdx, 0, moved);
    commitCompanyOrder(next);
  };

  const handleDelete = async (id: string, role: string) => {
    try {
      await deleteExperienceAction(id);
      toast.success('Experience deleted', {
        description: `"${role}" has been removed.`,
      });
    } catch (err: any) {
      toast.error('Failed to delete experience', {
        description: err.message,
      });
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row gap-3 sm:items-center justify-between">
        <div className="flex flex-wrap items-center gap-3">
          <p className="text-xs text-muted font-mono">
            {items.length} {items.length === 1 ? 'role' : 'roles'} across{' '}
            {orderedCompanyKeys.length}{' '}
            {orderedCompanyKeys.length === 1 ? 'company' : 'companies'}
          </p>
          {isPending && (
            <span className="text-[11px] font-mono text-muted">
              Saving order...
            </span>
          )}
        </div>

        <Button
          size="sm"
          onClick={() => {
            setEditingExp(null);
            setPrefillCompany(null);
            setDialogOpen(true);
          }}
          className="font-mono text-xs cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5 mr-1.5" />
          Add Experience
        </Button>
      </div>

      <div className="rounded-xl border border-border bg-surface overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow className="border-border hover:bg-transparent">
              <TableHead className="font-mono text-xs uppercase text-muted w-20">Order</TableHead>
              <TableHead className="font-mono text-xs uppercase text-muted">Role &amp; Company</TableHead>
              <TableHead className="font-mono text-xs uppercase text-muted">Period</TableHead>
              <TableHead className="font-mono text-xs uppercase text-muted text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {items.length === 0 ? (
              <TableRow>
                <TableCell colSpan={4} className="text-center py-10 text-muted text-xs font-mono">
                  No work experiences yet. Click &quot;Add Experience&quot; above to add your first entry.
                </TableCell>
              </TableRow>
            ) : (
              items.map((exp) => {
                const companyKey = getExpCompanyKey(exp);
                const companyRankIdx = orderedCompanyKeys.indexOf(companyKey);
                const displayRank = companyRankIdx + 1;
                const groupCount = orgRoleCounts.get(companyKey) || 1;
                const canDrag = !isPending && orderedCompanyKeys.length > 1;
                const isDragOver =
                  dragOverCompanyKey === companyKey && draggedCompanyKey !== companyKey;

                return (
                  <TableRow
                    key={exp.id}
                    draggable={canDrag}
                    onDragStart={(e) => {
                      if (!canDrag) return;
                      setDraggedCompanyKey(companyKey);
                      e.dataTransfer.effectAllowed = 'move';
                    }}
                    onDragOver={(e) => {
                      if (!canDrag || !draggedCompanyKey) return;
                      e.preventDefault();
                      if (dragOverCompanyKey !== companyKey) {
                        setDragOverCompanyKey(companyKey);
                      }
                    }}
                    onDragLeave={() => {
                      if (dragOverCompanyKey === companyKey) {
                        setDragOverCompanyKey(null);
                      }
                    }}
                    onDrop={(e) => {
                      e.preventDefault();
                      handleDropOnCompany(companyKey);
                    }}
                    onDragEnd={() => {
                      setDraggedCompanyKey(null);
                      setDragOverCompanyKey(null);
                    }}
                    className={cn(
                      'group border-border hover:bg-surface-raised/50 transition-colors',
                      draggedCompanyKey === companyKey && 'opacity-45',
                      isDragOver && 'border-t-2 border-t-foreground/50 bg-surface-raised/60'
                    )}
                  >
                    <TableCell>
                      <div className="flex items-center gap-1">
                        <span
                          className={cn(
                            'text-muted/40 group-hover:text-muted transition-colors',
                            canDrag
                              ? 'cursor-grab active:cursor-grabbing'
                              : 'opacity-25 cursor-not-allowed'
                          )}
                          title="Drag company group to reorder"
                          aria-hidden="true"
                        >
                          <GripVertical className="w-3.5 h-3.5" />
                        </span>

                        <div className="flex items-center">
                          <button
                            type="button"
                            disabled={!canDrag || companyRankIdx === 0}
                            onClick={() => moveCompanyGroup(companyKey, -1)}
                            aria-label={`Move ${exp.organization} up`}
                            className="p-0.5 rounded text-muted/60 hover:text-foreground disabled:opacity-20 disabled:pointer-events-none cursor-pointer"
                          >
                            <ChevronUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={
                              !canDrag || companyRankIdx === orderedCompanyKeys.length - 1
                            }
                            onClick={() => moveCompanyGroup(companyKey, 1)}
                            aria-label={`Move ${exp.organization} down`}
                            className="p-0.5 rounded text-muted/60 hover:text-foreground disabled:opacity-20 disabled:pointer-events-none cursor-pointer"
                          >
                            <ChevronDown className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </TableCell>

                    <TableCell>
                      <div className="space-y-0.5">
                        <div className="font-medium text-foreground text-sm">
                          <Link
                            href={`/admin/experience/${exp.id}`}
                            className="hover:text-accent transition-colors"
                          >
                            {exp.role}
                          </Link>
                        </div>
                        <div className="text-[11px] font-mono text-muted flex flex-wrap items-center gap-1.5">
                          <span className="text-foreground/80">{exp.organization}</span>
                          {groupCount > 1 && (
                            <>
                              <span className="text-border">·</span>
                              <span>{groupCount} roles</span>
                            </>
                          )}
                          {(exp.industry || exp.location) && (
                            <>
                              <span className="text-border">·</span>
                              <span>{exp.industry || exp.location}</span>
                            </>
                          )}
                        </div>
                      </div>
                    </TableCell>

                    <TableCell>
                      <div className="text-xs font-mono text-foreground flex items-center gap-1.5 whitespace-nowrap">
                        <span>{formatExperienceDate(exp.start_date)}</span>
                        <span>-</span>
                        {exp.is_current || !exp.end_date ? (
                          <span className="text-emerald-700 dark:text-emerald-400 font-medium">
                            Present
                          </span>
                        ) : (
                          <span className="text-muted">
                            {formatExperienceDate(exp.end_date)}
                          </span>
                        )}
                      </div>
                    </TableCell>

                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-1">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            setEditingExp(null);
                            setPrefillCompany({
                              organization: exp.organization,
                              industry: exp.industry || exp.location || '',
                              organization_url: exp.organization_url || '',
                              priority: displayRank,
                            });
                            setDialogOpen(true);
                          }}
                          className="h-8 px-2 font-mono text-[11px] text-muted hover:text-foreground cursor-pointer"
                          title={`Add another role at ${exp.organization}`}
                        >
                          Add role
                        </Button>

                        <Button
                          asChild
                          variant="ghost"
                          size="sm"
                          className="h-8 w-8 p-0"
                          title="View Details"
                        >
                          <Link href={`/admin/experience/${exp.id}`}>
                            <Eye className="w-3.5 h-3.5 text-muted hover:text-foreground" />
                          </Link>
                        </Button>

                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            setEditingExp(exp);
                            setPrefillCompany(null);
                            setDialogOpen(true);
                          }}
                          className="h-8 w-8 p-0 cursor-pointer"
                          title="Edit Experience"
                        >
                          <Edit2 className="w-3.5 h-3.5 text-muted hover:text-foreground" />
                        </Button>

                        <DeleteConfirmDialog
                          title="Delete Experience?"
                          description={`Do you want to permanently delete "${exp.role}" at ${exp.organization || 'this company'}?`}
                          onConfirm={() => handleDelete(exp.id, exp.role)}
                        />
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </div>

      <ExperienceDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        experience={editingExp}
        prefillCompany={prefillCompany}
        existingExperiences={items}
      />
    </div>
  );
}
