import { requests } from './data.js';
import styles from './chapter.module.css';

export default function Requests({ highlight = [] }) {
  return (
    <div className={styles.card}>
      <table className={styles.table}>
        <thead><tr><th>id</th><th>opened (UTC)</th></tr></thead>
        <tbody>
          {requests.map((r) => (
            <tr key={r.id} className={highlight.includes(r.id) ? styles.mark : undefined}>
              <td><code>{r.id}</code></td>
              <td>{r.opened === '' ? <em className={styles.empty}>no opened time</em> : <code>{r.opened}</code>}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
