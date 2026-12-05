import { useState } from 'react';
import { COLOUR, STEPS, USERS, chain, clock, day, of, reached } from './data.js';
import styles from './chapter.module.css';

const LIMITS = [['10 minutes', 600], ['1 hour', 3600], ['4 hours', 14400], ['no limit', null]];

export default function FunnelLanes() {
  const [pick, setPick] = useState(1);
  const limit = LIMITS[pick][1], counts = reached(limit);
  const left = 96, gap = 148, laneH = 84, top = 44, x = (i) => left + i * gap, depthX = 690;
  const barY = top + USERS.length * laneH + 16, full = 440;
  return (
    <div className={styles.card}>
      <div className={styles.bar} role="group" aria-label="Time limit">
        <span>Within:</span>
        {LIMITS.map(([name], i) => <button key={name} type="button" className={styles.step} aria-pressed={i === pick} onClick={() => setPick(i)}>{name}</button>)}
      </div>
      <div className={styles.scroll}>
        <svg className={styles.svg} viewBox={`0 0 750 ${barY + 112}`} role="img" aria-label={`Each user's events in order. Depth reached: ${USERS.map((u) => `${u} ${chain(u, limit).length}`).join(', ')}. Users who reached each step: ${STEPS.map((s, i) => `${s} ${counts[i]}`).join(', ')}`}>
          <text x="8" y="20" fontSize="14" fill="currentColor" opacity=".75">user</text>
          <text x={left - 12} y="20" fontSize="14" fill="currentColor" opacity=".75">events in time order (not to scale)</text>
          <text x={depthX} y="20" fontSize="14" textAnchor="middle" fill="currentColor" opacity=".75">depth</text>
          {USERS.map((u, k) => {
            const mine = of(u), best = chain(u, limit), y = top + k * laneH + 20;
            const at = best.map((e) => mine.indexOf(e));
            return (
              <g key={u}>
                <text x="8" y={y + 5} fontSize="16" fontWeight="600" fill="currentColor">{u}</text>
                <line x1={left - 12} x2={x(3) + 70} y1={y} y2={y} stroke="currentColor" opacity=".2" />
                {at.slice(1).map((j, i) => <line key={j} x1={x(at[i])} x2={x(j)} y1={y} y2={y} stroke="currentColor" strokeWidth="5" />)}
                {mine.map((e, i) => {
                  const on = best.includes(e);
                  return (
                    <g key={e.at}>
                      {on ? <circle cx={x(i)} cy={y} r="12" fill={COLOUR[e.step]} /> : <circle cx={x(i)} cy={y} r="11" fill="var(--ifm-background-color, Canvas)" stroke={COLOUR[e.step]} strokeWidth="2.5" strokeDasharray="4 3" />}
                      {on && <text x={x(i)} y={y + 5} fontSize="14" fontWeight="700" textAnchor="middle" fill="#fff">{best.indexOf(e) + 1}</text>}
                      <text x={x(i)} y={y - 19} fontSize="14" fontWeight={on ? 600 : 400} textAnchor="middle" fill="currentColor">{e.step}</text>
                      <text x={x(i)} y={y + 31} fontSize="13" textAnchor="middle" fill="currentColor" opacity=".75">{day(e)} {clock(e)}</text>
                    </g>
                  );
                })}
                <text x={depthX} y={y + 7} fontSize="20" fontWeight="700" textAnchor="middle" fill="currentColor">{best.length || 'none'}</text>
              </g>
            );
          })}
          {STEPS.map((s, i) => (
            <g key={s}>
              <text x="8" y={barY + i * 34 + 20} fontSize="15" fontWeight="600" fill="currentColor">{s}</text>
              <rect x={left} y={barY + i * 34} width={(counts[i] / counts[0]) * full} height="26" rx="5" fill={COLOUR[s]} />
              <text x={left + (counts[i] / counts[0]) * full + 10} y={barY + i * 34 + 19} fontSize="15" fill="currentColor">{counts[i]} of {counts[0]}</text>
            </g>
          ))}
        </svg>
      </div>
      <p aria-live="polite">Reached: {STEPS.map((s, i) => `${s} ${counts[i]}`).join(', ')}. A numbered circle is a step that counts; a dashed one does not.</p>
    </div>
  );
}
