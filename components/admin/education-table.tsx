// components/admin/education-table.tsx
'use client';

import React, { useEffect, useState, useTransition } from 'react';
import Link from 'next/link';
import { EducationItem } from '@/types/credentials';
import {
  deleteEducationAction,
  reorderEducationsAction,
} from '@/app/admin/education/actions';
import { EducationDialog } from '@/components/admin/education-dialog';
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

interface EducationTableProps {
  educations: EducationItem[];
}

export function EducationTable({ educations }: EducationTableProps) {
  const [items, setItems] = useState<EducationItem[]>(educations);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingEdu, setEditingEdu] = useState<EducationItem | null>(null);
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dragOverId, setDragOverId] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    setItems(educations);
  }, [educations]);

  const commitOrder = (nextItems: EducationItem[]) => {
    const normalized = nextItems.map((item, idx) => ({
      ...item,
      priority: idx + 1,
    }));
    setItems(normalized);

    startTransition(async () => {
      const res = await reorderEducationsAction(normalized.map((i) => i.id));
      if (res?.error) {
        toast.error('Failed to reorder education records', {
          description: res.error,
        });
        setItems(educations);
      }
    });
  };

  const moveRow = (idx: number, direction: -1 | 1) => {
    const targetIdx = idx + direction;
    if (idx < 0 || targetIdx < 0 || targetIdx >= items.length) return;
    const next = [...items];
    const [moved] = next.splice(idx, 1);
    next.splice(targetIdx, 0, moved);
    commitOrder(next);
  };

  const handleDropOnRow = (targetId: string) => {
    setDragOverId(null);
    if (!draggedId || draggedId === targetId) {
      setDraggedId(null);
      return;
    }

    const fromIdx = items.findIndex((i) => i.id === draggedId);
    const toIdx = items.findIndex((i) => i.id === targetId);
    setDraggedId(null);

    if (fromIdx === -1 || toIdx === -1) return;
    const next = [...items];
    const [moved] = next.splice(fromIdx, 1);
    next.splice(toIdx, 0, moved);
    commitOrder(next);
  };

  const handleDelete = async (id: string, major: string) => {
    try {
      await deleteEducationAction(id);
      toast.success('Education record deleted', {
        description: `"${major}" has been removed.`,
      });
    } catch (err: any) {
      toast.error('Failed to delete education record', {
        description: err.message,
      });
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row gap-3 sm:items-center justify-between">
        <div className="flex flex-wrap items-center gap-3">
          <p className="text-xs text-muted font-mono">
            {items.length} academic {items.length === 1 ? 'record' : 'records'}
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
            setEditingEdu(null);
            setDialogOpen(true);
          }}
          className="font-mono text-xs cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5 mr-1.5" />
          Add Education
        </Button>
      </div>

      <div className="rounded-xl border border-border bg-surface overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow className="border-border hover:bg-transparent">
              <TableHead className="w-20 font-mono text-xs uppercase text-muted">Order</TableHead>
              <TableHead className="font-mono text-xs uppercase text-muted">Field &amp; Degree</TableHead>
              <TableHead className="font-mono text-xs uppercase text-muted">Institution</TableHead>
              <TableHead className="font-mono text-xs uppercase text-muted">Period &amp; GPA</TableHead>
              <TableHead className="font-mono text-xs uppercase text-muted text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {items.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5} className="text-center py-10 text-muted text-xs font-mono">
                  No education records yet. Click &quot;Add Education&quot; above.
                </TableCell>
              </TableRow>
            ) : (
              items.map((edu, idx) => {
                const majorName = edu.major || edu.role || 'Field of Study';
                const instName = edu.institution || edu.organization || 'Institution';
                const canDrag = !isPending && items.length > 1;
                const isDragOver = dragOverId === edu.id && draggedId !== edu.id;

                return (
                  <TableRow
                    key={edu.id}
                    draggable={canDrag}
                    onDragStart={(e) => {
                      if (!canDrag) return;
                      setDraggedId(edu.id);
                      e.dataTransfer.effectAllowed = 'move';
                    }}
                    onDragOver={(e) => {
                      if (!canDrag || !draggedId) return;
                      e.preventDefault();
                      if (dragOverId !== edu.id) setDragOverId(edu.id);
                    }}
                    onDragLeave={() => {
                      if (dragOverId === edu.id) setDragOverId(null);
                    }}
                    onDrop={(e) => {
                      e.preventDefault();
                      handleDropOnRow(edu.id);
                    }}
                    onDragEnd={() => {
                      setDraggedId(null);
                      setDragOverId(null);
                    }}
                    className={cn(
                      'group border-border hover:bg-surface-raised/50 transition-colors',
                      draggedId === edu.id && 'opacity-45',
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
                          title="Drag to reorder"
                          aria-hidden="true"
                        >
                          <GripVertical className="w-3.5 h-3.5" />
                        </span>

                        <div className="flex items-center">
                          <button
                            type="button"
                            disabled={!canDrag || idx === 0}
                            onClick={() => moveRow(idx, -1)}
                            aria-label={`Move ${majorName} up`}
                            className="p-0.5 rounded text-muted/60 hover:text-foreground disabled:opacity-20 disabled:pointer-events-none cursor-pointer"
                          >
                            <ChevronUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={!canDrag || idx === items.length - 1}
                            onClick={() => moveRow(idx, 1)}
                            aria-label={`Move ${majorName} down`}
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
                            href={`/admin/education/${edu.id}`}
                            className="hover:text-accent transition-colors"
                          >
                            {majorName}
                          </Link>
                        </div>
                        {edu.program && (
                          <span className="text-[11px] font-mono text-muted block">
                            {edu.program}
                          </span>
                        )}
                      </div>
                    </TableCell>

                    <TableCell>
                      <div className="text-xs text-foreground font-medium">
                        {instName}
                      </div>
                    </TableCell>

                    <TableCell>
                      <div className="text-xs font-mono text-foreground flex items-center gap-2 whitespace-nowrap">
                        <span>
                          {formatExperienceDate(edu.start_date)} -{' '}
                          {edu.is_current || !edu.end_date ? (
                            <span className="text-emerald-700 dark:text-emerald-400 font-medium">
                              Present
                            </span>
                          ) : (
                            <span className="text-muted">
                              {formatExperienceDate(edu.end_date)}
                            </span>
                          )}
                        </span>
                        {edu.gpa && (
                          <span className="text-[11px] font-mono text-muted">
                            · GPA {edu.gpa}
                          </span>
                        )}
                      </div>
                    </TableCell>

                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-1">
                        <Button
                          asChild
                          variant="ghost"
                          size="sm"
                          className="h-8 w-8 p-0"
                          title="View Details"
                        >
                          <Link href={`/admin/education/${edu.id}`}>
                            <Eye className="w-3.5 h-3.5 text-muted hover:text-foreground" />
                          </Link>
                        </Button>

                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            setEditingEdu(edu);
                            setDialogOpen(true);
                          }}
                          className="h-8 w-8 p-0 cursor-pointer"
                          title="Edit Education"
                        >
                          <Edit2 className="w-3.5 h-3.5 text-muted hover:text-foreground" />
                        </Button>

                        <DeleteConfirmDialog
                          title="Delete Education?"
                          description={`Do you want to permanently delete "${majorName}" at ${instName}?`}
                          onConfirm={() => handleDelete(edu.id, majorName)}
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

      <EducationDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        education={editingEdu}
        existingEducations={items}
      />
    </div>
  );
}
