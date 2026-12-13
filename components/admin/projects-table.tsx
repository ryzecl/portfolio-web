// components/admin/projects-table.tsx
'use client';

import React, { useEffect, useMemo, useState, useTransition } from 'react';
import Link from 'next/link';
import { toast } from 'sonner';
import {
  reorderProjectsAction,
  setProjectPrioritySlotAction,
} from '@/app/admin/projects/actions';
import { ProjectDeleteDialog } from '@/components/admin/project-delete-dialog';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  ChevronUp,
  ChevronDown,
  Edit2,
  Eye,
  GripVertical,
  Search,
} from 'lucide-react';
import { cn } from '@/lib/utils';

export interface AdminProjectRow {
  id: string;
  title: string;
  slug: string;
  summary?: string | null;
  year?: string | null;
  status?: string | null;
  cover_image?: string | null;
  priority?: number | null;
  category?: { id: string; name: string } | null;
  technologies?: Array<{ id: string; name: string; slug: string }> | null;
}

interface ProjectsTableProps {
  projects: AdminProjectRow[];
}

function sortProjectsForDisplay(list: AdminProjectRow[]): AdminProjectRow[] {
  return [...list].sort((a, b) => {
    const pA = a.priority && a.priority > 0 ? a.priority : 9999;
    const pB = b.priority && b.priority > 0 ? b.priority : 9999;
    return pA - pB;
  });
}

