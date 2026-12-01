/** Format an integer rupiah amount with thousands separators. Null becomes a dash. */
export function wordFormat(n: number | null | undefined): string {
  if (n === null || n === undefined) return '-';
  const s = Math.abs(Math.trunc(n)).toString();
  let out = '';
  for (let i = 0; i < s.length; i++) {
    if (i > 0 && (s.length - i) % 3 === 0) out += '.';
    out += s[i];
  }
  return n < 0 ? `-${out}` : out;
}

const BULAN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'] as const;

/** ISO instant to Indonesian WITA date and time parts ("30 Nov 2026", "14:13 WITA"). Null when unparseable. */
export function waktuWita(iso: string): { tanggal: string; jam: string } | null {
  const t = Date.parse(iso);
  if (Number.isNaN(t)) return null;
  const d = new Date(t + 8 * 3600_000);
  const p = (n: number) => String(n).padStart(2, '0');
  return {
    tanggal: `${d.getUTCDate()} ${BULAN[d.getUTCMonth()]} ${d.getUTCFullYear()}`,
    jam: `${p(d.getUTCHours())}:${p(d.getUTCMinutes())} WITA`,
  };
}

const KEEP_UPPER = new Set(['PSTI', 'RI', 'TNI', 'POLRI', 'SDM', 'ASN', 'APBN', 'SPBE', 'BMN', 'PPPK', 'D', 'S', 'IT', 'TI', 'KPK', 'BNN', 'BIN', 'PTP']);
const ROMAN = /^(?:I|II|III|IV|V|VI|VII|VIII|IX|X)$/;
const SMALL = new Set(['dan', 'di', 'ke', 'dari', 'untuk', 'yang', 'atau', 'pada', 'dalam', 'dengan']);

/** Render-only casing: ALL-CAPS strings become title case (acronyms and roman numerals kept); mixed case is untouched. */
export function titleCaps(s: string): string {
  if (s !== s.toUpperCase() || s === s.toLowerCase()) return s;
  let first = true;
  return s.replace(/\p{L}+/gu, (w) => {
    const lead = first;
    first = false;
    if (KEEP_UPPER.has(w) || ROMAN.test(w)) return w;
    const lower = w.toLowerCase();
    if (!lead && SMALL.has(lower)) return lower;
    return lower[0].toUpperCase() + lower.slice(1);
  });
}
