import { useState } from 'react';
import { requests } from './data.js';
import styles from './chapter.module.css';

// The same filter on one array and on the rows one at a time. Every answer is worked out from the rows.
const FILTERS = [
  ['length', (v) => String(Array.isArray(v) ? v.length : Object.keys(v).length)],
  ['to_entries | length', (v) => String(Object.keys(v).length)],
  ['keys | last', (v) => (Array.isArray(v) ? String(v.length - 1) : JSON.stringify(Object.keys(v).sort().pop()))],
];

export default function OneOrMany() {
  const [many, setMany] = useState(false);
  const [at, setAt] = useState(0);
  const inputs = many ? requests : [requests];
  const [name, run] = FILTERS[at];
  return (
    <div className={styles.card}>
      <div className={styles.bar} role="group" aria-label="What the filter is given">
        <button type="button" className={styles.step} aria-pressed={!many} onClick={() => setMany(false)}>One array</button>
        <button type="button" className={styles.step} aria-pressed={many} onClick={() => setMany(true)}>Eight separate rows</button>
      </div>
      <div className={styles.bar} role="group" aria-label="The filter">
        {FILTERS.map(([f], i) => <button key={f} type="button" className={styles.step} aria-pressed={i === at} onClick={() => setAt(i)}><code className={styles.plain}>{f}</code></button>)}
      </div>
      <p className={styles.say} aria-live="polite">
        {many ? 'Eight values go in, so the filter runs eight times and prints eight answers. Each run sees one row: an object with five fields.' : 'One value goes in, so the filter runs once and prints one answer. It sees the whole table: an array of eight rows.'}
      </p>
      <div className={styles.runs}>
        {inputs.map((v, i) => (
          <div key={i} className={styles.lane}>
            {Array.isArray(v) ? v.map((r) => <span key={r.id} className={styles.pill}>{r.id}</span>) : <span className={styles.pill}>{v.id}</span>}
            <div className={styles.result}><code>{name}</code><span>{run(v)}</span></div>
          </div>
        ))}
      </div>
    </div>
  );
}
