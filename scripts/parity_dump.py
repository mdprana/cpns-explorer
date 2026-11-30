"""Independent Python projection of the raw SSCASN JSON, used only by scripts/parity.ts.
Usage: python3 scripts/parity_dump.py <raw.json>
Emits one JSON object: {rows, seats, excluded, ids} with the projected Vacancy fields."""
import json
import re
import sys

FIELDS = ('id', 'instansi', 'jenis', 'jabatanKode', 'jabatan', 'lokasi', 'jumlah',
          'usiaMin', 'usiaMax', 'pendidikan', 'jenjang', 'jobdesc', 'gajiMin',
          'gajiMax', 'disabilitas', 'butuhStr', 'syarat')


def text(value):
    return re.sub(r'<[^>]*>', '', value.replace('\r\n', '\n'))


def tokens(value, upper=False):
    return [s.strip().upper() if upper else s.strip() for s in value.split(' | ')]


def project(r):
    return dict(zip(FIELDS, [r['id'], r['instansi'], r['jenis_formasi'],
        r['jabatan_kode'], r['nama_jabatan'], tokens(r['lokasi_formasi']),
        r['jumlah'], r['usia_min'], r['usia_max'], tokens(r['nama_pendidikan'], True),
        tokens(r['group_pendidikan']),
        text(r['jobdesc']) if r['jobdesc'] is not None else None,
        r['penghasilan_min'], r['penghasilan_max'],
        None if r['is_disabilitas'] is None else r['is_disabilitas'] == '1',
        r['is_butuh_str'] == '1',
        [{'text': text(s['nama']), 'mandatory': s['mandatory'] == 1} for s in r['persyaratan']]]))


raw = json.load(open(sys.argv[1], encoding='utf-8'))['data']
cpns = [r for r in raw if r['jenis_pengadaan'] == 'CPNS']
rows = [project(r) for r in cpns]
print(json.dumps({
    'rows': rows,
    'seats': sum(r['jumlah'] for r in rows),
    'excluded': len(raw) - len(rows),
    'ids': len(raw),
}, ensure_ascii=False, separators=(',', ':')))
