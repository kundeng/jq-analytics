import { useState } from 'react';
import { ADDRS, MAX, alerts, asOf, holder } from './data.js';
import Bars, { laneY, x } from './Bars.jsx';
import styles from './chapter.module.css';

const LIMITS = [null, 100, 60, 45, 30, 20];
const named = (d) => d ?? 'nobody';

export default function WhoHeld() {
  const [limit, setLimit] = useState(null);
  const [addr, setAddr] = useState('A1');
  const [at, setAt] = useState(120);
  const shown = asOf(addr, at, limit);
  const answers = alerts.map((a) => ({ ...a, tempting: asOf(a.addr, a.at, limit), right: holder(a.addr, a.at) }));
  const agree = answers.filter((a) => a.tempting.device === a.right).length;
  return (
    <div className={styles.card}>
      <div className={styles.bar} role="group" aria-label="Alert or address">
        <span>Alert:</span>
        {alerts.map((a) => <button key={a.id} type="button" className={styles.step} aria-pressed={a.addr === addr && a.at === at} onClick={() => { setAddr(a.addr); setAt(a.at); }}>{a.id}</button>)}
        <span>or address:</span>
        {ADDRS.map((a) => <button key={a} type="button" className={styles.step} aria-pressed={a === addr} onClick={() => setAddr(a)}>{a}</button>)}
      </div>
      <label className={styles.slide}>Minute <b>{at}</b>
        <input type="range" min="0" max={MAX} value={at} onChange={(e) => setAt(Number(e.target.value))} />
      </label>
      <Bars label={`Leases of two addresses as bars. ${addr} at minute ${at}: the as-of answer is ${named(shown.device)}, the interval answer is ${named(holder(addr, at))}`}>
        {alerts.map((a) => (
          <g key={a.id}>
            <circle cx={x(a.at)} cy={laneY(a.addr)} r="7" fill="#fff" stroke="#111" strokeWidth="2.5" />
            <text x={x(a.at)} y={laneY(a.addr) - 22} fontSize="13" fontWeight="700" textAnchor="middle" fill="currentColor">{a.id}</text>
          </g>
        ))}
        <line x1={x(at)} x2={x(at)} y1={laneY(addr) - 17} y2={laneY(addr) + 26} stroke="currentColor" strokeWidth="2.5" />
        {shown.age !== null && <path d={`M ${x(at)} ${laneY(addr) + 20} H ${x(shown.from)}`} stroke="currentColor" strokeWidth="2" strokeDasharray="3 3" fill="none" />}
      </Bars>
      <p className={styles.say} aria-live="polite">
        {addr} at minute {at}. The as-of join looks back {shown.age === null ? 'and finds nothing' : `${shown.age} minutes to the event at ${shown.from}`} and says <b>{named(shown.device)}</b>. The intervals say <b>{named(holder(addr, at))}</b>.
      </p>
      <div className={styles.bar} role="group" aria-label="Age limit of the as-of join">
        <span>Age limit:</span>
        {LIMITS.map((l) => <button key={String(l)} type="button" className={styles.step} aria-pressed={l === limit} onClick={() => setLimit(l)}>{l === null ? 'none' : `${l} min`}</button>)}
      </div>
      <table className={styles.table}>
        <thead><tr><th>alert</th><th className={styles.num}>age</th><th>as-of says</th><th>intervals say</th></tr></thead>
        <tbody>{answers.map((a) => (
          <tr key={a.id} className={a.tempting.device === a.right ? undefined : styles.mark}>
            <td><code>{a.id}</code></td><td className={styles.num}>{a.tempting.age}</td><td>{named(a.tempting.device)}</td><td><b>{named(a.right)}</b></td>
          </tr>
        ))}</tbody>
      </table>
      <p className={styles.after}>The as-of join is right for {agree} of {answers.length} alerts.</p>
    </div>
  );
}
