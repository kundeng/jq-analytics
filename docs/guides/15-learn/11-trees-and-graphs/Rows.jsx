import { deps, nodes } from './data.js';
import styles from './chapter.module.css';

// The chart as it is nested, one line per place, set in by its depth.
export function Org({ highlight = [] }) {
  return (
    <div className={styles.card}>
      <table className={styles.table}>
        <thead><tr><th>place</th><th>role</th><th className={styles.num}>people</th></tr></thead>
        <tbody>
          {nodes().map((n) => (
            <tr key={n.id} className={highlight.includes(n.id) ? styles.mark : undefined}>
              <td style={{ paddingLeft: `${0.7 + n.depth * 1.6}rem` }}><code>{n.id}</code></td>
              <td>{n.role}</td>
              <td className={styles.num}>{n.people ?? <em className={styles.empty}>empty place</em>}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function Deps() {
  return (
    <div className={styles.card}>
      <table className={styles.table}>
        <thead><tr><th>service</th><th>needs</th><th className={styles.num}>minutes</th></tr></thead>
        <tbody>{deps.map((d) => <tr key={d.service + d.needs}><td>{d.service}</td><td>{d.needs}</td><td className={styles.num}>{d.minutes}</td></tr>)}</tbody>
      </table>
    </div>
  );
}
