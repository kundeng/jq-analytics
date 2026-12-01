import { colourOf, requests, sites } from './data.js';
import styles from './chapter.module.css';

const Key = ({ site }) => <span className={styles.chip}><i className={styles.dot} style={{ background: colourOf(site) }} />{site ?? <em className={styles.empty}>no site</em>}</span>;

export default function Tables({ highlight = [] }) {
  return (
    <div className={`${styles.card} ${styles.two}`}>
      <div>
        <h4>Requests</h4>
        <table className={styles.table}>
          <thead><tr><th>id</th><th>site</th><th className={styles.num}>hours</th></tr></thead>
          <tbody>{requests.map((r) => (
            <tr key={r.id} className={highlight.includes(r.id) ? styles.mark : undefined}>
              <td><code>{r.id}</code></td><td><Key site={r.site} /></td>
              <td className={styles.num}>{r.hours ?? <em className={styles.empty}>still open</em>}</td>
            </tr>
          ))}</tbody>
        </table>
      </div>
      <div>
        <h4>Sites</h4>
        <table className={styles.table}>
          <thead><tr><th>site</th><th>name</th><th className={styles.num}>target</th></tr></thead>
          <tbody>{sites.map((s) => (
            <tr key={s.site} className={highlight.includes(s.site) ? styles.mark : undefined}>
              <td><Key site={s.site} /></td><td>{s.name}</td><td className={styles.num}>{s.target}</td>
            </tr>
          ))}</tbody>
        </table>
      </div>
    </div>
  );
}
