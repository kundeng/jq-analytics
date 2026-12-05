import { useState } from 'react';
import { intervals, leases, said } from './data.js';
import Bars from './Bars.jsx';
import styles from './chapter.module.css';

const END = { lapsed: 'lapsed', released: 'released', taken_over: 'taken over', open: 'open' };

export default function LeaseSteps() {
  const [k, setK] = useState(1);
  const rows = intervals(k);
  return (
    <div className={styles.card}>
      <div className={styles.bar} role="group" aria-label="Events">
        <button type="button" className={styles.step} disabled={k === 1} onClick={() => setK(k - 1)}>Previous event</button>
        <button type="button" className={styles.step} disabled={k === leases.length} onClick={() => setK(k + 1)}>Next event</button>
        <button type="button" className={styles.step} onClick={() => setK(k === leases.length ? 1 : leases.length)}>{k === leases.length ? 'Back to the first' : 'All events'}</button>
        <span>event {k} of {leases.length}</span>
      </div>
      <p className={styles.say} aria-live="polite">{said(k)}</p>
      <Bars count={k} label={`The intervals after ${k} of ${leases.length} events: ${rows.map((i) => `${i.resource} ${i.holder} ${i.start} to ${i.end}`).join('; ')}`} />
      <table className={styles.table}>
        <thead><tr><th>addr</th><th>holder</th><th className={styles.num}>start</th><th className={styles.num}>end</th><th>ended by</th></tr></thead>
        <tbody>{rows.map((i) => (
          <tr key={i.resource + i.start}><td><code>{i.resource}</code></td><td>{i.holder}</td><td className={styles.num}>{i.start}</td><td className={styles.num}>{i.end}</td><td>{END[i.ended_by]}</td></tr>
        ))}</tbody>
      </table>
    </div>
  );
}
