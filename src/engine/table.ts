import type { Fixture } from '../core/types';

export interface TableRow {
  clubId: number;
  j: number;
  g: number;
  n: number;
  p: number;
  bp: number;
  bc: number;
  pts: number;
  forme: ('V' | 'N' | 'D')[];
}

export function computeTable(clubIds: number[], fixtures: Fixture[]): TableRow[] {
  const rows = new Map<number, TableRow>(
    clubIds.map((id) => [id, { clubId: id, j: 0, g: 0, n: 0, p: 0, bp: 0, bc: 0, pts: 0, forme: [] }]),
  );
  const played = fixtures.filter((f) => f.result).sort((a, b) => a.slot - b.slot);
  for (const f of played) {
    const r = f.result;
    const h = rows.get(f.home);
    const a = rows.get(f.away);
    if (!r || !h || !a) continue;
    h.j++;
    a.j++;
    h.bp += r.hg;
    h.bc += r.ag;
    a.bp += r.ag;
    a.bc += r.hg;
    if (r.hg > r.ag) {
      h.g++; a.p++; h.pts += 3;
      h.forme.push('V'); a.forme.push('D');
    } else if (r.hg < r.ag) {
      a.g++; h.p++; a.pts += 3;
      a.forme.push('V'); h.forme.push('D');
    } else {
      h.n++; a.n++; h.pts++; a.pts++;
      h.forme.push('N'); a.forme.push('N');
    }
  }
  const out = [...rows.values()];
  for (const r of out) r.forme = r.forme.slice(-5);
  return out.sort(
    (x, y) => y.pts - x.pts || y.bp - y.bc - (x.bp - x.bc) || y.bp - x.bp || x.clubId - y.clubId,
  );
}

export const rankOf = (table: TableRow[], clubId: number): number => table.findIndex((r) => r.clubId === clubId) + 1;
