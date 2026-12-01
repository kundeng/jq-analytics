import { COLOUR, MONTHS, counts } from './data.js';
import styles from './chapter.module.css';

export default function Counts({ highlight }) {
  return (
    <div className={styles.card}>
      <table className={styles.table}>
        <thead><tr><th>group</th><th className={styles.num}>month</th><th className={styles.num}>count</th></tr></thead>
        <tbody>
          {counts.map((r, i) => (
            <tr key={i} className={highlight && r.group === highlight.group && r.month === highlight.month ? styles.mark : undefined}>
              <td><span className={styles.chip}><i className={styles.dot} style={{ background: COLOUR[r.group] }} />{r.group}</span></td>
              <td className={styles.num}>{r.month} <span className={styles.empty}>{MONTHS[r.month - 1]}</span></td>
              <td className={styles.num}>{r.count}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
