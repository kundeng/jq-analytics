import { useState } from 'react';
import { COLOUR, hoursOf, measured, requests } from './data.js';
import styles from './chapter.module.css';

// The mean moves as rows that have no time are counted as if they took none.
const CHOICES = [
  ['The five measured', []],
  ['and R5 as 0', ['R5']],
  ['and all three as 0', requests.filter((r) => hoursOf(r) === null).map((r) => r.id)],
];

export default function WhichMean() {
  const [at, setAt] = useState(0);
  const added = CHOICES[at][1];
  const real = measured();
  const mean = real.reduce((sum, r) => sum + r.hours, 0) / (real.length + added.length);
  const sorted = real.map((r) => r.hours).sort((a, b) => a - b);
  const middle = sorted[(sorted.length - 1) / 2];
  const x = (h) => 40 + (h / 10) * 580;
  return (
    <div className={styles.card}>
      <div className={styles.bar} role="group" aria-label="Which rows the mean counts">
        {CHOICES.map(([name], i) => <button key={name} type="button" className={styles.step} aria-pressed={i === at} onClick={() => setAt(i)}>{name}</button>)}
      </div>
      <svg className={styles.svg} viewBox="0 0 660 194" role="img" aria-label={`The hours on a line. Mean of ${real.length + added.length} rows: ${mean.toFixed(2)} hours. Median of the measured rows: ${middle} hours.`}>
        <line x1="40" x2="620" y1="110" y2="110" stroke="currentColor" opacity=".3" />
        {real.map((r) => (
          <g key={r.id}>
            <circle cx={x(r.hours)} cy="110" r="10" fill={COLOUR.measured} />
            <text x={x(r.hours)} y="142" fontSize="14" textAnchor="middle" fill="currentColor">{r.id}</text>
            <text x={x(r.hours)} y="159" fontSize="13" textAnchor="middle" fill="currentColor" opacity=".75">{r.hours} h</text>
          </g>
        ))}
        {added.map((id, i) => (
          <g key={id}>
            <circle cx={x(0)} cy={110 - i * 25} r="10" fill="none" stroke={COLOUR.marker} strokeWidth="2.5" />
            <text x={x(0) + 15} y={115 - i * 25} fontSize="13" fill="currentColor">{id}</text>
          </g>
        ))}
        <line x1={x(middle)} x2={x(middle)} y1="76" y2="126" stroke="currentColor" strokeWidth="2" strokeDasharray="4 3" />
        <text x={x(middle)} y="184" fontSize="14" textAnchor="middle" fill="currentColor" opacity=".8">median {middle}</text>
        <line x1={x(mean)} x2={x(mean)} y1="40" y2="126" stroke={COLOUR.marker} strokeWidth="3" />
        <text x={x(mean)} y="30" fontSize="15" fontWeight="600" textAnchor="middle" fill="currentColor">mean of {real.length + added.length}: {mean.toFixed(2)}</text>
      </svg>
    </div>
  );
}
