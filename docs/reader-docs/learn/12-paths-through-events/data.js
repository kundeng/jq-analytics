// The chapter's fourteen events, and how far each user gets. Every picture is computed from events.json.
import events from './events.json';

export { events };
export const STEPS = ['open', 'fill', 'submit'];
export const COLOUR = { open: '#2f7dd1', fill: '#2c8a5b', submit: '#c2571a' };
export const PERIODS = ['2026-01', '2026-02', '2026-03'];
export const NAMES = { '2026-01': 'Jan', '2026-02': 'Feb', '2026-03': 'Mar' };
export const USERS = events.map((e) => e.user).filter((u, i, all) => all.indexOf(u) === i);
const seconds = (e) => Date.parse(e.at) / 1000;
export const day = (e) => `${NAMES[e.at.slice(0, 7)]} ${Number(e.at.slice(8, 10))}`;
export const clock = (e) => e.at.slice(11, 16);
export const of = (user) => events.filter((e) => e.user === user).sort((a, b) => seconds(a) - seconds(b));

// The deepest chain of steps in time order, each within the limit of its first step; null is no limit.
// A chain is tried from every first step, and the first of the deepest ones is kept.
export function chain(user, limit) {
  const mine = of(user);
  let best = [];
  mine.filter((e) => e.step === STEPS[0]).forEach((first) => {
    const found = [first];
    for (let i = 1; i < STEPS.length; i += 1) {
      const last = found[found.length - 1];
      const next = mine.find((e) => e.step === STEPS[i] && seconds(e) >= seconds(last) && (limit === null || seconds(e) <= seconds(first) + limit));
      if (!next) break;
      found.push(next);
    }
    if (found.length > best.length) best = found;
  });
  return best;
}
export const reached = (limit) => STEPS.map((_, i) => USERS.filter((u) => chain(u, limit).length > i).length);

// Who was seen in which month, and the month each user was first seen.
export const seen = (user, period) => events.some((e) => e.user === user && e.at.startsWith(period));
export const cohort = (user) => PERIODS.find((p) => seen(user, p));
