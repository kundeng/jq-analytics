// The chapter's one stream, read as its two tables. Every picture is computed from stream.json.
import stream from './stream.json';

export const requests = stream.filter((r) => r.type === 'request');
export const sites = stream.filter((r) => r.type === 'site');
const COLOUR = { N: '#2f7dd1', S: '#c2571a', W: '#2c8a5b' };
export const colourOf = (site) => COLOUR[site] ?? '#7a6bb5';

// South written a second time, as a site list with a repeated row would have it.
export const repeated = { ...sites.find((s) => s.site === 'S'), name: 'South desk' };
export const siteTable = (twice) => (twice ? sites.concat([repeated]) : sites);

// One pair for each request and site with the same key; a null key never matches.
export function pairs(right) {
  const out = [];
  requests.forEach((l, i) => right.forEach((r, j) => { if (l.site !== null && l.site === r.site) out.push({ i, j, l, r }); }));
  return out;
}

// The rows each join gives, as short texts.
export function joined(kind, right) {
  const found = pairs(right), of = (i) => found.filter((p) => p.i === i);
  const pairText = (p) => `${p.l.id} + ${p.r.name}`;
  if (kind === 'inner') return found.map(pairText);
  if (kind === 'left') return requests.flatMap((l, i) => (of(i).length ? of(i).map(pairText) : [`${l.id}, no site fields`]));
  if (kind === 'anti') return requests.filter((l, i) => !of(i).length).map((l) => l.id);
  if (kind === 'anti sites') return right.filter((r, j) => !found.some((p) => p.j === j)).map((r) => r.name);
  if (kind === 'nest') return requests.map((l, i) => `${l.id} with [${of(i).map((p) => p.r.name).join(', ')}]`);
  const keys = right.map((r) => r.site);   // lookup: a repeated key stops it
  if (keys.some((k, j) => keys.indexOf(k) !== j)) return null;
  return requests.map((l, i) => `${l.id} with ${of(i).length ? of(i)[0].r.name : 'null'}`);
}
