export const TIMELINE_SOURCE = 'https://api-rekrutmen.bkn.go.id/portal/api/tahapan';
export const EVENT_ID = '01a1f6d0-b9de-7098-8ffc-ea929f5ad285';
export type Stage = { id: string; name: string; order: number; start: string; end: string };
export type Institution = { id: string; name: string; stages: Stage[] };
export type TimelineData = { institutions: Institution[]; lastChecked: string; lastSuccessfulUpdate: string | null; sourceRevision: null; contentDigest: string | null; stale: boolean; unavailable: boolean };

function object(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Invalid timeline object');
  return value as Record<string, unknown>;
}
function text(value: unknown): string {
  if (typeof value !== 'string' || !value.trim() || value.length > 500) throw new Error('Invalid timeline text');
  return value;
}
export function sourceTimestamp(value: unknown): string {
  if (typeof value !== 'string' || !/^202[67]-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(value)) throw new Error('Invalid timeline timestamp');
  const iso = value.replace(' ', 'T') + '+07:00';
  const date = new Date(iso);
  if (!Number.isFinite(date.getTime()) || new Date(date.getTime() + 7 * 3600000).toISOString().slice(0, 19) !== value.replace(' ', 'T')) throw new Error('Invalid calendar date');
  return iso;
}
export function parseTimeline(value: unknown): Institution[] {
  const payload = object(value);
  if (payload.status !== 200 || payload.error !== false || !Array.isArray(payload.data)) throw new Error('Invalid timeline envelope');
  const ids = new Set<string>();
  const institutions: Institution[] = [];
  for (const raw of payload.data) {
    const row = object(raw);
    if (row.event_id !== EVENT_ID) continue;
    if (row.event_tahun !== '2026' || row.jenis_pengadaan_id !== 2) throw new Error('Wrong CPNS event/year/type');
    const id = text(row.rekrutmen_instansi_id);
    if (ids.has(id)) throw new Error('Duplicate institution');
    ids.add(id);
    if (!Array.isArray(row.rekrutmen_tahapan) || row.rekrutmen_tahapan.length < 26 || row.rekrutmen_tahapan.length > 100) throw new Error('Incomplete stages');
    const stageIds = new Set<string>();
    const stages = row.rekrutmen_tahapan.map((rawStage): Stage => {
      const stage = object(rawStage);
      const stageId = text(stage.id);
      if (stageIds.has(stageId)) throw new Error('Duplicate stage ID');
      stageIds.add(stageId);
      if (!Number.isInteger(stage.urutan) || Number(stage.urutan) < 1 || Number(stage.urutan) > 100) throw new Error('Invalid stage order');
      const start = sourceTimestamp(stage.tanggal_mulai);
      const end = sourceTimestamp(stage.tanggal_akhir);
      if (start > end) throw new Error('Reversed interval');
      if (stage.tanggal_final !== null) sourceTimestamp(stage.tanggal_final);
      return { id: stageId, name: stage.nama === null ? `Nama tahap belum tersedia (urutan ${stage.urutan})` : text(stage.nama), order: Number(stage.urutan), start, end };
    }).sort((a, b) => a.start.localeCompare(b.start) || a.order - b.order || a.id.localeCompare(b.id));
    institutions.push({ id, name: text(row.rekrutmen_instansi_nama), stages });
  }
  if (institutions.length < 22 || institutions.length > 1000) throw new Error('Incomplete CPNS coverage');
  return institutions.sort((a, b) => a.name.localeCompare(b.name) || a.id.localeCompare(b.id));
}
export function jakartaDate(now: Date): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
}
export function timelineState(now: Date, stages: Stage[]) {
  const instant = now.getTime();
  const active = stages.filter((stage) => Date.parse(stage.start) <= instant && instant <= Date.parse(stage.end));
  const next = stages.find((stage) => Date.parse(stage.start) > instant);
  const primary = active.find((stage) => /^Pendaftaran(?: Seleksi)?$/i.test(stage.name)) ?? active[0];
  return { today: jakartaDate(now), active, primary, next, phase: active.length ? 'active' : next ? (instant < Date.parse(stages[0].start) ? 'before' : 'gap') : 'after' };
}
export function formatTimelineTime(value: string): string {
  return `${value.slice(0, 10)} ${value.slice(11, 19)} WIB`;
}
