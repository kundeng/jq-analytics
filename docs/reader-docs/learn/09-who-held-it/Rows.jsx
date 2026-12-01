import { COLOUR, alerts, leases } from './data.js';
import styles from './chapter.module.css';

export function Leases({ marks = {} }) {
  return (
    <div className={styles.card}>
      <table className={styles.table}>
        <thead><tr><th>addr</th><th>device</th><th className={styles.num}>at</th><th>kind</th><th className={styles.num}>ttl</th><th><span className={styles.empty}>note</span></th></tr></thead>
        <tbody>
          {leases.map((e, i) => (
            <tr key={i} className={marks[i] ? styles.mark : undefined}>
              <td><code>{e.addr}</code></td>
              <td><span className={styles.chip}><i className={styles.dot} style={{ background: COLOUR[e.device] }} />{e.device}</span></td>
              <td className={styles.num}>{e.at}</td><td>{e.kind}</td>
              <td className={styles.num}>{e.ttl ?? <em className={styles.empty}>none</em>}</td>
              <td><span className={styles.empty}>{marks[i] ?? ''}</span></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function Alerts() {
  return (
    <div className={styles.card}>
      <table className={styles.table}>
        <thead><tr><th>id</th><th>addr</th><th className={styles.num}>at</th></tr></thead>
        <tbody>{alerts.map((a) => <tr key={a.id}><td><code>{a.id}</code></td><td><code>{a.addr}</code></td><td className={styles.num}>{a.at}</td></tr>)}</tbody>
      </table>
    </div>
  );
}
