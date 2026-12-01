// The chapter's three nested requests and the shapes its functions give them, worked out from requests.json alone.
import requests from './requests.json';

export { requests };
export const COLOUR = { R1: '#2f7dd1', R2: '#c2571a', R5: '#7a6bb5' };
export const flat = (r) => ({ id: r.id, 'group.name': r.group.name, 'times.opened': r.times.opened.slice(5, 16), 'times.resolved': r.times.resolved === '' ? '""' : r.times.resolved.slice(5, 16) });
const seconds = (text) => (text === '' ? null : Date.parse(`${text.replace(' ', 'T')}Z`) / 1000);
export const hoursOf = (r) => { const from = seconds(r.times.opened), to = seconds(r.times.resolved); return to === null ? null : (to - from) / 3600; };
// One row per comment; with outer, a request with no comment is kept once.
export function unnested(outer) {
  const rows = [];
  requests.forEach((r) => {
    const items = r.comments.length || !outer ? r.comments : [null];
    items.forEach((comment, i) => rows.push({ key: `${r.id}-${i}`, request: r, comment }));
  });
  return rows;
}
export const meanOf = (values) => { const real = values.filter((v) => v !== null); return real.reduce((a, b) => a + b, 0) / real.length; };
