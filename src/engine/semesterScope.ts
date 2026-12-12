import type { AppState, SemesterId } from '../types/schedule';

// A workspace contains both semesters for context, but only its declared
// semester may change academic assignments or sessions. The other semester
// is read-only. Professor records remain local to each alternative for now.
function canonical(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(canonical);
  if (value !== null && typeof value === 'object') {
    const obj = value as Record<string, unknown>;
    return Object.fromEntries(Object.keys(obj).sort().map(k => [k, canonical(obj[k])]));
  }
  return value;
}
export function semesterScopeErrors(before: AppState, next: AppState, semester: SemesterId): string[] {
  if (semester !== 'S1' && semester !== 'S2') return ['Ámbito semestral inválido.'];
  const other = semester === 'S1' ? 'S2' : 'S1';
  const errors: string[] = [];
  for (const table of ['subjects', 'sessions'] as const) {
    const a = before[table].filter(r => r.semesterId === other);
    const b = next[table].filter(r => r.semesterId === other);
    const old = new Map(a.map(r => [r.id, JSON.stringify(canonical(r))]));
    const seen = new Set<string>();
    for (const r of b) {
      if (seen.has(r.id) || old.get(r.id) !== JSON.stringify(canonical(r))) errors.push(`${other}: modificación fuera del ámbito ${semester} (${table}: ${r.id}).`);
      seen.add(r.id);
    }
    for (const r of a) if (!seen.has(r.id)) errors.push(`${other}: registro ausente fuera del ámbito ${semester} (${table}: ${r.id}).`);
  }
  return errors;
}
