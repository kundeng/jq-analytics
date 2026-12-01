import { colourOf, groups, lowerMiddle, median, nameOf } from './data.js';
import styles from './chapter.module.css';

// Each group's hours on one line, with the two middles marked.
export default function TwoMedians() {
  const shown = groups().filter((g) => g.hours.length > 1);
  const left = 92, right = 620, top = 34, gap = 74, x = (h) => left + (h / 10) * (right - left);
  return (
    <div className={styles.card}>
      <svg className={styles.svg} viewBox={`0 0 660 ${top + shown.length * gap + 18}`} role="img" aria-label="The hours of each group on a line, with the halfway median and the lower middle value marked">
        {shown.map(({ group, hours }, i) => {
          const y = top + i * gap + 14, half = median(hours), real = lowerMiddle(hours);
          return (
            <g key={nameOf(group)}>
              <text x="4" y={y + 5} fontSize="15" fontWeight="600" fill="currentColor">{nameOf(group)}</text>
              <line x1={left} x2={right} y1={y} y2={y} stroke="currentColor" opacity=".25" />
              {hours.map((h) => <circle key={h} cx={x(h)} cy={y} r="9" fill={colourOf(group)} />)}
              {hours.map((h) => <text key={h} x={x(h)} y={y + 28} fontSize="13" textAnchor="middle" fill="currentColor" opacity=".75">{h} h</text>)}
              <circle cx={x(real)} cy={y} r="14" fill="none" stroke={colourOf(group)} strokeWidth="2.5" />
              <line x1={x(half)} x2={x(half)} y1={y - 17} y2={y + 17} stroke="currentColor" strokeWidth="2.5" />
              <text x={x(half)} y={y - 23} fontSize="13" textAnchor="middle" fill="currentColor">halfway {half}</text>
            </g>
          );
        })}
        <text x={left} y={top + shown.length * gap + 10} fontSize="13" fill="currentColor" opacity=".75">bar: halfway (median) · ring: a value that happened (quantile_disc)</text>
      </svg>
    </div>
  );
}
