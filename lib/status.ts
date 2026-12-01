import { lookupHistory, type HistoryGroup } from './history.ts';
import crosswalk from '../data/crosswalk-2024.json' with { type: 'json' };

export const STATUSES = ['kosong', 'sepi', 'longgar', 'ketat'] as const;
export type Status = (typeof STATUSES)[number];

export const STATUS_LABEL: Record<Status, string> = {
  kosong: 'Kosong', sepi: 'Sepi', longgar: 'Longgar', ketat: 'Ketat',
};

/** Display cut-offs chosen by this site (not official): applicants per seat. */
export const SEPI_BELOW = 1;
export const KETAT_FROM = 3;

export const STATUS_RULE =
  `Kosong: 0 peserta. Sepi: kurang dari ${SEPI_BELOW} peserta per kursi. Longgar: ${SEPI_BELOW} sampai kurang dari ${KETAT_FROM}. Ketat: ${KETAT_FROM} atau lebih. Ambang ini penanda tampilan situs ini, bukan ketentuan resmi.`;

export type StatusInfo = { status: Status; ratio: number; peserta: number; formasi: number; groupId: string };

/** Participants per seat from the matched 2024 group; null when the group lacks both counts. */
export function applicantRatio(g: Pick<HistoryGroup, 'counts'>): { ratio: number; peserta: number; formasi: number } | null {
  const peserta = g.counts.peserta_skd;
  const formasi = g.counts.formasi;
  if (typeof peserta !== 'number' || typeof formasi !== 'number' || formasi <= 0) return null;
  return { ratio: peserta / formasi, peserta, formasi };
}

export function statusOf(ratio: number): Status {
  if (ratio <= 0) return 'kosong';
  if (ratio < SEPI_BELOW) return 'sepi';
  if (ratio < KETAT_FROM) return 'longgar';
  return 'ketat';
}

/** Status only for vacancies with an exact 2024 crosswalk match that carries applicant counts. */
export function statusFor(vacancyId: string): StatusInfo | null {
  const g = lookupHistory(vacancyId);
  if (!g) return null;
  const a = applicantRatio(g);
  return a ? { status: statusOf(a.ratio), ...a, groupId: g.id } : null;
}

const ALL: ReadonlyMap<string, StatusInfo> = new Map(
  Object.keys(crosswalk.map).flatMap((id) => {
    const s = statusFor(id);
    return s ? [[id, s] as const] : [];
  }),
);

export function statusMap(): ReadonlyMap<string, StatusInfo> {
  return ALL;
}

/** Counts per status over the vacancy ids that exist in the current feed. */
export function statusCounts(ids: Iterable<string>, map: ReadonlyMap<string, StatusInfo> = ALL): Record<Status, number> {
  const out: Record<Status, number> = { kosong: 0, sepi: 0, longgar: 0, ketat: 0 };
  for (const id of ids) {
    const s = map.get(id);
    if (s) out[s.status]++;
  }
  return out;
}
