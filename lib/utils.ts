import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { format, parseISO, isValid } from 'date-fns';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/**
 * Format string tanggal (ISO YYYY-MM-DD atau tahun) menjadi representasi ramah 'MMM yyyy' (e.g. 'Jan 2026').
 */
export function formatExperienceDate(dateStr?: string | null, fallback = ''): string {
  if (!dateStr) return fallback;
  const trimmed = dateStr.trim();
  if (!trimmed) return fallback;

  if (trimmed.toLowerCase() === 'present') return 'Present';

  // Format YYYY-MM-DD atau ISO Timestamp
  if (/^\d{4}-\d{2}-\d{2}/.test(trimmed)) {
    try {
      const d = parseISO(trimmed);
      if (isValid(d)) {
        return format(d, 'MMM yyyy');
      }
    } catch {
      // fallback
    }
  }

  // Jika string hanya tahun (misal '2026')
  if (/^\d{4}$/.test(trimmed)) {
    return trimmed;
  }

  return trimmed;
}

/**
 * Konversi string tanggal pengalaman ('2026-09-01', 'Sep 2026', '2026', 'Present')
 * menjadi angka timestamp untuk pengurutan kronologis role dalam satu perusahaan.
 */
export function parseExperienceTimestamp(dateStr?: string | null): number {
  if (!dateStr) return 0;
  const trimmed = dateStr.trim();
  if (!trimmed) return 0;

  if (trimmed.toLowerCase() === 'present') {
    return Number.MAX_SAFE_INTEGER;
  }

  if (/^\d{4}$/.test(trimmed)) {
    return new Date(parseInt(trimmed, 10), 0, 1).getTime();
  }

  if (/^\d{4}-\d{2}-\d{2}/.test(trimmed)) {
    try {
      const d = parseISO(trimmed);
      if (isValid(d)) return d.getTime();
    } catch {
      // fallback below
    }
  }

  const parsed = Date.parse(trimmed);
  return Number.isNaN(parsed) ? 0 : parsed;
}
