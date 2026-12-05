import { useState } from 'react';
import { colourOf, joined, pairs, requests, siteTable } from './data.js';
import styles from './chapter.module.css';

const JOINS = [
  ['inner', 'join_inner', 'One row for each line.'],
  ['left', 'join_left', 'One row for each line, and one for each request with no line.'],
  ['anti', 'join_anti', 'One row for each request with no line. No site fields.'],
  ['anti sites', 'join_anti from the sites', 'The same, the other way round: one row for each site with no line.'],
  ['nest', 'join_nest', 'One row for each request, with a list of its sites. The list may be empty.'],
  ['lookup', 'lookup', 'One row for each request, with one site or null. A site listed twice stops it.'],
];

export default function JoinPairs() {
  const [kind, setKind] = useState('inner');
  const [twice, setTwice] = useState(false);
  const [guess, setGuess] = useState(null);
  const right = siteTable(twice), found = pairs(right), rows = joined(kind, right);
  const rule = JOINS.find((j) => j[0] === kind)[2];
  const change = (f) => { f(); setGuess(null); };
  const top = 34, gap = 40, x1 = 210, x2 = 440, rowH = 30, ry = (j) => top + j * 60;
  const lit = (kindOfRow, k) => {
    const paired = found.some((p) => (kindOfRow === 'l' ? p.i : p.j) === k);
    if (kind === 'anti') return kindOfRow === 'l' && !paired;
    if (kind === 'anti sites') return kindOfRow === 'r' && !paired;
    if (kind === 'inner') return paired;
    return kindOfRow === 'l' || paired;
  };
  const box = (x, y, w, key, label, colour, on) => (
    <g key={key} opacity={on ? 1 : 0.35}>
      <rect x={x} y={y} width={w} height={rowH} rx="7" fill="none" stroke={colour} strokeWidth={on ? 2.2 : 1.2} />
      <text x={x + 12} y={y + 20} fontSize="15" fill="currentColor">{label}</text>
    </g>
  );
  return (
    <div className={styles.card}>
      <div className={styles.bar} role="group" aria-label="Which join">
        {JOINS.map(([id, name]) => <button key={id} type="button" className={styles.step} aria-pressed={kind === id} onClick={() => change(() => setKind(id))}>{name}</button>)}
      </div>
      <div className={styles.bar}>
        <button type="button" className={styles.step} aria-pressed={twice} onClick={() => change(() => setTwice(!twice))}>South listed twice</button>
      </div>
      <svg className={styles.svg} viewBox="0 0 650 284" role="img" aria-label={`Requests on the left, sites on the right, ${found.length} lines: ${found.map((p) => `${p.l.id} to ${p.r.name}`).join(', ')}`}>
        <text x="10" y="20" fontSize="15" fontWeight="600" fill="currentColor">requests</text>
        <text x={x2} y="20" fontSize="15" fontWeight="600" fill="currentColor">sites</text>
        {found.map((p) => (
          <line key={`${p.i}-${p.j}`} x1={x1} y1={top + p.i * gap + rowH / 2} x2={x2} y2={ry(p.j) + rowH / 2}
            stroke={colourOf(p.l.site)} strokeWidth="2.5" opacity={kind.startsWith('anti') ? 0.25 : 1} />
        ))}
        {requests.map((r, i) => box(10, top + i * gap, x1 - 10, r.id, `${r.id}    ${r.site ?? 'no site'}`, colourOf(r.site), lit('l', i)))}
        {right.map((s, j) => box(x2, ry(j), 200, s.name, `${s.site}    ${s.name}`, colourOf(s.site), lit('r', j)))}
      </svg>
      <p className={styles.said}>How many rows will it give? Pick a number.</p>
      <div className={styles.bar} role="group" aria-label="Your count">
        {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => <button key={n} type="button" className={styles.step} aria-pressed={guess === n} onClick={() => setGuess(n)}>{n}</button>)}
        <button type="button" className={styles.step} aria-pressed={guess === 'stops'} onClick={() => setGuess('stops')}>it stops</button>
      </div>
      <div aria-live="polite">
        {guess !== null && (
          <>
            <p><b>{rows === null ? 'It stops with an error.' : `${rows.length} ${rows.length === 1 ? 'row' : 'rows'}.`}</b> {guess === (rows === null ? 'stops' : rows.length) ? 'As you said. ' : ''}{rule}</p>
            <div className={styles.lanes}>{(rows ?? []).map((t) => <div key={t} className={styles.row}>{t}</div>)}</div>
          </>
        )}
      </div>
    </div>
  );
}
