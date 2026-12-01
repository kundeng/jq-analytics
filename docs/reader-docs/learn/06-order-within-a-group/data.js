// The chapter's eight requests and what each window function reads for one row. Every picture is computed from requests.json.
import requests from './requests.json';

export { requests };
export const COLOUR = { Network: '#2f7dd1', Desktop: '#c2571a' };
export const clock = (at) => `${9 + Math.floor(at / 60)}:${String(at % 60).padStart(2, '0')}`;

// One group's rows in time order. The sort is stable: rows with the same time keep their order.
export const inOrder = (group) => requests.filter((r) => r.group === group).sort((a, b) => a.at - b.at);

const upTo = (first) => (rows, i) => rows.map((_, k) => k).filter((k) => k >= first(rows, i) && k <= i);
const known = (rows, at) => at.map((k) => rows[k].hours).filter((h) => h !== null);
const mean = (list) => (list.length ? list.reduce((a, b) => a + b, 0) / list.length : null);
const sum = (list) => (list.length ? list.reduce((a, b) => a + b, 0) : null);

// id, label, the positions row i reads, the value for row i, and what to say about it.
export const FUNCTIONS = [
  { id: 'row_number', reads: upTo(() => 0), value: (rows, i) => i + 1, say: 'Counts the rows from the start of the group to this one.' },
  { id: 'lag(.at; 1)', reads: (rows, i) => (i > 0 ? [i - 1] : []), value: (rows, i) => (i > 0 ? rows[i - 1].at : null), say: 'Reads one row: the one before. The first row has none, so it gets null.' },
  { id: 'running_sum(.hours)', reads: upTo(() => 0), value: (rows, i) => sum(known(rows, upTo(() => 0)(rows, i))), say: 'Adds the hours from the start of the group to this row. An open request adds nothing.' },
  { id: 'moving_mean(.hours; 3)', reads: upTo((rows, i) => i - 2), value: (rows, i) => mean(known(rows, upTo((r, k) => k - 2)(rows, i))), say: 'Averages this row and the two before it, however long ago they were.' },
  { id: 'rolling(.at; 60; .hours; mean)', span: 60, reads: (rows, i) => rows.map((_, k) => k).filter((k) => rows[k].at > rows[i].at - 60 && rows[k].at <= rows[i].at), value: (rows, i) => mean(known(rows, rows.map((_, k) => k).filter((k) => rows[k].at > rows[i].at - 60 && rows[k].at <= rows[i].at))), say: 'Averages the last 60 minutes, however many rows that is. A row exactly 60 minutes old is out.' },
  { id: 'fill_down(.hours)', reads: (rows, i) => { let k = i; while (k >= 0 && rows[k].hours === null) k -= 1; return k < 0 ? [] : [k]; }, value: (rows, i) => { let k = i; while (k >= 0 && rows[k].hours === null) k -= 1; return k < 0 ? null : rows[k].hours; }, say: 'Reads the nearest row, this one or an earlier one, that has hours.' },
];
