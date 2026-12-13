// lib/priority.ts

export interface PriorityRow {
  id: string;
  priority?: number | null;
  created_at?: string | null;
  organization?: string | null;
  type?: string | null;
}

export function normalizeOrgKey(val?: string | null): string {
  return (val || '').trim().toLowerCase().replace(/\s+/g, ' ');
}

/**
 * Urutkan baris berprioritas positif (1, 2, 3...) secara deterministik,
 * menjaga urutan relatif bila sebelumnya sempat ada angka duplikat.
 */
export function sortRankedRows<T extends PriorityRow>(rows: T[]): T[] {
  return [...rows].sort((a, b) => {
    const pA = a.priority && a.priority > 0 ? a.priority : 9999;
    const pB = b.priority && b.priority > 0 ? b.priority : 9999;
    if (pA !== pB) return pA - pB;
    const tA = a.created_at ? Date.parse(a.created_at) : 0;
    const tB = b.created_at ? Date.parse(b.created_at) : 0;
    return tB - tA;
  });
}

/**
 * Terapkan posisi prioritas baru untuk 1 item pada tabel standar (projects, certificates, educations),
 * lalu geser (auto-shift) dan normalisasi seluruh item lain agar selalu berurutan 1..N tanpa duplikat/bolong.
 */
export async function syncSingleRowPriority(
  supabase: any,
  options: {
    table: 'projects' | 'certificates' | 'educations' | 'experiences';
    targetId: string;
    desiredPriority: number;
    allowZero?: boolean;
    typeFilter?: string;
  }
): Promise<void> {
  const { table, targetId, desiredPriority, allowZero = false, typeFilter } = options;

  let query = supabase.from(table).select('id, priority, created_at');
  if (typeFilter) {
    query = query.eq('type', typeFilter);
  }

  const { data: rows, error } = await query;
  if (error || !rows) return;

  const allRows = rows as PriorityRow[];
  const others = allRows.filter((r) => r.id !== targetId);

  const rankedOthers = sortRankedRows(
    others.filter((r) => !allowZero || (r.priority && r.priority > 0))
  );

  const updates: Array<{ id: string; priority: number }> = [];

  if (allowZero && desiredPriority <= 0) {
    const currentTarget = allRows.find((r) => r.id === targetId);
    if (!currentTarget || currentTarget.priority !== 0) {
      updates.push({ id: targetId, priority: 0 });
    }
    rankedOthers.forEach((row, idx) => {
      const nextP = idx + 1;
      if (row.priority !== nextP) {
        updates.push({ id: row.id, priority: nextP });
      }
    });
  } else {
    const safePriority = Math.max(1, desiredPriority || 1);
    const insertIdx = Math.min(safePriority - 1, rankedOthers.length);
    const finalOrder: Array<{ id: string; oldPriority?: number | null }> = rankedOthers.map(
      (r) => ({ id: r.id, oldPriority: r.priority })
    );
    const currentTarget = allRows.find((r) => r.id === targetId);
    finalOrder.splice(insertIdx, 0, {
      id: targetId,
      oldPriority: currentTarget?.priority,
    });

    finalOrder.forEach((item, idx) => {
      const nextP = idx + 1;
      if (item.oldPriority !== nextP) {
        updates.push({ id: item.id, priority: nextP });
      }
    });
  }

  if (updates.length > 0) {
    await Promise.all(
      updates.map((u) =>
        supabase.from(table).update({ priority: u.priority }).eq('id', u.id)
      )
    );
  }
}

/**
 * Rapikan ulang urutan 1..N setelah penghapusan item agar tidak ada nomor urut yang bolong.
 */
export async function normalizeRemainingPriorities(
  supabase: any,
  options: {
    table: 'projects' | 'certificates' | 'educations';
    allowZero?: boolean;
  }
): Promise<void> {
  const { table, allowZero = false } = options;
  const { data: rows, error } = await supabase
    .from(table)
    .select('id, priority, created_at');
  if (error || !rows) return;

  const allRows = rows as PriorityRow[];
  const ranked = sortRankedRows(
    allRows.filter((r) => !allowZero || (r.priority && r.priority > 0))
  );

  const updates: Array<{ id: string; priority: number }> = [];
  ranked.forEach((row, idx) => {
    const nextP = idx + 1;
    if (row.priority !== nextP) {
      updates.push({ id: row.id, priority: nextP });
    }
  });

  if (updates.length > 0) {
    await Promise.all(
      updates.map((u) =>
        supabase.from(table).update({ priority: u.priority }).eq('id', u.id)
      )
    );
  }
}

/**
 * Simpan urutan baris hasil Drag-and-Drop / tombol Up-Down pada tabel standar.
 */
