// The chapter's eight opened times (UTC text) and the site's clock: five hours behind UTC in winter, four in summer.
// The change is the one the program's zone table holds for 2026-11-01; the page runs it as tz("America/Detroit").
import requests from './requests.json';

export { requests };
export const CHANGE = Date.parse('2026-11-01T06:00:00Z') / 1000;
export const COLOUR = { summer: '#c2571a', winter: '#2f7dd1', office: '#2b8a57' };
export const DAYS = [['2026-10-30', 'Fri 30'], ['2026-10-31', 'Sat 31'], ['2026-11-01', 'Sun 1'], ['2026-11-02', 'Mon 2']];
export const CLOCKS = [
  ['The site’s clock', (s) => (s < CHANGE ? -4 : -5)],
  ['UTC', () => 0],
  ['Always 4 behind', () => -4],
  ['Always 5 behind', () => -5],
];
export const instants = () => requests.filter((r) => r.opened !== '').map((r) => ({ id: r.id, at: Date.parse(`${r.opened.replace(' ', 'T')}Z`) / 1000 }));
export const siteOffset = CLOCKS[0][1];
// The clock on the wall, as {day, hour, text}, for an instant and an offset in hours.
export function wall(at, offset) {
  const d = new Date((at + offset * 3600) * 1000), h = d.getUTCHours(), m = d.getUTCMinutes();
  return { day: d.toISOString().slice(0, 10), weekday: d.getUTCDay(), hour: h + m / 60, text: `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}` };
}
export const inOffice = (w) => w.weekday >= 1 && w.weekday <= 5 && w.hour >= 8 && w.hour < 17;
