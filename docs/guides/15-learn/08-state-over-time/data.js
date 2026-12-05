// The chapter's twelve status changes, and the blocks its picture cuts them into. The numbers come from events.json alone.
import events from './events.json';

export { events };
export const COLOUR = { Open: '#b04c14', Work: '#2468b4', Waiting: '#6c5ba8', Closed: '#5c6875' };
export const IDS = events.map((e) => e.id).filter((id, i, all) => all.indexOf(id) === i);
export const inOrder = (id) => events.filter((e) => e.id === id).sort((a, b) => a.at - b.at);

// One request's blocks, as state_blocks gives them: cut where the status differs from the one before.
export function blocks(id) {
  const rows = inOrder(id);
  const starts = rows.map((r, i) => i).filter((i) => i === 0 || rows[i].status !== rows[i - 1].status);
  return starts.map((i, j) => {
    const next = starts[j + 1];
    const end = next === undefined ? null : rows[next].at;
    return { state: rows[i].status, start: rows[i].at, end, duration: end === null ? null : end - rows[i].at, events: (next ?? rows.length) - i };
  });
}
export const startsBlock = (rows, i) => i === 0 || rows[i].status !== rows[i - 1].status;
export const reopened = (id) => blocks(id).filter((b, i, all) => i > 0 && all[i - 1].state === 'Closed').length;
