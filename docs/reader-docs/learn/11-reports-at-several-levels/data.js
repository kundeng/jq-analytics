// The chapter's ten requests, and a report's context over them. Every picture is computed from requests.json.
import raw from './requests.json';

export const COLOUR = { North: '#2f7dd1', South: '#c2571a' };
export const requests = raw.map((r) => ({ ...r, month: r.opened.slice(0, 7) }));
export const SITES = requests.map((r) => r.site).filter((s, i, all) => all.indexOf(s) === i).sort();
// The months of the calendar, and the months the rows hold.
export const CALENDAR = ['2026-01', '2026-02', '2026-03', '2026-04'];
export const NAMES = { '2026-01': 'Jan', '2026-02': 'Feb', '2026-03': 'Mar', '2026-04': 'Apr' };
export const PRESENT = requests.map((r) => r.month).filter((m, i, all) => all.indexOf(m) === i).sort();

// The rows a set of filters stands for. A filter is a value, or {to}.
export const rowsAt = (at) => requests.filter((r) => Object.keys(at).every((k) => (typeof at[k] === 'object' ? r[k] <= at[k].to : r[k] === at[k])));

const without = (at, k) => { const out = { ...at }; delete out[k]; return out; };
const shifted = (at, list) => {
  const i = at.month === undefined ? -1 : list.indexOf(at.month) - 1;
  return i < 0 ? null : { ...at, month: list[i] };
};
// Each change takes the filters of a cell and gives the filters of another context, or null when there is none.
export const CHANGES = [
  ['the cell itself', (at) => at],
  ['without_filter("month")', (at) => without(at, 'month')],
  ['without_filter("site")', (at) => without(at, 'site')],
  ['only_filters([])', () => ({})],
  ['to_date("month")', (at) => (at.month === undefined ? at : { ...at, month: { to: at.month } })],
  ['shift("month"; -1)', (at) => shifted(at, PRESENT)],
  ['on_calendar | shift', (at) => shifted(at, CALENDAR)],
];
const word = (v) => (typeof v === 'object' ? `up to ${NAMES[v.to]}` : NAMES[v] ?? v);
export const describe = (at) => (Object.keys(at).length ? Object.keys(at).map((k) => `${k}: ${word(at[k])}`).join(', ') : 'no filter at all');
// Is the cell for this site and month inside the filters?
export const covers = (at, site, month) => (at.site === undefined || at.site === site) && (at.month === undefined || (typeof at.month === 'object' ? month <= at.month.to : at.month === month));
