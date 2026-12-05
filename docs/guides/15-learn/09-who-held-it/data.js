// The chapter's lease events and alerts, the intervals built from them, and both answers for a moment. The numbers come from desk.json alone.
import desk from './desk.json';

export const leases = desk.leases;
export const alerts = desk.alerts;
export const ADDRS = ['A1', 'A2'];
export const COLOUR = { 'laptop-1': '#2468b4', 'tablet-2': '#b04c14', 'phone-3': '#6c5ba8', 'laptop-4': '#2b7a4b' };
export const MAX = 240;

const RANK = { open: 0, hold: 1, release: 2 };

// The rules of intervals_from_events, on one address's events.
function build(addr, events) {
  const rows = events.filter((e) => e.addr === addr).sort((a, b) => a.at - b.at || RANK[a.kind] - RANK[b.kind]);
  const out = [];
  let cur = null;
  const close = (ended_by, end) => { out.push({ ...cur, end: end ?? cur.end, ended_by }); cur = null; };
  for (const e of rows) {
    if (cur && cur.end !== null && e.at >= cur.end) close('lapsed');
    if (e.kind === 'release') { if (cur && cur.holder === e.device) close('released', e.at); }
    else if (cur && cur.holder === e.device) { cur.events += 1; cur.end = e.ttl === null ? null : cur.end === null ? e.at + e.ttl : Math.max(cur.end, e.at + e.ttl); }
    else {
      if (cur) close('taken_over', e.at);
      cur = { resource: addr, holder: e.device, start: e.at, end: e.ttl === null ? null : e.at + e.ttl, events: 1, start_seen: e.kind === 'open' };
    }
  }
  if (cur) close('open');
  return out;
}
export function intervals(count = leases.length) {
  const seen = leases.slice(0, count);
  return ADDRS.flatMap((a) => build(a, seen));
}

// The holder by interval: start included, end not.
export const holder = (addr, at) => intervals().find((i) => i.resource === addr && i.start <= at && (i.end === null || at < i.end))?.holder ?? null;

// The as-of answer: the latest open or hold at or before the moment, unless it is older than the limit.
export function asOf(addr, at, limit) {
  const rows = leases.filter((e) => e.addr === addr && e.kind !== 'release' && e.at <= at).sort((a, b) => a.at - b.at);
  const last = rows[rows.length - 1];
  if (!last) return { device: null, age: null };
  const age = at - last.at;
  return { device: limit !== null && age > limit ? null : last.device, age, from: last.at };
}

// What one event did, told from the intervals before and after it.
export function said(k) {
  const e = leases[k - 1], before = intervals(k - 1).filter((i) => i.resource === e.addr), after = intervals(k).filter((i) => i.resource === e.addr);
  const last = before[before.length - 1], now = after[after.length - 1];
  if (e.kind === 'release') {
    return last && last.holder === e.device && now.ended_by === 'released'
      ? `${e.device} gives ${e.addr} up at ${e.at}. Its interval ends there, before its ${last.end - last.start} minutes were over.`
      : `${e.device} releases ${e.addr} at ${e.at}, but it no longer holds it. Nothing changes.`;
  }
  if (after.length === before.length) return `${e.device} renews ${e.addr} at ${e.at}. The same interval now runs to ${now.end}.`;
  const prev = after[after.length - 2];
  const how = !prev ? '' : prev.ended_by === 'lapsed' ? ` ${prev.holder} had let it lapse at ${prev.end}.` : prev.ended_by === 'taken_over' ? ` ${prev.holder} still held it, so its interval ends now: taken over.` : ` It was free since ${prev.end}.`;
  return `${e.device} ${e.kind === 'open' ? 'gets' : 'renews'} ${e.addr} at ${e.at}, good until ${now.end}.${how}${now.start_seen ? '' : ' When it first got the address is not in the log.'}`;
}
