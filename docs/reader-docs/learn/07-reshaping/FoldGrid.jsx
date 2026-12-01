import { useState } from 'react';
import { COLOUR, GROUPS, MONTHS, cellOf, counts, filledRows, sumOf, unfolded } from './data.js';
import styles from './chapter.module.css';

const STEPS = [
  ['Long rows', 'One row for each count. Pick a row: its group chooses the line of the grid and its month chooses the column. Nothing is added up yet.'],
  ['The grid', 'One line for each group, one column for each month. Two rows met in one cell, so something must make them one number: here, a sum. One cell got no row.'],
  ['Back to rows', 'One row for each cell of the grid, empty ones included. Ten rows again, but not the same ten.'],
];

function Long({ rows, at, pick }) {
  return rows.map((r, i) => {
    const text = <><b>{r.group}</b><span>{MONTHS[r.month - 1]}</span><span className={r.count === null ? styles.empty : undefined}>{r.count === null ? 'null' : r.count}</span></>;
    const style = { borderLeftColor: COLOUR[r.group] };
    if (pick) return <button key={i} type="button" className={`${styles.row} ${styles.pick}`} style={style} aria-pressed={i === at} onClick={() => pick(i)}>{text}</button>;
    return <div key={i} className={styles.row} style={{ ...style, outline: r.added ? '2px dashed #b0392f' : r.merged ? '2px solid #2c8a5b' : 'none' }}>{text}{r.added || r.merged ? <em className={styles.empty}>{r.added ? 'new' : 'was 2 rows'}</em> : null}</div>;
  });
}

function Grid({ rows, lit, sums }) {
  return (
    <table className={styles.grid}>
      <thead><tr><th scope="col">group</th>{MONTHS.map((m) => <th key={m} scope="col">{m}</th>)}</tr></thead>
      <tbody>{GROUPS.map((group) => (
        <tr key={group}>
          <th scope="row" style={{ color: COLOUR[group] }}>{group}</th>
          {MONTHS.map((m, k) => {
            const cell = cellOf(rows, group, k + 1), v = sumOf(cell), on = lit && lit.group === group && lit.month === k + 1;
            const cls = [on ? styles.lit : '', cell.length === 0 ? styles.hole : '', cell.length > 1 ? styles.joined : ''].join(' ');
            return <td key={m} className={cls}>{cell.length === 0 ? <em className={styles.empty}>{sums ? 'null' : 'no row'}</em> : sums ? v : cell.map((r) => r.count).join(', ')}</td>;
          })}
        </tr>
      ))}</tbody>
    </table>
  );
}

export default function FoldGrid() {
  const [step, setStep] = useState(0);
  const [fill, setFill] = useState(false);
  const [at, setAt] = useState(0);
  const rows = fill ? filledRows() : counts, i = Math.min(at, rows.length - 1);
  return (
    <div className={styles.card}>
      <div className={styles.bar} role="group" aria-label="Steps">
        {STEPS.map(([name], k) => <button key={name} type="button" className={styles.step} aria-pressed={k === step} onClick={() => setStep(k)}>{k + 1}. {name}</button>)}
        <button type="button" className={styles.step} aria-pressed={fill} onClick={() => { setFill(!fill); setAt(0); }}>Fill the missing month first</button>
      </div>
      <p className={styles.say} aria-live="polite">{fill && step === 1 ? 'Desktop’s March is a row now, with count 0, so its cell holds a 0. May still joins two rows.' : fill && step === 2 ? 'One row for each cell of the grid. Desktop’s March is 0, because it was filled before the fold.' : STEPS[step][1]}</p>
      <div className={styles.two}>
        <div>
          <h4>{step === 2 ? `After unpivot: ${unfolded(rows).length} rows` : `Long: ${rows.length} rows`}</h4>
          {step === 2 ? <Long rows={unfolded(rows)} /> : <Long rows={rows} at={step === 0 ? i : -1} pick={(k) => { setAt(k); setStep(0); }} />}
        </div>
        <div>
          <h4>{step === 0 ? 'Where the rows go' : 'After pivot: 2 rows, 5 month columns'}</h4>
          <Grid rows={rows} lit={step === 0 ? rows[i] : null} sums={step > 0} />
        </div>
      </div>
    </div>
  );
}
