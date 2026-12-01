// The chapter's two lists, the repairs, and what changed between them. Every picture is computed from hosts.json.
import hosts from './hosts.json';

export const yesterday = hosts.yesterday;
export const today = hosts.today;
export const FIELDS = ['host', 'site', 'cores', 'memory'];
export const show = (v) => (v === null ? null : typeof v === 'string' ? `"${v}"` : String(v));

// Each repair is on or off. A dropped row stays in the list, marked, so it can be drawn.
export const REPAIRS = [
  ['drop', 'Drop the row with no site'],
  ['cast', 'Make cores a number'],
  ['name', 'ap01 is app01'],
];
export function repaired(on) {
  return today.map((r) => ({
    ...r,
    host: on.name && r.host === 'ap01' ? 'app01' : r.host,
    cores: on.cast ? Number(r.cores) : r.cores,
    dropped: Boolean(on.drop) && r.site === null,
  }));
}
// diff_tables: one entry per key that differs, sorted by key; or the first key that stands twice, which stops it.
export function diff(rows) {
  const now = rows.filter((r) => !r.dropped), keys = now.map((r) => r.host);
  const twice = keys.find((k, i) => keys.indexOf(k) !== i);
  if (twice !== undefined) return { twice, changes: [] };
  const all = keys.concat(yesterday.map((r) => r.host)).filter((k, i, a) => a.indexOf(k) === i).sort();
  const changes = [];
  all.forEach((key) => {
    const a = now.find((r) => r.host === key), b = yesterday.find((r) => r.host === key);
    if (!b) changes.push({ key, change: 'added', fields: [] });
    else if (!a) changes.push({ key, change: 'removed', fields: [] });
    else {
      const fields = FIELDS.filter((f) => a[f] !== b[f]).sort();
      if (fields.length) changes.push({ key, change: 'changed', fields });
    }
  });
  return { twice: null, changes };
}
