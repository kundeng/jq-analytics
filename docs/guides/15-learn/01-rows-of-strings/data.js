// The chapter's eight requests, all text, and what each stage of the program makes of them. Nothing here is typed in but the rows' JSON.
import requests from './requests.json';

export { requests };
export const COLOUR = { open: '#7a6bb5', marker: '#c2571a', blank: '#b03a6f', measured: '#2f7dd1' };
export const isMarker = (text) => text === 'N/A';
export const replaced = (text) => (isMarker(text) ? null : text);
// Text to seconds since 1970, read as UTC; an empty cell and a null give null.
export const toSeconds = (text) => (text === null || text === '' ? null : Date.parse(`${text.replace(' ', 'T')}Z`) / 1000);
export const hoursOf = (r) => {
  const from = toSeconds(replaced(r.opened)), to = toSeconds(replaced(r.resolved));
  return from === null || to === null ? null : (to - from) / 3600;
};
export const whyNot = (r) => {
  if (hoursOf(r) !== null) return null;
  if (r.state !== 'Resolved') return ['open', 'not resolved yet'];
  return isMarker(r.resolved) ? ['marker', 'resolved time lost'] : ['blank', 'opened time lost'];
};
export const measured = () => requests.map((r) => ({ id: r.id, hours: hoursOf(r) })).filter((r) => r.hours !== null);
export const short = (text) => text.slice(5, 16);
