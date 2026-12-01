import { useState } from 'react';
import List from './Lists.jsx';
import { REPAIRS, diff, repaired, show, today, yesterday } from './data.js';
import styles from './chapter.module.css';

export default function DiffSteps() {
  const [on, setOn] = useState({});
  const rows = repaired(on), { twice, changes } = diff(rows);
  const of = (host) => changes.find((c) => c.key === host);
  const kind = (c) => (c ? styles[c.change] : undefined);
  const value = (c) => c.fields.map((f) => `${f} from ${show(yesterday.find((r) => r.host === c.key)[f])} to ${show(rows.find((r) => r.host === c.key && !r.dropped)[f])}`).join(', ');
  return (
    <div className={styles.card}>
      <div className={styles.bar} role="group" aria-label="Repairs to today's list">
        <span>Repair today’s list:</span>
        {REPAIRS.map(([id, label]) => <button key={id} type="button" className={styles.step} aria-pressed={Boolean(on[id])} onClick={() => setOn({ ...on, [id]: !on[id] })}>{label}</button>)}
      </div>
      <div className={styles.two}>
        <List title="Yesterday" rows={yesterday} mark={(r) => (of(r.host)?.change === 'removed' ? styles.removed : undefined)} lit={(r, f) => of(r.host)?.fields.includes(f)} />
        <List title={`Today: ${rows.filter((r) => !r.dropped).length} of ${today.length} rows`} rows={rows}
          mark={(r) => (r.dropped ? styles.gone : r.host === twice ? styles.twice : of(r.host)?.change === 'added' ? kind(of(r.host)) : undefined)}
          lit={(r, f) => !r.dropped && of(r.host)?.fields.includes(f)} />
      </div>
      <div aria-live="polite" style={{ marginTop: '1rem' }}>
        {twice !== null ? <p><b>It stops.</b> <code>{twice}</code> stands twice in today’s list, so there is no one row to compare.</p> : (
          <>
            <p><b>{changes.length} {changes.length === 1 ? 'change' : 'changes'}</b></p>
            {changes.map((c) => <div key={c.key} className={styles.row}><b>{c.key}</b><span>{c.change}{c.fields.length ? `: ${value(c)}` : ''}</span></div>)}
          </>
        )}
      </div>
    </div>
  );
}
