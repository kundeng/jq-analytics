// The chapter's ten counts, and the grid they fold into. Every picture is computed from counts.json.
import counts from './counts.json';

export { counts };
export const COLOUR = { Network: '#2f7dd1', Desktop: '#c2571a' };
export const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May'];
export const GROUPS = counts.map((r) => r.group).filter((g, i, all) => all.indexOf(g) === i);

// fill_grid: a missing group and month becomes a row with count 0.
export function filledRows() {
  return GROUPS.flatMap((group) => MONTHS.flatMap((_, m) => {
    const found = counts.filter((r) => r.group === group && r.month === m + 1);
    return found.length ? found : [{ group, month: m + 1, count: 0, added: true }];
  }));
}
// pivot: the counts of one cell, and their sum, or null when there are none.
export const cellOf = (rows, group, month) => rows.filter((r) => r.group === group && r.month === month);
export const sumOf = (cell) => (cell.length ? cell.reduce((a, r) => a + r.count, 0) : null);
// unpivot: one row for each cell of the grid.
export const unfolded = (rows) => GROUPS.flatMap((group) => MONTHS.map((_, m) => {
  const cell = cellOf(rows, group, m + 1);
  return { group, month: m + 1, count: sumOf(cell), merged: cell.length > 1, added: cell.length === 0 || Boolean(cell[0].added) };
}));
