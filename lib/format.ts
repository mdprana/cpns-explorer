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
