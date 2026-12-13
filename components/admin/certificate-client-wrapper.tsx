// components/admin/certificate-client-wrapper.tsx
'use client';

import React, { useEffect, useMemo, useState, useTransition } from 'react';
import Link from 'next/link';
import { Certificate } from '@/types/credentials';
import {
  deleteCertificateAction,
  reorderCertificatesAction,
  setCertificatePrioritySlotAction,
} from '@/app/admin/certificates/actions';
import { CertificateDialog } from '@/components/admin/certificate-dialog';
import { DeleteConfirmDialog } from '@/components/admin/delete-confirm-dialog';
import { toast } from 'sonner';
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
  Plus,
  Search,
} from 'lucide-react';
import { cn } from '@/lib/utils';

interface CertificateClientWrapperProps {
  certificates: Certificate[];
  availableCategories?: string[];
}

function formatDateDisplay(dateStr?: string) {
  if (!dateStr) return '';
  if (/^\d{4}$/.test(dateStr)) return dateStr;
  try {
    const d = new Date(dateStr);
    if (!isNaN(d.getTime())) {
      return d.toLocaleDateString('id-ID', { month: 'short', year: 'numeric' });
    }
  } catch {}
  return dateStr;
}

function sortCertificatesForDisplay(list: Certificate[]): Certificate[] {
  return [...list].sort((a, b) => {
    const pA = a.priority && a.priority > 0 ? a.priority : 9999;
    const pB = b.priority && b.priority > 0 ? b.priority : 9999;
    return pA - pB;
  });
}

