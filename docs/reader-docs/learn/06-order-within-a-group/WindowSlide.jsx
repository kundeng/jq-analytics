import { useState } from 'react';
import { COLOUR, FUNCTIONS, clock, inOrder } from './data.js';
import styles from './chapter.module.css';

export default function WindowSlide() {
  const [group, setGroup] = useState('Network');
  const [which, setWhich] = useState(4);
  const [at, setAt] = useState(0);
  const rows = inOrder(group), f = FUNCTIONS[which], i = Math.min(at, rows.length - 1), reads = f.reads(rows, i);
  const left = 24, right = 630, y = 82, x = (m) => left + (m / 130) * (right - left);
  // the shaded stretch: 60 minutes of time for rolling, otherwise from the first row read to the last
  const from = f.span ? x(rows[i].at - f.span) : reads.length ? x(rows[reads[0]].at) - 17 : null;
  const to = f.span ? x(rows[i].at) : reads.length ? x(rows[reads[reads.length - 1]].at) + 17 : null;
  const start = from === null ? null : Math.max(from, 2);
  const show = (v) => (v === null ? 'null' : String(v));
  return (
    <div className={styles.card}>
      <div className={styles.bar} role="group" aria-label="Group">
        {['Network', 'Desktop'].map((g) => <button key={g} type="button" className={styles.step} aria-pressed={g === group} onClick={() => { setGroup(g); setAt(0); }}>{g}</button>)}
      </div>
      <div className={styles.bar} role="group" aria-label="Window function">
        {FUNCTIONS.map((fn, k) => <button key={fn.id} type="button" className={styles.step} aria-pressed={k === which} onClick={() => setWhich(k)}>{fn.id}</button>)}
      </div>
      <p className={styles.say}>{f.say}</p>
      <svg className={styles.svg} viewBox="0 0 660 138" role="img" aria-label={`${group} requests on a line of time. For ${rows[i].id} the function reads ${reads.length ? reads.map((k) => rows[k].id).join(', ') : 'no row'}`}>
        {start !== null && <rect x={start} y={y - 36} width={to - start} height="72" rx="8" fill={COLOUR[group]} opacity=".18" />}
        {f.span && from > 2 && <line x1={from} x2={from} y1={y - 36} y2={y + 36} stroke={COLOUR[group]} strokeWidth="2" strokeDasharray="4 4" />}
        <line x1={left} x2={right} y1={y} y2={y} stroke="currentColor" opacity=".3" />
        {rows.map((r, k) => (
          <g key={r.id} opacity={reads.includes(k) || k === i ? 1 : 0.4}>
            <text x={x(r.at)} y={y - 18} fontSize="14" textAnchor="middle" fill="currentColor" fontWeight={k === i ? 700 : 400}>{r.hours === null ? 'open' : `${r.hours} h`}</text>
            <circle cx={x(r.at)} cy={y} r="9" fill={r.hours === null ? 'none' : COLOUR[group]} stroke={COLOUR[group]} strokeWidth="2.5" />
            {k === i && <circle cx={x(r.at)} cy={y} r="14" fill="none" stroke="currentColor" strokeWidth="2" />}
            <text x={x(r.at)} y={y + 28} fontSize="13" textAnchor="middle" fill="currentColor">{clock(r.at)}</text>
          </g>
        ))}
        <text x={left - 12} y="18" fontSize="13" fill="currentColor" opacity=".75">ring: this row · shaded: what the function reads · hollow: no hours yet</text>
      </svg>
      <div className={styles.bar} style={{ marginTop: '.9rem' }}>
        <button type="button" className={styles.step} disabled={i === 0} onClick={() => setAt(i - 1)}>Previous row</button>
        <button type="button" className={styles.step} disabled={i === rows.length - 1} onClick={() => setAt(i + 1)}>Next row</button>
        <span aria-live="polite">{rows[i].id}: reads {reads.length ? reads.map((k) => rows[k].id).join(', ') : 'nothing'}, gives <b>{show(f.value(rows, i))}</b></span>
      </div>
      <table className={styles.table}>
        <thead><tr><th>id</th><th className={styles.num}>at</th><th className={styles.num}>hours</th><th className={styles.num}>new column</th></tr></thead>
        <tbody>{rows.map((r, k) => (
          <tr key={r.id} className={k === i ? styles.mark : undefined}>
            <td><code>{r.id}</code></td><td className={styles.num}>{r.at}</td><td className={styles.num}>{show(r.hours)}</td>
            <td className={styles.num}>{k <= i ? <b>{show(f.value(rows, k))}</b> : ''}</td>
          </tr>
        ))}</tbody>
      </table>
    </div>
  );
}
