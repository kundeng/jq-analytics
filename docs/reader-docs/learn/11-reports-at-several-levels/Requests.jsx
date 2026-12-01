import { COLOUR, NAMES, PRESENT, CALENDAR, SITES, requests } from './data.js';
import styles from './chapter.module.css';

const half = Math.ceil(requests.length / 2);
const Part = ({ rows }) => (
  <table className={styles.table}>
    <thead><tr><th>id</th><th>site</th><th>opened</th><th className={styles.num}>hours</th></tr></thead>
    <tbody>{rows.map((r) => (
      <tr key={r.id}>
        <td><code>{r.id}</code></td>
        <td><span className={styles.chip}><i className={styles.dot} style={{ background: COLOUR[r.site] }} />{r.site}</span></td>
        <td>{r.opened}</td><td className={styles.num}>{r.hours}</td>
      </tr>
    ))}</tbody>
  </table>
);

export default function Requests() {
  const none = CALENDAR.filter((m) => !PRESENT.includes(m)).map((m) => `nothing in ${NAMES[m]}`);
  const gone = SITES.flatMap((s) => PRESENT.filter((m) => !requests.some((r) => r.site === s && r.month === m)).map((m) => `nothing for ${s} in ${NAMES[m]}`));
  return (
    <div className={styles.card}>
      <div className={styles.two}><Part rows={requests.slice(0, half)} /><Part rows={requests.slice(half)} /></div>
      <p className={styles.why}><span className={styles.mark}>Not in any row: <b>{none.concat(gone).join('; ')}</b>.</span></p>
    </div>
  );
}