export async function applyOrderedIdsPriority(
  supabase: any,
  options: {
    table: 'projects' | 'certificates' | 'educations' | 'experiences';
    orderedRankedIds: string[];
    allowZero?: boolean;
  }
): Promise<{ error?: string }> {
  const { table, orderedRankedIds, allowZero = false } = options;
  const { data: rows, error } = await supabase
    .from(table)
    .select('id, priority, created_at');

  if (error) return { error: error.message };
  const allRows = (rows || []) as PriorityRow[];
  const rowMap = new Map(allRows.map((r) => [r.id, r]));

  const seen = new Set<string>();
  const finalRankedIds: string[] = [];

  for (const id of orderedRankedIds) {
    if (rowMap.has(id) && !seen.has(id)) {
      seen.add(id);
      finalRankedIds.push(id);
    }
  }

  // Jaga-jaga jika ada baris ranked lain yang tidak ikut terkirim (misal karena pagination masa depan)
  const remainingRanked = sortRankedRows(
    allRows.filter(
      (r) => !seen.has(r.id) && (!allowZero || (r.priority && r.priority > 0))
    )
  );
  for (const r of remainingRanked) {
    finalRankedIds.push(r.id);
  }

  const updates: Array<{ id: string; priority: number }> = [];
  finalRankedIds.forEach((id, idx) => {
    const nextP = idx + 1;
    const prevP = rowMap.get(id)?.priority;
    if (prevP !== nextP) {
      updates.push({ id, priority: nextP });
    }
  });

  if (updates.length > 0) {
    await Promise.all(
      updates.map((u) =>
        supabase.from(table).update({ priority: u.priority }).eq('id', u.id)
      )
    );
  }

  return {};
}

/**
 * Khusus tabel `experiences`: kelompokkan per perusahaan (organization) agar:
 * 1) Beberapa role dalam perusahaan yang sama berbagi nomor priority perusahaan yang sama.
 * 2) Antar-perusahaan yang berbeda tidak pernah bentrok di nomor priority yang sama (selalu 1..M).
 */
export async function syncExperienceCompanyPriorities(
  supabase: any,
  options?: {
    targetId?: string;
    desiredCompanyPriority?: number;
    orderedCompanyKeys?: string[];
  }
): Promise<{ error?: string }> {
  const { data: rows, error } = await supabase
    .from('experiences')
    .select('id, organization, priority, created_at');

  if (error || !rows) return error ? { error: error.message } : {};

  const allRows = rows as PriorityRow[];
  if (allRows.length === 0) return {};

  const targetRow = options?.targetId
    ? allRows.find((r) => r.id === options.targetId)
    : undefined;
  const targetOrgKey = targetRow
    ? normalizeOrgKey(targetRow.organization) || `__id_${targetRow.id}`
    : undefined;

  // Bangun grup per perusahaan
  const groupMap = new Map<
    string,
    { key: string; minPriority: number; latestCreated: number; rowIds: string[] }
  >();

  for (const r of allRows) {
    const key = normalizeOrgKey(r.organization) || `__id_${r.id}`;
    const p = r.priority && r.priority > 0 ? r.priority : 9999;
    const created = r.created_at ? Date.parse(r.created_at) : 0;

    // Jika baris ini adalah target yang baru diubah priority-nya, jangan biarkan nilai barunya
    // merusak posisi lama grup sebelum kita melakukan penyisipan eksplisit di bawah.
    const isTargetOnly = r.id === options?.targetId;

    const existing = groupMap.get(key);
    if (existing) {
      existing.rowIds.push(r.id);
      if (!isTargetOnly && p < existing.minPriority) {
        existing.minPriority = p;
      }
      if (created > existing.latestCreated) {
        existing.latestCreated = created;
      }
    } else {
      groupMap.set(key, {
        key,
        minPriority: isTargetOnly ? 9999 : p,
        latestCreated: created,
        rowIds: [r.id],
      });
    }
  }

  let orderedGroups = Array.from(groupMap.values()).sort((a, b) => {
    if (a.minPriority !== b.minPriority) return a.minPriority - b.minPriority;
    return b.latestCreated - a.latestCreated;
  });

  if (options?.orderedCompanyKeys && options.orderedCompanyKeys.length > 0) {
    const byKey = new Map(orderedGroups.map((g) => [g.key, g]));
    const seen = new Set<string>();
    const nextGroups: typeof orderedGroups = [];

    for (const k of options.orderedCompanyKeys) {
      const g = byKey.get(k);
      if (g && !seen.has(k)) {
        seen.add(k);
        nextGroups.push(g);
      }
    }
    for (const g of orderedGroups) {
      if (!seen.has(g.key)) {
        nextGroups.push(g);
      }
    }
    orderedGroups = nextGroups;
  } else if (targetOrgKey && options?.desiredCompanyPriority) {
    const targetGroup = groupMap.get(targetOrgKey);
    if (targetGroup) {
      const withoutTarget = orderedGroups.filter((g) => g.key !== targetOrgKey);
      const insertIdx = Math.max(
        0,
        Math.min(options.desiredCompanyPriority - 1, withoutTarget.length)
      );
      withoutTarget.splice(insertIdx, 0, targetGroup);
      orderedGroups = withoutTarget;
    }
  }

  const rowMap = new Map(allRows.map((r) => [r.id, r]));
  const updates: Array<{ id: string; priority: number }> = [];

  orderedGroups.forEach((group, idx) => {
    const nextP = idx + 1;
    for (const id of group.rowIds) {
      if (rowMap.get(id)?.priority !== nextP) {
        updates.push({ id, priority: nextP });
      }
    }
  });

  if (updates.length > 0) {
    await Promise.all(
      updates.map((u) =>
        supabase.from('experiences').update({ priority: u.priority }).eq('id', u.id)
      )
    );
  }

  return {};
}
