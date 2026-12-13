// components/admin/priority-slot-picker.tsx
'use client';

import React, { useMemo, useState } from 'react';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { ChevronDown, ChevronUp, GripVertical, X } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface ExistingPrioritySlot {
  id: string;
  label: string;
  priority?: number | null;
}

interface PrioritySlotPickerProps {
  name?: string;
  label?: string;
  helperText?: string;
  value: number;
  onChange: (nextPriority: number) => void;
  existingItems: ExistingPrioritySlot[];
  currentItemId?: string;
  currentItemLabel?: string;
  allowZero?: boolean;
  zeroOptionLabel?: string;
  featuredLimit?: number;
  spotlightFirst?: boolean;
  className?: string;
}

interface QueueEntry {
  id: string;
  label: string;
  isSelf: boolean;
}

const SELF_TOKEN = '__PRIORITY_SELF_ITEM__';

export function PrioritySlotPicker({
  name = 'priority',
  label = 'Display Order',
  helperText,
  value,
  onChange,
  existingItems,
  currentItemId,
  currentItemLabel,
  allowZero = false,
  zeroOptionLabel = 'Catalog only (not shown on homepage)',
  featuredLimit = 0,
  spotlightFirst = false,
  className,
}: PrioritySlotPickerProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const [draftZero, setDraftZero] = useState(false);
  const [draftIndex, setDraftIndex] = useState(0);
  const [isDraggingSelf, setIsDraggingSelf] = useState(false);
  const [dragOverIdx, setDragOverIdx] = useState<number | null>(null);

  const rankedOthers = useMemo(() => {
    const active = existingItems.filter((item) => {
      if (currentItemId && item.id === currentItemId) return false;
      return allowZero ? Boolean(item.priority && item.priority > 0) : true;
    });

    return [...active]
      .sort((a, b) => {
        const pA = a.priority && a.priority > 0 ? a.priority : 9999;
        const pB = b.priority && b.priority > 0 ? b.priority : 9999;
        return pA - pB;
      })
      .map((item) => ({
        id: item.id,
        label: item.label,
      }));
  }, [existingItems, currentItemId, allowZero]);

  const selfExistingObj = useMemo(
    () => (currentItemId ? existingItems.find((i) => i.id === currentItemId) : undefined),
    [existingItems, currentItemId]
  );

  const selfDisplayTitle =
    currentItemLabel?.trim() ||
    selfExistingObj?.label ||
    (currentItemId ? 'Current item' : 'New item');

  const maxSlot = rankedOthers.length + 1;

  const safeValue = useMemo(() => {
    if (allowZero && value <= 0) return 0;
    return Math.max(1, Math.min(value || 1, maxSlot));
  }, [allowZero, value, maxSlot]);

  const positionSummary = useMemo(() => {
    if (allowZero && safeValue === 0) {
      return zeroOptionLabel;
    }

    const insertIdx = Math.max(0, Math.min(safeValue - 1, rankedOthers.length));
    const above = insertIdx > 0 ? rankedOthers[insertIdx - 1] : undefined;
    const below = insertIdx < rankedOthers.length ? rankedOthers[insertIdx] : undefined;

    let placement = '';
    if (spotlightFirst && safeValue === 1) {
      placement = 'Spotlight on homepage · ';
    } else if (featuredLimit > 0 && safeValue <= featuredLimit) {
      placement = 'Featured on homepage · ';
    }

    if (!above && !below) return `${placement}First item in list`;
    if (!above && below) return `${placement}Top of list, before ${below.label}`;
    if (above && !below) return `${placement}End of list, after ${above.label}`;
    return `${placement}After ${above!.label}`;
  }, [allowZero, safeValue, zeroOptionLabel, rankedOthers, spotlightFirst, featuredLimit]);

  const handleOpenModal = () => {
    if (allowZero && safeValue === 0) {
      setDraftZero(true);
      setDraftIndex(rankedOthers.length);
    } else {
      setDraftZero(false);
      setDraftIndex(Math.max(0, Math.min(safeValue - 1, rankedOthers.length)));
    }
    setModalOpen(true);
  };

  const draftQueue: QueueEntry[] = useMemo(() => {
    const list: QueueEntry[] = rankedOthers.map((item) => ({
      id: item.id,
      label: item.label,
      isSelf: false,
    }));
    const clampedIdx = Math.max(0, Math.min(draftIndex, list.length));
    list.splice(clampedIdx, 0, {
      id: SELF_TOKEN,
      label: selfDisplayTitle,
      isSelf: true,
    });
    return list;
  }, [rankedOthers, draftIndex, selfDisplayTitle]);

  const moveSelfBy = (delta: -1 | 1) => {
    setDraftZero(false);
    setDraftIndex((prev) => Math.max(0, Math.min(prev + delta, rankedOthers.length)));
  };

  const moveSelfToSlotIndex = (targetIdx: number) => {
    setDraftZero(false);
    setDraftIndex(Math.max(0, Math.min(targetIdx, rankedOthers.length)));
  };

  const handleApplyDraft = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (allowZero && draftZero) {
      onChange(0);
    } else {
      onChange(draftIndex + 1);
    }
    setModalOpen(false);
  };

  return (
    <div
      className={cn(
        'p-4 rounded-xl border border-border bg-surface-raised/50 space-y-2',
        className
      )}
    >
      <input type="hidden" name={name} value={safeValue} />

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-0.5 min-w-0">
          <Label className="text-xs font-mono text-foreground font-semibold">
            {label}
          </Label>
          <p className="text-xs text-muted truncate">
            {positionSummary}
          </p>
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={handleOpenModal}
          className="font-mono text-xs shrink-0 bg-surface cursor-pointer"
        >
          Change Order
        </Button>
      </div>

      {helperText && (
        <p className="text-[11px] text-muted/80 leading-relaxed">
          {helperText}
        </p>
      )}

      <DialogPrimitive.Root open={modalOpen} onOpenChange={setModalOpen}>
        <DialogPrimitive.Portal>
          <DialogPrimitive.Overlay
            onClick={(e) => e.stopPropagation()}
            className="fixed inset-0 z-60 bg-black/70 animate-macos-overlay"
          />
          <DialogPrimitive.Content
            onClick={(e) => e.stopPropagation()}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.stopPropagation();
              }
            }}
            className="fixed inset-0 m-auto z-60 h-fit max-h-[85vh] w-[calc(100%-1.5rem)] max-w-md border border-border bg-surface p-5 sm:p-6 shadow-xl rounded-2xl outline-none flex flex-col gap-4 animate-macos-modal"
          >
            <div className="flex items-start justify-between gap-3 pr-6">
              <div className="space-y-1">
                <DialogPrimitive.Title className="text-sm font-semibold font-mono text-foreground">
                  {label}
                </DialogPrimitive.Title>
                <DialogPrimitive.Description className="text-xs text-muted">
                  Drag the highlighted row or click any row to move it there.
                </DialogPrimitive.Description>
              </div>

              <DialogPrimitive.Close
                type="button"
                className="absolute right-4 top-4 rounded-lg p-1.5 text-muted hover:text-foreground hover:bg-surface-raised transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent cursor-pointer"
              >
                <X className="w-4 h-4" />
                <span className="sr-only">Close</span>
              </DialogPrimitive.Close>
            </div>

            {allowZero && (
              <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-surface-raised border border-border">
                <button
                  type="button"
                  onClick={() => setDraftZero(false)}
                  className={cn(
                    'py-1.5 px-3 rounded-md text-xs font-mono transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent',
                    !draftZero
                      ? 'bg-surface text-foreground font-semibold shadow-2xs'
                      : 'text-muted hover:text-foreground'
                  )}
                >
                  Ordered List
                </button>
                <button
                  type="button"
                  onClick={() => setDraftZero(true)}
                  className={cn(
                    'py-1.5 px-3 rounded-md text-xs font-mono transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent',
                    draftZero
                      ? 'bg-surface text-foreground font-semibold shadow-2xs'
                      : 'text-muted hover:text-foreground'
                  )}
                >
                  Catalog Only
                </button>
              </div>
            )}

            {allowZero && draftZero ? (
              <div className="p-5 rounded-xl border border-border bg-surface-raised/40 space-y-1.5">
                <p className="text-xs font-medium text-foreground">
                  {zeroOptionLabel}
                </p>
                <p className="text-xs text-muted leading-relaxed">
                  Shown on the full catalog page without taking a homepage slot.
                </p>
              </div>
            ) : (
              <>
                {rankedOthers.length > 1 && (
                  <div className="flex items-center justify-end gap-3 text-[11px] font-mono">
                    <button
                      type="button"
                      disabled={draftIndex === 0}
                      onClick={() => moveSelfToSlotIndex(0)}
                      className="text-muted hover:text-foreground disabled:opacity-30 disabled:pointer-events-none transition-colors cursor-pointer"
                    >
                      Move to top
                    </button>
                    <span className="text-border">·</span>
                    <button
                      type="button"
                      disabled={draftIndex === rankedOthers.length}
                      onClick={() => moveSelfToSlotIndex(rankedOthers.length)}
                      className="text-muted hover:text-foreground disabled:opacity-30 disabled:pointer-events-none transition-colors cursor-pointer"
                    >
                      Move to bottom
                    </button>
                  </div>
                )}

                <div className="overflow-y-auto max-h-[44vh] space-y-1 pr-0.5">
                  {draftQueue.map((entry, idx) => {
                    const isDropTarget = dragOverIdx === idx && !entry.isSelf;
                    const showFeaturedHeader =
                      featuredLimit > 0 && idx === 0;
                    const showMoreHeader =
                      featuredLimit > 0 && idx === featuredLimit;

                    return (
                      <React.Fragment key={entry.id}>
                        {showFeaturedHeader && (
                          <div className="px-1 pt-0.5 pb-1 text-[10px] font-mono uppercase tracking-wider text-muted">
                            {spotlightFirst ? 'Homepage (First item is Spotlight)' : 'Shown on Homepage'}
                          </div>
                        )}
                        {showMoreHeader && (
                          <div className="px-1 pt-2.5 pb-1 text-[10px] font-mono uppercase tracking-wider text-muted border-t border-border/60 mt-2">
                            Catalog
                          </div>
                        )}

                        {entry.isSelf ? (
                          <div
                            draggable={rankedOthers.length > 0}
                            onDragStart={(e) => {
                              setIsDraggingSelf(true);
                              e.dataTransfer.effectAllowed = 'move';
                            }}
                            onDragEnd={() => {
                              setIsDraggingSelf(false);
                              setDragOverIdx(null);
                            }}
                            className={cn(
                              'flex items-center justify-between gap-2 px-3 py-2 rounded-lg border border-foreground/35 bg-surface-raised transition-all',
                              rankedOthers.length > 0 && 'cursor-grab active:cursor-grabbing',
                              isDraggingSelf && 'opacity-60'
                            )}
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <GripVertical
                                className="w-3.5 h-3.5 text-muted shrink-0"
                                aria-hidden="true"
                              />
                              <span className="text-xs font-semibold text-foreground truncate">
                                {entry.label}
                              </span>
                            </div>

                            {rankedOthers.length > 0 && (
                              <div className="flex items-center gap-0.5 shrink-0">
                                <button
                                  type="button"
                                  disabled={idx === 0}
                                  onClick={() => moveSelfBy(-1)}
                                  aria-label="Move up"
                                  className="p-1 rounded text-muted hover:text-foreground hover:bg-surface disabled:opacity-25 disabled:pointer-events-none cursor-pointer"
                                >
                                  <ChevronUp className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  disabled={idx === draftQueue.length - 1}
                                  onClick={() => moveSelfBy(1)}
                                  aria-label="Move down"
                                  className="p-1 rounded text-muted hover:text-foreground hover:bg-surface disabled:opacity-25 disabled:pointer-events-none cursor-pointer"
                                >
                                  <ChevronDown className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            )}
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => moveSelfToSlotIndex(idx)}
                            onDragOver={(e) => {
                              if (!isDraggingSelf) return;
                              e.preventDefault();
                              if (dragOverIdx !== idx) setDragOverIdx(idx);
                            }}
                            onDragLeave={() => {
                              if (dragOverIdx === idx) setDragOverIdx(null);
                            }}
                            onDrop={(e) => {
                              e.preventDefault();
                              setDragOverIdx(null);
                              setIsDraggingSelf(false);
                              moveSelfToSlotIndex(idx);
                            }}
                            className={cn(
                              'w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg border border-transparent hover:border-border hover:bg-surface-raised/60 text-left transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent',
                              isDropTarget && 'border-accent/50 bg-accent/5'
                            )}
                          >
                            <span className="text-xs text-muted truncate pl-5">
                              {entry.label}
                            </span>
                          </button>
                        )}
                      </React.Fragment>
                    );
                  })}
                </div>
              </>
            )}

            <div className="pt-3 border-t border-border flex items-center justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setModalOpen(false)}
                className="font-mono text-xs cursor-pointer"
              >
                Cancel
              </Button>
              <Button
                type="button"
                size="sm"
                onClick={handleApplyDraft}
                className="font-mono text-xs cursor-pointer"
              >
                Apply
              </Button>
            </div>
          </DialogPrimitive.Content>
        </DialogPrimitive.Portal>
      </DialogPrimitive.Root>
    </div>
  );
}
