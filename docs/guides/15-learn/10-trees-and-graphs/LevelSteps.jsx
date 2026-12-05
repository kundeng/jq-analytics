import { useState } from 'react';
import { BLUE, ORANGE, SERVICES, deps, hopsFrom, levelOf, needsOf } from './data.js';
import styles from './chapter.module.css';

const W = 660, BOX = 104, TALL = 36;
const LAST = Math.max(...SERVICES.map(levelOf));
// one column per level, the services of a column in the order of the rows
const place = (s) => {
  const level = levelOf(s), column = SERVICES.filter((t) => levelOf(t) === level);
  return { x: 70 + (level * (W - 140)) / LAST, y: 60 + column.indexOf(s) * 62 };
};
const tallest = Math.max(...SERVICES.map((s) => place(s).y));

export default function LevelSteps() {
  const [how, setHow] = useState('level');
  const [at, setAt] = useState(0);
  const hops = hopsFrom('network');
  const numberOf = (s) => (how === 'level' ? levelOf(s) : hops.find((h) => h.node === s)?.hops ?? null);
  const last = Math.max(...SERVICES.map((s) => numberOf(s) ?? 0));
  const round = SERVICES.filter((s) => numberOf(s) === at);
  const broken = round.filter((s) => needsOf(s).some((n) => numberOf(n) === null || numberOf(n) >= at));
  const list = (names) => names.join(', ');
  const pick = (h) => { setHow(h); setAt(0); };
  return (
    <div className={styles.card}>
      <div className={styles.bar} role="group" aria-label="Which number">
        <button type="button" className={styles.step} aria-pressed={how === 'level'} onClick={() => pick('level')}>levels (topo_order)</button>
        <button type="button" className={styles.step} aria-pressed={how === 'hops'} onClick={() => pick('hops')}>distance from network (hops)</button>
      </div>
      <div className={styles.bar}>
        <button type="button" className={styles.step} disabled={at === 0} onClick={() => setAt(at - 1)}>Previous round</button>
        <button type="button" className={styles.step} disabled={at === last} onClick={() => setAt(at + 1)}>Next round</button>
        <span>round {at}</span>
      </div>
      <p className={styles.say} aria-live="polite">
        Round {at}: {list(round)}. {broken.length === 0
          ? (at === 0 && how === 'level' ? 'They need nothing from the others.' : how === 'hops' && at === 0 ? 'The start.' : `Everything ${round.length === 1 ? 'it needs' : 'they need'} was done in an earlier round.`)
          : broken.map((s) => `${s} needs ${list(needsOf(s).filter((n) => numberOf(n) === null || numberOf(n) >= at))}, which is not done yet.`).join(' ')}
        {how === 'hops' && at === last ? ` Never reached: ${list(SERVICES.filter((s) => numberOf(s) === null))}.` : ''}
      </p>
      <svg className={styles.svg} viewBox={`0 0 ${W} ${tallest + 44}`} role="img" aria-label={`Services and what they need. Round ${at}: ${list(round)}${broken.length ? `, too early: ${list(broken)}` : ''}`}>
        <defs><marker id="jqa10-arrow" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="8" markerHeight="8" orient="auto"><path d="M0 0 L8 4 L0 8 z" fill="currentColor" /></marker></defs>
        {deps.map((d) => {
          const a = place(d.needs), b = place(d.service);
          const far = levelOf(d.service) - levelOf(d.needs) > 1;   // an edge over a column runs under the box in it and comes up from below
          const x1 = a.x + BOX / 2, x2 = b.x - BOX / 2 - 2;
          return <path key={d.needs + d.service} d={far ? `M ${x1} ${a.y} H ${b.x - 40} Q ${b.x} ${a.y}, ${b.x} ${b.y + TALL / 2 + 2}` : `M ${x1} ${a.y} L ${x2} ${b.y}`} fill="none" stroke="currentColor" strokeWidth="1.5" opacity=".6" markerEnd="url(#jqa10-arrow)" />;
        })}
        {SERVICES.map((s) => {
          const p = place(s), n = numberOf(s), done = n !== null && n < at, current = n === at, bad = broken.includes(s);
          const colour = bad ? '#b3261e' : current ? ORANGE : BLUE;
          return (
            <g key={s}>
              <rect x={p.x - BOX / 2} y={p.y - TALL / 2} width={BOX} height={TALL} rx="8" fill={done || current ? colour : 'var(--ifm-background-color, Canvas)'} stroke={done || current ? colour : 'currentColor'} strokeWidth="2" strokeDasharray={done || current ? undefined : '4 4'} />
              <text x={p.x} y={p.y + 5} fontSize="15" fontWeight="600" textAnchor="middle" fill={done || current ? '#fff' : 'currentColor'}>{s}{bad ? ' !' : ''}</text>
            </g>
          );
        })}
      </svg>
      <p className={styles.after}>An arrow goes from what is needed to what needs it. Blue: done. Orange: this round. Red with !: too early. Dashed: not yet.</p>
    </div>
  );
}
