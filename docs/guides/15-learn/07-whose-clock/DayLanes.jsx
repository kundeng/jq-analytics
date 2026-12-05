import { useState } from 'react';
import { CLOCKS, COLOUR, DAYS, inOffice, instants, wall } from './data.js';
import styles from './chapter.module.css';

// One lane per day; each request stands at the hour the chosen clock shows.
export default function DayLanes() {
  const [at, setAt] = useState(0);
  const [, offsetAt] = CLOCKS[at];
  const points = instants().map((r) => ({ ...r, w: wall(r.at, offsetAt(r.at)) }));
  const hits = points.filter((p) => inOffice(p.w)).map((p) => p.id);
  const left = 64, right = 590, top = 34, gap = 58, x = (h) => left + (h / 24) * (right - left);
  return (
    <div className={styles.card}>
      <div className={styles.bar} role="group" aria-label="Which clock">
        {CLOCKS.map(([name], i) => <button key={name} type="button" className={styles.step} aria-pressed={i === at} onClick={() => setAt(i)}>{name}</button>)}
      </div>
      <p className={styles.tally} aria-live="polite">In office hours: <b>{hits.length}</b> ({hits.join(', ')}). The number at the end of a lane is its count for the day. R8 has no time, so it is on none.</p>
      <svg className={styles.svg} viewBox={`0 0 660 ${top + DAYS.length * gap + 4}`} role="img" aria-label={`Requests by day and hour on the clock chosen: ${points.map((p) => `${p.id} ${p.w.day} ${p.w.text}`).join(', ')}`}>
        {[0, 8, 17, 24].map((h) => <text key={h} x={x(h)} y="18" fontSize="13" textAnchor="middle" fill="currentColor" opacity=".75">{String(h).padStart(2, '0')}:00</text>)}
        {DAYS.map(([day, name], i) => {
          const y = top + i * gap + 26, here = points.filter((p) => p.w.day === day), weekend = name.startsWith('S');
          return (
            <g key={day}>
              {!weekend && <rect x={x(8)} y={y - 24} width={x(17) - x(8)} height="46" rx="6" fill={COLOUR.office} opacity=".18" />}
              <text x="2" y={y + 5} fontSize="14" fontWeight="600" fill="currentColor">{name}</text>
              <line x1={left} x2={right} y1={y} y2={y} stroke="currentColor" opacity=".25" />
              {here.map((p, n) => {
                const same = here.slice(0, n).filter((q) => Math.abs(q.w.hour - p.w.hour) < 0.01).length;
                const near = here.slice(0, n).some((q) => { const d = p.w.hour - q.w.hour; return d > 0.01 && d < 1.7; }) ? 1 : 0;
                return (
                  <g key={p.id}>
                    <circle cx={x(p.w.hour) + same * 22} cy={y} r="8" fill={inOffice(p.w) ? COLOUR.office : 'currentColor'} opacity={inOffice(p.w) ? 1 : 0.55} />
                    <text x={x(p.w.hour) + same * 22} y={y - 12} fontSize="13" fontWeight="600" textAnchor="middle" fill="currentColor">{p.id}</text>
                    {same === 0 && <text x={x(p.w.hour) + near * 28} y={y + 24} fontSize="13" textAnchor="middle" fill="currentColor" opacity=".8">{here.some((q) => q.id !== p.id && q.w.text === p.w.text) ? `both ${p.w.text}` : p.w.text}</text>}
                  </g>
                );
              })}
              <text x="640" y={y + 6} fontSize="16" fontWeight="600" textAnchor="middle" fill="currentColor">{here.length}</text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