export function CertificateClientWrapper({
  certificates,
  availableCategories,
}: CertificateClientWrapperProps) {
  const [items, setItems] = useState<Certificate[]>(() =>
    sortCertificatesForDisplay(certificates)
  );
  const [search, setSearch] = useState('');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingCert, setEditingCert] = useState<Certificate | null>(null);
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dragOverId, setDragOverId] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    setItems(sortCertificatesForDisplay(certificates));
  }, [certificates]);

  const categoriesList = availableCategories || [];
  const isFiltering = search.trim().length > 0;

  const rankedIds = useMemo(
    () => items.filter((c) => c.priority && c.priority > 0).map((c) => c.id),
    [items]
  );

  const filteredCerts = useMemo(() => {
    if (!isFiltering) return items;
    const q = search.toLowerCase().trim();
    return items.filter(
      (c) =>
        c.title.toLowerCase().includes(q) ||
        c.issuer.toLowerCase().includes(q) ||
        c.category.toLowerCase().includes(q)
    );
  }, [items, isFiltering, search]);

  const commitRankedOrder = (nextRankedIds: string[]) => {
    const rankMap = new Map(nextRankedIds.map((id, idx) => [id, idx + 1]));
    const nextItems = sortCertificatesForDisplay(
      items.map((item) =>
        rankMap.has(item.id)
          ? { ...item, priority: rankMap.get(item.id)! }
          : item
      )
    );
    setItems(nextItems);

    startTransition(async () => {
      const res = await reorderCertificatesAction(nextRankedIds);
      if (res?.error) {
        toast.error('Failed to reorder certificates', { description: res.error });
        setItems(sortCertificatesForDisplay(certificates));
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

  const handlePromoteToOrder = (cert: Certificate) => {
    const targetSlot = rankedIds.length + 1;
    startTransition(async () => {
      const res = await setCertificatePrioritySlotAction(cert.id, targetSlot);
      if (res?.error) {
        toast.error('Failed to update order', { description: res.error });
      }
    });
  };

  const handleDelete = async (id: string, title: string) => {
    try {
      await deleteCertificateAction(id);
      toast.success('Certificate deleted', {
        description: `"${title}" has been removed.`,
      });
    } catch (err: any) {
      toast.error('Failed to delete certificate', {
        description: err.message,
      });
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center justify-between">
        <div className="flex flex-wrap items-center gap-3 w-full sm:w-auto">
          <div className="relative flex-1 sm:w-72">
            <Search className="w-4 h-4 text-muted absolute left-3 top-1/2 -translate-y-1/2" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search certificate or issuer..."
              className="pl-9 bg-surface-raised border-border text-xs"
            />
          </div>

          {isPending && (
            <span className="text-[11px] font-mono text-muted">
              Saving order...
            </span>
          )}
        </div>

        <Button
          size="sm"
          onClick={() => {
            setEditingCert(null);
            setDialogOpen(true);
          }}
          className="font-mono text-xs cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5 mr-1.5" />
          Add Certificate
        </Button>
      </div>

      <div className="rounded-xl border border-border bg-surface overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow className="border-border hover:bg-transparent">
              <TableHead className="font-mono text-xs uppercase text-muted w-20">Order</TableHead>
              <TableHead className="font-mono text-xs uppercase text-muted">Certificate &amp; Issuer</TableHead>
              <TableHead className="font-mono text-xs uppercase text-muted">Category</TableHead>
              <TableHead className="font-mono text-xs uppercase text-muted">Visibility</TableHead>
              <TableHead className="font-mono text-xs uppercase text-muted text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredCerts.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5} className="text-center py-10 text-muted text-xs font-mono">
                  {isFiltering
                    ? 'No certificates match your search query.'
                    : 'No certificates in database yet. Click "Add Certificate" above.'}
                </TableCell>
              </TableRow>
            ) : (
              filteredCerts.map((cert) => {
                const rankIdx = rankedIds.indexOf(cert.id);
                const isRanked = rankIdx !== -1;
                const displayRank = isRanked ? rankIdx + 1 : 0;
                const canDrag = isRanked && !isFiltering && !isPending;
                const isDragOver = dragOverId === cert.id && draggedId !== cert.id;

                return (
                  <TableRow
                    key={cert.id}
                    draggable={canDrag}
                    onDragStart={(e) => {
                      if (!canDrag) return;
                      setDraggedId(cert.id);
                      e.dataTransfer.effectAllowed = 'move';
                    }}
                    onDragOver={(e) => {
                      if (!canDrag || !draggedId) return;
                      e.preventDefault();
                      if (dragOverId !== cert.id) setDragOverId(cert.id);
                    }}
                    onDragLeave={() => {
                      if (dragOverId === cert.id) setDragOverId(null);
                    }}
                    onDrop={(e) => {
                      e.preventDefault();
                      handleDropOnRow(cert.id);
                    }}
                    onDragEnd={() => {
                      setDraggedId(null);
                      setDragOverId(null);
                    }}
                    className={cn(
                      'group border-border hover:bg-surface-raised/50 transition-colors',
                      draggedId === cert.id && 'opacity-45',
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
                              onClick={() => moveRankedItem(cert.id, -1)}
                              aria-label={`Move ${cert.title} up`}
                              className="p-0.5 rounded text-muted/60 hover:text-foreground disabled:opacity-20 disabled:pointer-events-none cursor-pointer"
                            >
                              <ChevronUp className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={!canDrag || rankIdx === rankedIds.length - 1}
                              onClick={() => moveRankedItem(cert.id, 1)}
                              aria-label={`Move ${cert.title} down`}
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
                          onClick={() => handlePromoteToOrder(cert)}
                          className="text-[11px] font-mono text-muted hover:text-foreground underline-offset-4 hover:underline transition-colors cursor-pointer"
                        >
                          Order
                        </button>
                      )}
                    </TableCell>

                    <TableCell>
                      <div className="space-y-0.5">
                        <div className="font-medium text-foreground text-sm">
                          <Link
                            href={`/admin/certificates/${cert.id}`}
                            className="hover:text-accent transition-colors"
                          >
                            {cert.title}
                          </Link>
                        </div>
                        <p className="text-[11px] font-mono text-muted">
                          {cert.issuer} · {formatDateDisplay(cert.issue_date)}
                        </p>
                      </div>
                    </TableCell>

                    <TableCell>
                      <span className="font-mono text-xs text-muted">
                        {cert.category}
                      </span>
                    </TableCell>

                    <TableCell>
                      {displayRank === 1 ? (
                        <span className="text-xs font-mono text-foreground font-medium">
                          Spotlight
                        </span>
                      ) : displayRank >= 2 && displayRank <= 4 ? (
                        <span className="text-xs font-mono text-foreground/85">
                          Featured
                        </span>
                      ) : isRanked ? (
                        <span className="text-xs font-mono text-muted">
                          Listed
                        </span>
                      ) : (
                        <span className="text-xs font-mono text-muted">Archive</span>
                      )}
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
                          <Link href={`/admin/certificates/${cert.id}`}>
                            <Eye className="w-3.5 h-3.5" />
                          </Link>
                        </Button>

                        <Button
                          variant="ghost"
                          size="sm"
                          title="Edit Certificate"
                          onClick={() => {
                            setEditingCert(cert);
                            setDialogOpen(true);
                          }}
                          className="h-8 w-8 p-0 text-muted hover:text-foreground cursor-pointer"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </Button>

                        <DeleteConfirmDialog
                          title="Delete Certificate?"
                          description={`Do you want to permanently delete "${cert.title}"?`}
                          onConfirm={() => handleDelete(cert.id, cert.title)}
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

      <CertificateDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        certificate={editingCert}
        availableCategories={categoriesList}
        existingCertificates={items}
      />
    </div>
  );
}