export function ProjectsTable({ projects }: ProjectsTableProps) {
  const [items, setItems] = useState<AdminProjectRow[]>(() =>
    sortProjectsForDisplay(projects)
  );
  const [search, setSearch] = useState('');
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dragOverId, setDragOverId] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    setItems(sortProjectsForDisplay(projects));
  }, [projects]);

  const isFiltering = search.trim().length > 0;

  const rankedIds = useMemo(
    () => items.filter((p) => p.priority && p.priority > 0).map((p) => p.id),
    [items]
  );

  const filteredItems = useMemo(() => {
    if (!isFiltering) return items;
    const q = search.toLowerCase().trim();
    return items.filter(
      (p) =>
        p.title.toLowerCase().includes(q) ||
        p.slug.toLowerCase().includes(q) ||
        (p.category?.name || '').toLowerCase().includes(q)
    );
  }, [items, isFiltering, search]);

  const commitRankedOrder = (nextRankedIds: string[]) => {
    const rankMap = new Map(nextRankedIds.map((id, idx) => [id, idx + 1]));
    const nextItems = sortProjectsForDisplay(
      items.map((item) =>
        rankMap.has(item.id)
          ? { ...item, priority: rankMap.get(item.id)! }
          : item
      )
    );
    setItems(nextItems);

    startTransition(async () => {
      const res = await reorderProjectsAction(nextRankedIds);
      if (res?.error) {
        toast.error('Failed to reorder projects', { description: res.error });
        setItems(sortProjectsForDisplay(projects));
      }
    });
  };

  const moveRankedItem = (id: string, direction: -1 | 1) => {
    const idx = rankedIds.indexOf(id);
    const targetIdx = idx + direction;
    if (idx === -1 || targetIdx < 0 || targetIdx >= rankedIds.length) return;
    const next = [...rankedIds];
    const [moved] = next.splice(idx, 1);
    next.splice(targetIdx, 0, moved);
    commitRankedOrder(next);
  };

  const handleDropOnRow = (targetId: string) => {
    setDragOverId(null);
    if (!draggedId || draggedId === targetId || isFiltering) {
      setDraggedId(null);
      return;
    }

    const fromIdx = rankedIds.indexOf(draggedId);
    const toIdx = rankedIds.indexOf(targetId);
    setDraggedId(null);

    if (fromIdx === -1 || toIdx === -1) return;
    const next = [...rankedIds];
    const [moved] = next.splice(fromIdx, 1);
    next.splice(toIdx, 0, moved);
    commitRankedOrder(next);
  };

  const handlePromoteToOrder = (proj: AdminProjectRow) => {
    const targetSlot = rankedIds.length + 1;
    startTransition(async () => {
      const res = await setProjectPrioritySlotAction(proj.id, targetSlot);
      if (res?.error) {
        toast.error('Failed to update order', { description: res.error });
      }
    });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center justify-between">
        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-muted absolute left-3 top-1/2 -translate-y-1/2" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search project, slug, or category..."
            className="pl-9 bg-surface-raised border-border text-xs"
          />
        </div>

        <span className="text-[11px] font-mono text-muted">
          {isPending
            ? 'Saving order...'
            : isFiltering
              ? 'Clear search to reorder'
              : 'Top 4 ordered items appear on homepage'}
        </span>
      </div>

      <div className="rounded-xl border border-border bg-surface overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow className="border-border hover:bg-transparent">
              <TableHead className="font-mono text-xs uppercase text-muted w-20">Order</TableHead>
              <TableHead className="font-mono text-xs uppercase text-muted">Project</TableHead>
              <TableHead className="font-mono text-xs uppercase text-muted">Category</TableHead>
              <TableHead className="font-mono text-xs uppercase text-muted">Status</TableHead>
              <TableHead className="font-mono text-xs uppercase text-muted text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredItems.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5} className="text-center py-10 text-muted text-xs font-mono">
                  {isFiltering
                    ? 'No projects match your search query.'
                    : 'No projects created yet. Click "New Project" above to publish your first work.'}
                </TableCell>
              </TableRow>
            ) : (
              filteredItems.map((proj) => {
                const rankIdx = rankedIds.indexOf(proj.id);
                const isRanked = rankIdx !== -1;
                const displayRank = isRanked ? rankIdx + 1 : 0;
                const canDrag = isRanked && !isFiltering && !isPending;
                const isDragOver = dragOverId === proj.id && draggedId !== proj.id;

                return (
                  <TableRow
                    key={proj.id}
                    draggable={canDrag}
                    onDragStart={(e) => {
                      if (!canDrag) return;
                      setDraggedId(proj.id);
                      e.dataTransfer.effectAllowed = 'move';
                    }}
                    onDragOver={(e) => {
                      if (!canDrag || !draggedId) return;
                      e.preventDefault();
                      if (dragOverId !== proj.id) setDragOverId(proj.id);
                    }}
                    onDragLeave={() => {
                      if (dragOverId === proj.id) setDragOverId(null);
                    }}
                    onDrop={(e) => {
                      e.preventDefault();
                      handleDropOnRow(proj.id);
                    }}
                    onDragEnd={() => {
                      setDraggedId(null);
                      setDragOverId(null);
                    }}
                    className={cn(
                      'group border-border hover:bg-surface-raised/50 transition-colors',
                      draggedId === proj.id && 'opacity-45',
                      isDragOver && 'border-t-2 border-t-foreground/50 bg-surface-raised/60'
                    )}
                  >
                    <TableCell>
                      {isRanked ? (
                        <div className="flex items-center gap-1">
                          <span
                            className={cn(
                              'text-muted/40 group-hover:text-muted transition-colors',
                              canDrag
                                ? 'cursor-grab active:cursor-grabbing'
                                : 'opacity-25 cursor-not-allowed'
                            )}
                            title={canDrag ? 'Drag to reorder' : 'Clear search to reorder'}
                            aria-hidden="true"
                          >
                            <GripVertical className="w-3.5 h-3.5" />
                          </span>

                          <div className="flex items-center">
                            <button
                              type="button"
                              disabled={!canDrag || rankIdx === 0}
                              onClick={() => moveRankedItem(proj.id, -1)}
                              aria-label={`Move ${proj.title} up`}
                              className="p-0.5 rounded text-muted/60 hover:text-foreground disabled:opacity-20 disabled:pointer-events-none cursor-pointer"
                            >
                              <ChevronUp className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={!canDrag || rankIdx === rankedIds.length - 1}
                              onClick={() => moveRankedItem(proj.id, 1)}
                              aria-label={`Move ${proj.title} down`}
                              className="p-0.5 rounded text-muted/60 hover:text-foreground disabled:opacity-20 disabled:pointer-events-none cursor-pointer"
                            >
                              <ChevronDown className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ) : (
                        <button
                          type="button"
                          disabled={isPending}
                          onClick={() => handlePromoteToOrder(proj)}
                          className="text-[11px] font-mono text-muted hover:text-foreground underline-offset-4 hover:underline transition-colors cursor-pointer"
                        >
                          Order
                        </button>
                      )}
                    </TableCell>

                    <TableCell>
                      <div className="flex items-center gap-3">
                        {proj.cover_image ? (
                          <img
                            src={proj.cover_image}
                            alt={proj.title}
                            className="w-12 h-8 rounded-md object-cover border border-border shrink-0"
                          />
                        ) : (
                          <div className="w-12 h-8 rounded-md bg-surface-raised border border-border flex items-center justify-center text-muted text-[10px] font-mono shrink-0">
                            NO IMG
                          </div>
                        )}
                        <div className="space-y-0.5">
                          <div className="font-medium text-foreground text-sm">
                            <Link
                              href={`/admin/projects/${proj.id}`}
                              className="hover:text-accent transition-colors"
                            >
                              {proj.title}
                            </Link>
                          </div>
                          <span className="text-[11px] font-mono text-muted block">
                            /{proj.slug} · {proj.year || 'N/A'} · {proj.technologies?.length || 0} Tech
                          </span>
                        </div>
                      </div>
                    </TableCell>

                    <TableCell>
                      <span className="font-mono text-xs text-muted">
                        {proj.category?.name || 'Uncategorized'}
                      </span>
                    </TableCell>

                    <TableCell>
                      <div className="flex items-center gap-2 font-mono text-xs">
                        {isRanked && displayRank <= 4 ? (
                          <span className="text-foreground font-medium">Featured</span>
                        ) : isRanked ? (
                          <span className="text-muted">Listed</span>
                        ) : (
                          <span className="text-muted">Catalog only</span>
                        )}
                        <span className="text-border">·</span>
                        <span className="text-muted capitalize">
                          {proj.status || 'Active'}
                        </span>
                      </div>
                    </TableCell>

                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-1">
                        <Button
                          asChild
                          variant="ghost"
                          size="sm"
                          title="View Details"
                          className="h-8 w-8 p-0 text-muted hover:text-foreground"
                        >
                          <Link href={`/admin/projects/${proj.id}`}>
                            <Eye className="w-3.5 h-3.5" />
                          </Link>
                        </Button>

                        <Button
                          asChild
                          variant="ghost"
                          size="sm"
                          title="Edit Project"
                          className="h-8 w-8 p-0 text-muted hover:text-foreground"
                        >
                          <Link href={`/admin/projects/${proj.id}/edit`}>
                            <Edit2 className="w-3.5 h-3.5" />
                          </Link>
                        </Button>

                        <ProjectDeleteDialog
                          projectId={proj.id}
                          projectTitle={proj.title}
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
    </div>
  );
}
