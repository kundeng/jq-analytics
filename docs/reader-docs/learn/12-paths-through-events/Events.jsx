import { COLOUR, clock, day, events } from './data.js';
import styles from './chapter.module.css';

const half = Math.ceil(events.length / 2);
const Part = ({ rows, highlight }) => (
  <table className={styles.table}>
    <thead><tr><th>user</th><th>at</th><th>step</th></tr></thead>
    <tbody>{rows.map((e) => (
      <tr key={e.user + e.at} className={highlight.includes(e.user) ? styles.mark : undefined}>
        <td><code>{e.user}</code></td><td>{day(e)}, {clock(e)}</td>
        <td><span className={styles.chip}><i className={styles.dot} style={{ background: COLOUR[e.step] }} />{e.step}</span></td>
      </tr>
    ))}</tbody>
  </table>
);

export default function Events({ highlight = [] }) {
  return <div className={`${styles.card} ${styles.two}`}><Part rows={events.slice(0, half)} highlight={highlight} /><Part rows={events.slice(half)} highlight={highlight} /></div>;
}
