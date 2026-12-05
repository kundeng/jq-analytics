// The chapter's six requests, and how its pictures name and colour a group. The numbers come from requests.json alone.
import requests from './requests.json';

export { requests };
export const COLOUR = { Network: '#2f7dd1', Desktop: '#c2571a', none: '#7a6bb5' };
export const nameOf = (group) => group ?? 'no group';
export const colourOf = (group) => COLOUR[group ?? 'none'];

// Groups in the order their key first appears, as group_agg gives them.
// Plain arrays only: the site's browser build turns a spread of a Map into something else.
export function groups() {
  const found = [];
  for (const r of requests) {
    let g = found.find((x) => x.group === r.group);
    if (!g) found.push((g = { group: r.group, rows: [] }));
    g.rows.push(r);
  }
  return found.map((g) => ({ ...g, hours: g.rows.map((r) => r.hours).filter((h) => h !== null).sort((a, b) => a - b) }));
}
export const median = (sorted) => { const n = sorted.length; return n === 0 ? null : n % 2 ? sorted[(n - 1) / 2] : (sorted[n / 2 - 1] + sorted[n / 2]) / 2; };
export const lowerMiddle = (sorted) => (sorted.length ? sorted[Math.ceil(sorted.length / 2) - 1] : null);
