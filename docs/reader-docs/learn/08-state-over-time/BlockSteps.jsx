import { useState } from 'react';
import { COLOUR, IDS, blocks, inOrder, reopened, startsBlock } from './data.js';
import styles from './chapter.module.css';

const STEPS = [
  ['Each request in time order', 'Every request gets its own line, and its events are put in order of time. The row of R22 that was written down late takes its place at hour 4.'],
  ['Where the status differs', 'An event starts a block when its status differs from the one before it. Filled dots start a block. The hollow one, R23 at hour 7, says Open again: it starts nothing.'],
  ['Blocks', 'A block runs from its first event to the start of the next block. The last block of each request has no next one, so it has no end (dashed) and no hours.'],
  ['Up to an hour you choose', 'To count the last block, choose an hour to count up to. Move the slider: only the last block of each request changes.'],
];
const MAX = 20;

export default function BlockSteps() {
  const [at, setAt] = useState(0);
  const [now, setNow] = useState(16);
  const left = 48, right = 648, top = 34, gap = 84, x = (h) => left + (h / MAX) * (right - left);
  const bottom = top + IDS.length * gap;
  return (
    <div className={styles.card}>
      <div className={styles.bar} role="group" aria-label="Steps">
        {STEPS.map(([name], i) => <button key={name} type="button" className={styles.step} aria-pressed={i === at} onClick={() => setAt(i)}>{i + 1}. {name}</button>)}
      </div>
      <p className={styles.say} aria-live="polite">{STEPS[at][1]}</p>
      <svg className={styles.svg} viewBox={`0 0 660 ${bottom + 24}`} role="img" aria-label={`The status changes of three requests on a line of hours. Step ${at + 1}: ${STEPS[at][0]}`}>
        {[0, 2, 4, 6, 8, 10, 12, 14, 16, 18, 20].map((h) => (
          <g key={h}>
            <line x1={x(h)} x2={x(h)} y1={top - 14} y2={bottom} stroke="currentColor" opacity=".12" />
            <text x={x(h)} y={bottom + 18} fontSize="13" textAnchor="middle" fill="currentColor" opacity=".75">{h}</text>
          </g>
        ))}
        {IDS.map((id, k) => {
          const y = top + k * gap + 24, rows = inOrder(id);
          return (
            <g key={id}>
              <text x="2" y={y + 5} fontSize="15" fontWeight="600" fill="currentColor">{id}</text>
              <line x1={left} x2={right} y1={y} y2={y} stroke="currentColor" opacity=".25" />
              {at >= 2 && blocks(id).map((b) => {
                const open = b.end === null, end = open ? (at === 3 ? now : MAX) : b.end, hours = end - b.start;
                return (
                  <g key={b.start}>
                    <rect x={x(b.start) + 1} width={x(end) - x(b.start) - 2} y={y - 15} height="30" rx="5" fill={COLOUR[b.state]} fillOpacity={open ? 0.18 : 1} stroke={COLOUR[b.state]} strokeWidth="2" strokeDasharray={open ? '5 4' : undefined} />
                    <text x={(x(b.start) + x(end)) / 2} y={y + 5} fontSize="13" fontWeight="600" textAnchor="middle" fill={open ? 'currentColor' : '#fff'}>{b.state}{open && at === 2 ? ', no end' : ` ${hours}`}</text>
                  </g>
                );
              })}
              {at < 2 && rows.map((e, i) => {
                const starts = startsBlock(rows, i);
                return (
                  <g key={e.at}>
                    <circle cx={x(e.at)} cy={y} r="9" fill={at === 1 && !starts ? 'none' : COLOUR[e.status]} stroke={COLOUR[e.status]} strokeWidth="2.5" />
                    <text x={x(e.at)} y={i % 2 ? y + 29 : y - 18} fontSize="13" textAnchor="middle" fill="currentColor">{e.status}</text>
                  </g>
                );
              })}
            </g>
          );
        })}
        {at === 3 && <line x1={x(now)} x2={x(now)} y1={top - 14} y2={bottom} stroke="currentColor" strokeWidth="2" />}
      </svg>
      {at === 3 && (
        <label className={styles.slide}>Count up to hour <b>{now}</b>
          <input type="range" min="14" max={MAX} value={now} onChange={(e) => setNow(Number(e.target.value))} />
        </label>
      )}
      {at >= 2 && <p className={styles.after}>Reopened (a block after Closed): {IDS.map((id) => `${id} ${reopened(id)}`).join(', ')}.</p>}
    </div>
  );
}
