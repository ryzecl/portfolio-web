// app/admin/education/actions.ts
'use server';

import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/server';
import {
  syncSingleRowPriority,
  normalizeRemainingPriorities,
  applyOrderedIdsPriority,
} from '@/lib/priority';
import { GenericActionState } from '@/types/credentials';

export async function upsertEducationAction(
  prevState: GenericActionState | null,
  formData: FormData
): Promise<GenericActionState> {
  const id = formData.get('id') as string | null;
  const major = (formData.get('major') as string)?.trim() || (formData.get('role') as string)?.trim();
  const program = (formData.get('program') as string)?.trim() || null;
  const institution = (formData.get('institution') as string)?.trim() || (formData.get('organization') as string)?.trim();
  const gpa = (formData.get('gpa') as string)?.trim() || null;
  const start_date = (formData.get('start_date') as string)?.trim();
  const end_date_raw = (formData.get('end_date') as string)?.trim() || null;
  const is_current = formData.get('is_current') === 'on' || formData.get('is_current') === 'true';
  const end_date = is_current || !end_date_raw ? null : end_date_raw;
  const final_is_current = is_current || !end_date;

  const description = (formData.get('description') as string)?.trim() || null;
  const priority = parseInt((formData.get('priority') as string) || '1', 10);

  // Parsing array prestasi / distingsi (achievements)
  const achievementsRaw = (formData.get('achievements') as string) || (formData.get('highlights') as string) || '';
  const achievements = achievementsRaw
    .split('\n')
    .map((s) => s.trim())
    .filter(Boolean);

  const errors: Record<string, string> = {};
  if (!major) {
    errors.major = 'Jurusan / Bidang studi wajib diisi.';
  } else if (major.length < 2) {
    errors.major = 'Jurusan / Bidang studi minimal 2 karakter.';
  }

  if (!institution) {
    errors.institution = 'Institusi / Universitas wajib diisi.';
  } else if (institution.length < 2) {
    errors.institution = 'Nama institusi minimal 2 karakter.';
  }

  if (!start_date) {
    errors.start_date = 'Bulan & tahun mulai wajib dipilih.';
  }

  if (end_date && start_date && new Date(end_date) < new Date(start_date)) {
    errors.end_date = 'Tanggal lulus tidak boleh lebih awal dari tanggal mulai.';
  }

  if (Object.keys(errors).length > 0) {
    return {
      error: 'Mohon periksa kolom yang ditandai merah di bawah.',
      errors,
    };
  }

  const supabase = await createClient();

  const payload: Record<string, any> = {
    major,
    program,
    institution,
    gpa,
    start_date,
    end_date,
    is_current: final_is_current,
    description,
    achievements,
    priority,
    updated_at: new Date().toISOString(),
  };

  let usedFallbackExperiencesTable = false;

  async function saveToTable(
    tableName: 'educations' | 'experiences',
    dataObj: Record<string, any>
  ): Promise<{ error: any; savedId: string | null }> {
    if (id) {
      const res = await supabase.from(tableName).update(dataObj).eq('id', id);
      return { error: res.error, savedId: id };
    } else {
      const res = await supabase
        .from(tableName)
        .insert(dataObj)
        .select('id')
        .single();
      return { error: res.error, savedId: res.data?.id || null };
    }
  }

  // Upaya 1: Simpan ke tabel mandiri 'educations' dengan skema mutakhir
  let result = await saveToTable('educations', payload);

  // Fallback 1: Jika tabel educations di Supabase belum memiliki kolom 'program'
  if (result.error && (result.error.code === 'PGRST204' && result.error.message.includes('program'))) {
    const payloadNoProgram = { ...payload };
    delete payloadNoProgram.program;
    result = await saveToTable('educations', payloadNoProgram);
  }

  // Fallback 1b: Jika tabel educations di Supabase masih menggunakan nama kolom lama (role, organization, highlights)
  if (result.error && (result.error.code === 'PGRST204' || result.error.message.includes('major') || result.error.message.includes('institution'))) {
    const legacyPayload: Record<string, any> = {
      role: major,
      organization: institution,
      start_date,
      end_date,
      is_current: final_is_current,
      description,
      highlights: achievements,
      priority,
      updated_at: new Date().toISOString(),
    };
    result = await saveToTable('educations', legacyPayload);
  }

  // Fallback 2: Jika tabel 'educations' belum dibuat di Supabase, fallback ke tabel 'experiences' dengan type='education'
  if (result.error && (result.error.code === 'PGRST205' || result.error.message.includes('educations'))) {
    usedFallbackExperiencesTable = true;
    const fallbackPayload = {
      role: major,
      organization: institution,
      start_date,
      end_date,
      is_current: final_is_current,
      description,
      highlights: achievements,
      priority,
      type: 'education',
    };
    result = await saveToTable('experiences', fallbackPayload);
  }

  if (result.error) {
    return { error: result.error.message };
  }

  if (result.savedId) {
    await syncSingleRowPriority(supabase, {
      table: usedFallbackExperiencesTable ? 'experiences' : 'educations',
      targetId: result.savedId,
      desiredPriority: priority,
      allowZero: false,
      typeFilter: usedFallbackExperiencesTable ? 'education' : undefined,
    });
  }

  revalidatePath('/admin/education');
  revalidatePath('/about');
  revalidatePath('/');
  return { success: true, message: 'Data riwayat pendidikan berhasil disimpan.' };
}

export async function deleteEducationAction(id: string): Promise<void> {
  if (!id) return;

  const supabase = await createClient();

  // Coba hapus dari educations
  const { error } = await supabase.from('educations').delete().eq('id', id);

  // Jika tabel educations belum ada, hapus dari experiences
  if (error && (error.code === 'PGRST205' || error.message.includes('educations'))) {
    await supabase.from('experiences').delete().eq('id', id);
  } else {
    await normalizeRemainingPriorities(supabase, {
      table: 'educations',
      allowZero: false,
    });
  }

  revalidatePath('/admin/education');
  revalidatePath('/about');
  revalidatePath('/');
}

export async function reorderEducationsAction(
  orderedIds: string[]
): Promise<GenericActionState> {
  if (!Array.isArray(orderedIds) || orderedIds.length === 0) {
    return { error: 'No education items provided for reordering.' };
  }

  const supabase = await createClient();
  const res = await applyOrderedIdsPriority(supabase, {
    table: 'educations',
    orderedRankedIds: orderedIds,
    allowZero: false,
  });

  if (res.error) return { error: res.error };

  revalidatePath('/admin/education');
  revalidatePath('/about');
  revalidatePath('/');
  return { success: true, message: 'Education display order updated.' };
}
