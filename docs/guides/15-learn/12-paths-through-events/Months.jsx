import { NAMES, PERIODS, USERS, cohort, seen } from './data.js';
import styles from './chapter.module.css';

// One line per user, one column per month: seen or not, and the month first seen.
export default function Months() {
  const left = 230, gap = 130, top = 46, h = 40;
  return (
    <div className={styles.card}>
      <svg className={styles.svg} viewBox={`0 0 ${left + PERIODS.length * gap} ${top + USERS.length * h + 34}`} role="img" aria-label={USERS.map((u) => `${u}: first seen ${NAMES[cohort(u)]}, seen in ${PERIODS.filter((p) => seen(u, p)).map((p) => NAMES[p]).join(' and ')}`).join('; ')}>
        {PERIODS.map((p, j) => <text key={p} x={left + j * gap + gap / 2} y="24" fontSize="15" fontWeight="600" textAnchor="middle" fill="currentColor">{NAMES[p]}</text>)}
        {USERS.map((u, i) => {
          const y = top + i * h;
          return (
            <g key={u}>
              <text x="8" y={y + 18} fontSize="15" fontWeight="600" fill="currentColor">{u}</text>
              <text x="60" y={y + 18} fontSize="14" fill="currentColor" opacity=".8">{NAMES[cohort(u)]} cohort</text>
              {PERIODS.map((p, j) => {
                const first = p === cohort(u), on = seen(u, p), past = PERIODS.indexOf(p) < PERIODS.indexOf(cohort(u));
                if (past) return null;
                return <rect key={p} x={left + j * gap + 14} y={y} width={gap - 28} height="26" rx="6" fill={first ? '#2f7dd1' : on ? '#2c8a5b' : 'none'} stroke={on ? 'none' : 'currentColor'} strokeDasharray="4 4" opacity={on ? 1 : 0.4} />;
              })}
            </g>
          );
        })}
        <text x="8" y={top + USERS.length * h + 22} fontSize="13" fill="currentColor" opacity=".8">blue: first seen · green: came back · dashed: not seen</text>
      </svg>
    </div>
  );
}
