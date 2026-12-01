import { COLOUR, events } from './data.js';
import styles from './chapter.module.css';

// The rows as they came in. `marks` gives a row position its note.
export default function Events({ marks = {} }) {
  return (
    <div className={styles.card}>
      <table className={styles.table}>
        <thead><tr><th>id</th><th className={styles.num}>at</th><th>status</th><th>group</th><th><span className={styles.empty}>note</span></th></tr></thead>
        <tbody>
          {events.map((e, i) => (
            <tr key={i} className={marks[i] ? styles.mark : undefined}>
              <td><code>{e.id}</code></td>
              <td className={styles.num}>{e.at}</td>
              <td><span className={styles.chip}><i className={styles.dot} style={{ background: COLOUR[e.status] }} />{e.status}</span></td>
              <td>{e.group}</td>
              <td><span className={styles.empty}>{marks[i] ?? ''}</span></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
