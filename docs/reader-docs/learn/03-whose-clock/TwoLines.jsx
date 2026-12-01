import { useState } from 'react';
import { CHANGE, COLOUR, instants, siteOffset, wall } from './data.js';
import styles from './chapter.module.css';

// UTC above, the site's clock below, hour by hour across the change. Pick an instant to read it on both.
const FROM = CHANGE - 3 * 3600, HOURS = 6;
const label = (at) => `${wall(at, siteOffset(at)).text} ${siteOffset(at) === -4 ? 'summer' : 'winter'}`;

export default function TwoLines() {
  const [half, setHalf] = useState(5);
  const at = FROM + half * 1800;
  const left = 70, right = 630, x = (s) => left + ((s - FROM) / (HOURS * 3600)) * (right - left);
  const ticks = []; for (let i = 0; i <= HOURS; i += 1) ticks.push(FROM + i * 3600);
  const shown = instants().filter((r) => r.at >= FROM && r.at <= FROM + HOURS * 3600);
  const colour = (s) => (siteOffset(s) === -4 ? COLOUR.summer : COLOUR.winter);
  return (
    <div className={styles.card}>
      <div className={styles.bar}>
        <button type="button" className={styles.step} onClick={() => setHalf(Math.max(0, half - 1))}>◀ 30 min</button>
        <button type="button" className={styles.step} onClick={() => setHalf(Math.min(HOURS * 2, half + 1))}>30 min ▶</button>
        {shown.map((r) => <button key={r.id} type="button" className={styles.step} aria-pressed={r.at === at} onClick={() => setHalf((r.at - FROM) / 1800)}>{r.id}</button>)}
      </div>
      <p className={styles.tally} aria-live="polite"><b>{wall(at, 0).text} UTC</b> is <b>{wall(at, siteOffset(at)).text}</b> at the site, {-siteOffset(at)} hours behind ({siteOffset(at) === -4 ? 'summer' : 'winter'} time).</p>
      <svg className={styles.svg} viewBox="0 0 660 190" role="img" aria-label={`Sunday 1 November 2026. ${wall(at, 0).text} UTC is ${label(at)} time at the site.`}>
        <text x="4" y="55" fontSize="15" fontWeight="600" fill="currentColor">UTC</text>
        <text x="4" y="145" fontSize="15" fontWeight="600" fill="currentColor">site</text>
        <line x1={left} x2={right} y1="50" y2="50" stroke="currentColor" strokeWidth="2" opacity=".4" />
        <line x1={left} x2={x(CHANGE)} y1="140" y2="140" stroke={COLOUR.summer} strokeWidth="4" />
        <line x1={x(CHANGE)} x2={right} y1="140" y2="140" stroke={COLOUR.winter} strokeWidth="4" />
        {ticks.map((t) => (
          <g key={t}>
            <line x1={x(t)} x2={x(t)} y1="44" y2="56" stroke="currentColor" opacity=".6" />
            <text x={x(t)} y="34" fontSize="13" textAnchor="middle" fill="currentColor">{wall(t, 0).text}</text>
            <line x1={x(t)} x2={x(t)} y1="134" y2="146" stroke={colour(t)} strokeWidth="2" />
            <text x={x(t)} y="164" fontSize="13" textAnchor="middle" fill="currentColor" fontWeight={wall(t, siteOffset(t)).text === '01:00' ? 700 : 400}>{wall(t, siteOffset(t)).text}</text>
          </g>
        ))}
        <text x={x(CHANGE) - 8} y="184" fontSize="13" textAnchor="end" fill="currentColor" opacity=".8">summer time, 4 behind</text>
        <text x={x(CHANGE) + 8} y="184" fontSize="13" fill="currentColor" opacity=".8">winter time, 5 behind</text>
        <line x1={x(at)} x2={x(at)} y1="50" y2="140" stroke="currentColor" strokeWidth="2" />
        {shown.map((r) => (
          <g key={r.id}>
            <line x1={x(r.at)} x2={x(r.at)} y1="50" y2="140" stroke="currentColor" strokeDasharray="3 4" opacity=".5" />
            <circle cx={x(r.at)} cy="50" r="8" fill={colour(r.at)} /><circle cx={x(r.at)} cy="140" r="8" fill={colour(r.at)} />
            <text x={x(r.at) + 8} y="100" fontSize="14" fontWeight="600" fill="currentColor">{r.id}</text>
          </g>
        ))}
        <circle cx={x(at)} cy="50" r="5" fill="currentColor" /><circle cx={x(at)} cy="140" r="5" fill="currentColor" />
      </svg>
    </div>
  );
}
