import { requests } from './data.js';
import styles from './chapter.module.css';

const FIELDS = ['id', 'group', 'state', 'opened', 'resolved'];

export default function Requests({ highlight = [] }) {
  return (
    <div className={styles.card}>
      <div className={styles.wide}>
        <table className={styles.table}>
          <thead><tr>{FIELDS.map((f) => <th key={f}>{f}</th>)}</tr></thead>
          <tbody>
            {requests.map((r) => (
              <tr key={r.id} className={highlight.includes(r.id) ? styles.mark : undefined}>
                {FIELDS.map((f) => <td key={f}><code>"{r[f]}"</code></td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
