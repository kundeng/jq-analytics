import { COLOUR, clock, requests } from './data.js';
import styles from './chapter.module.css';

export default function Requests({ highlight = [] }) {
  return (
    <div className={styles.card}>
      <table className={styles.table}>
        <thead><tr><th>id</th><th>group</th><th className={styles.num}>at</th><th className={styles.num}>clock</th><th className={styles.num}>hours</th></tr></thead>
        <tbody>
          {requests.map((r) => (
            <tr key={r.id} className={highlight.includes(r.id) ? styles.mark : undefined}>
              <td><code>{r.id}</code></td>
              <td><span className={styles.chip}><i className={styles.dot} style={{ background: COLOUR[r.group] }} />{r.group}</span></td>
              <td className={styles.num}>{r.at}</td>
              <td className={styles.num}><span className={styles.empty}>{clock(r.at)}</span></td>
              <td className={styles.num}>{r.hours ?? <em className={styles.empty}>still open</em>}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
