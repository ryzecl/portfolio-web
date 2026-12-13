// components/admin/experience-detail-actions.tsx
'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { ExperienceItem } from '@/types/credentials';
import { deleteExperienceAction } from '@/app/admin/experience/actions';
import { ExperienceDialog, CompanyPrefill } from '@/components/admin/experience-dialog';
import { DeleteConfirmDialog } from '@/components/admin/delete-confirm-dialog';
import { Button } from '@/components/ui/button';
import { Edit2, Plus } from 'lucide-react';

interface ExperienceDetailActionsProps {
  experience: ExperienceItem;
  existingExperiences?: ExperienceItem[];
}

export function ExperienceDetailActions({
  experience,
  existingExperiences,
}: ExperienceDetailActionsProps) {
  const [dialogOpen, setDialogOpen] = useState(false);
  const [addRoleMode, setAddRoleMode] = useState(false);
  const router = useRouter();

  const handleDelete = async () => {
    try {
      await deleteExperienceAction(experience.id);
      toast.success('Experience deleted', {
        description: `"${experience.role}" at ${experience.organization} has been removed.`,
      });
      router.push('/admin/experience');
    } catch (err: any) {
      toast.error('Failed to delete experience', {
        description: err.message,
      });
    }
  };

  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <Button
          variant="outline"
          size="sm"
          onClick={() => {
            setAddRoleMode(true);
            setDialogOpen(true);
          }}
          className="font-mono text-xs cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5 mr-1.5" />
          Add Role at {experience.organization}
        </Button>

        <Button
          variant="outline"
          size="sm"
          onClick={() => {
            setAddRoleMode(false);
            setDialogOpen(true);
          }}
          className="font-mono text-xs cursor-pointer"
        >
          <Edit2 className="w-3.5 h-3.5 mr-1.5" />
          Edit Entry
        </Button>

        <DeleteConfirmDialog
          title="Delete Experience?"
          description={`Do you want to permanently delete "${experience.role}" at ${experience.organization}?`}
          onConfirm={handleDelete}
          variant="outline"
          showLabel
          label="Delete"
        />
      </div>

      <ExperienceDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        experience={addRoleMode ? null : experience}
        prefillCompany={
          addRoleMode
            ? ({
                organization: experience.organization,
                industry: experience.industry || experience.location || '',
                organization_url: experience.organization_url || '',
                priority: experience.priority ?? 1,
              } satisfies CompanyPrefill)
            : null
        }
        existingExperiences={existingExperiences || [experience]}
      />
    </>
  );
}
