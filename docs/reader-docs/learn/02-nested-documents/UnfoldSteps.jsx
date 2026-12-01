import { useState } from 'react';
import { COLOUR, flat, hoursOf, meanOf, requests, unnested } from './data.js';
import styles from './chapter.module.css';

const STEPS = [
  ['Three documents', 'One row per request. The number in each comments list is all that decides what comes next.'],
  ['Flatten', 'The objects inside a row become columns, named by their path. The list stays a list, and there are still three rows.'],
  ['Unnest', 'Each comment becomes a row, and the rest of its request is copied onto it. A request with no comment gives no row: R5 is gone.'],
  ['Unnest, outer', 'The same, but a request with an empty list is kept once, with a null comment.'],
];

export default function UnfoldSteps() {
  const [at, setAt] = useState(0);
  const rows = at < 2 ? requests.map((r) => ({ key: r.id, request: r })) : unnested(at === 3);
  const columns = at === 0 ? ['id', 'group', 'times'] : ['id', 'group.name', 'times.opened', 'times.resolved'];
  return (
    <div className={styles.card}>
      <div className={styles.bar} role="group" aria-label="Steps">
        {STEPS.map(([name], i) => <button key={name} type="button" className={styles.step} aria-pressed={i === at} onClick={() => setAt(i)}>{i + 1}. {name}</button>)}
      </div>
      <p className={styles.say} aria-live="polite">{STEPS[at][1]}</p>
      <div className={styles.wide}>
        <table className={styles.table}>
          <thead><tr>{columns.map((c) => <th key={c}>{c}</th>)}<th>{at < 2 ? 'comments' : 'comment.by'}</th></tr></thead>
          <tbody>
            {rows.map(({ key, request: r, comment }) => {
              const cells = at === 0 ? { id: r.id, group: '{ name, site }', times: '{ opened, resolved }' } : flat(r);
              return (
                <tr key={key} style={{ boxShadow: `inset 5px 0 ${COLOUR[r.id]}` }}>
                  {columns.map((c) => <td key={c}>{c === 'id' ? <b>{cells[c]}</b> : cells[c]}</td>)}
                  <td>{at < 2 ? `[ ${r.comments.length} ]` : comment ? comment.by : <em className={styles.empty}>null</em>}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className={styles.tally}>
        {requests.map((r) => `${r.id}: ${at < 2 ? 1 : rows.filter((x) => x.request.id === r.id).length}`).join('  +  ')}  =  <b>{rows.length} rows</b>
      </p>
      {at === 2 && <p className={styles.tally}>The mean of the hours over these rows is {meanOf(rows.map((x) => hoursOf(x.request)))}; over the requests it is {meanOf(requests.map(hoursOf))}.</p>}
    </div>
  );
}
