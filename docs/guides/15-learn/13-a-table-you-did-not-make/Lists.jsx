import { FIELDS, show } from './data.js';
import styles from './chapter.module.css';

// One list as a table. mark(row, i) gives the row's class; lit(row, field) says whether a value differs.
export default function List({ title, rows, mark = () => undefined, lit = () => false }) {
  return (
    <div>
      <h4>{title}</h4>
      <table className={styles.table}>
        <thead><tr><th>row</th>{FIELDS.map((f) => <th key={f}>{f}</th>)}</tr></thead>
        <tbody>{rows.map((r, i) => (
          <tr key={i} className={mark(r, i)}>
            <td>{i + 1}</td>
            {FIELDS.map((f) => <td key={f} className={lit(r, f) ? styles.differs : undefined}>{r[f] === null ? <em className={styles.empty}>none</em> : f === 'host' ? <code>{r[f]}</code> : f === 'site' ? r[f] : show(r[f])}</td>)}
          </tr>
        ))}</tbody>
      </table>
    </div>
  );
}
