import { useState } from 'react';
import { BLUE, DEEPEST, ORANGE, placed, subtree } from './data.js';
import styles from './chapter.module.css';

const W = 660, TOP = 34, GAP = 92;

export default function TreeSteps() {
  const [at, setAt] = useState(0);
  const rows = placed(), x = (n) => 62 + n.x * (W - 124), y = (n) => TOP + n.depth * GAP;
  const done = (n) => n.depth >= DEEPEST - at;       // its total is final
  const now = DEEPEST - at;                          // the depth being added up in this step
  const value = (n) => (done(n) ? subtree(n.id) : n.people ?? 0);
  const changed = rows.filter((n) => at > 0 && n.depth === now && n.children.length > 0);
  const say = at === 0
    ? 'Each place starts with its own people: 1, or 0 for the empty place P7. The row at the bottom, P8, is already finished.'
    : changed.map((n) => `${n.id}: ${n.people ?? 0} of its own, plus ${n.children.map((c) => `${subtree(c)} from ${c}`).join(', ')}, is ${subtree(n.id)}.`).join(' ');
  const name = (i) => (i === 0 ? 'Their own' : `Add up depth ${DEEPEST - i}`);
  return (
    <div className={styles.card}>
      <div className={styles.bar} role="group" aria-label="Steps">
        {Array.from({ length: DEEPEST + 1 }, (_, i) => <button key={i} type="button" className={styles.step} aria-pressed={i === at} onClick={() => setAt(i)}>{i + 1}. {name(i)}</button>)}
      </div>
      <p className={styles.say} aria-live="polite">{say}</p>
      <svg className={styles.svg} viewBox={`0 0 ${W} ${TOP + DEEPEST * GAP + 48}`} role="img" aria-label={`The org chart. ${rows.map((n) => `${n.id} ${value(n)}`).join(', ')}`}>
        {rows.filter((n) => n.parent).map((n) => {
          const p = rows.find((r) => r.id === n.parent), hot = at > 0 && p.depth === now;
          return <line key={n.id} x1={x(p)} y1={y(p)} x2={x(n)} y2={y(n)} stroke={hot ? ORANGE : 'currentColor'} strokeWidth={hot ? 3 : 1.5} opacity={hot ? 1 : 0.35} />;
        })}
        {rows.map((n) => {
          const hot = changed.some((c) => c.id === n.id);
          return (
            <g key={n.id}>
              <circle cx={x(n)} cy={y(n)} r="23" fill={hot ? ORANGE : done(n) ? BLUE : '#6b7683'} />
              <text x={x(n)} y={y(n) + 7} fontSize="19" fontWeight="700" textAnchor="middle" fill="#fff">{value(n)}</text>
              <text x={x(n)} y={y(n) + 40} fontSize="13" textAnchor="middle" fill="currentColor" stroke="var(--ifm-background-color, Canvas)" strokeWidth="4" paintOrder="stroke">{n.id}{n.people === null ? ', empty' : ''}</text>
            </g>
          );
        })}
      </svg>
      <p className={styles.after}>Orange: added up in this step. Blue: final. Gray: only its own people so far.</p>
    </div>
  );
}
