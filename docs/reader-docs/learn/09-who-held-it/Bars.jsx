import { ADDRS, COLOUR, MAX, intervals, leases } from './data.js';
import styles from './chapter.module.css';

export const LEFT = 36, RIGHT = 648;
export const x = (m) => LEFT + (m / MAX) * (RIGHT - LEFT);
export const laneY = (addr) => 52 + ADDRS.indexOf(addr) * 96;
const HEIGHT = 238;

// an event within 15 minutes of the one before it on its address has its word one line lower
const close = (k) => leases.slice(0, k).some((e) => e.addr === leases[k].addr && leases[k].at - e.at <= 15);

// The intervals the first `count` events make, as bars; the events themselves as ticks under them. Children are drawn on top.
export default function Bars({ count = leases.length, label, children }) {
  return (
    <svg className={styles.svg} viewBox={`0 0 660 ${HEIGHT}`} role="img" aria-label={label}>
      {[0, 40, 80, 120, 160, 200, 240].map((m) => (
        <g key={m}>
          <line x1={x(m)} x2={x(m)} y1="22" y2={HEIGHT - 26} stroke="currentColor" opacity=".12" />
          <text x={x(m)} y={HEIGHT - 8} fontSize="13" textAnchor="middle" fill="currentColor" opacity=".75">{m}</text>
        </g>
      ))}
      {ADDRS.map((a) => (
        <g key={a}>
          <text x="2" y={laneY(a) + 5} fontSize="15" fontWeight="600" fill="currentColor">{a}</text>
          <line x1={LEFT} x2={RIGHT} y1={laneY(a)} y2={laneY(a)} stroke="currentColor" opacity=".25" />
        </g>
      ))}
      {intervals(count).map((i) => {
        const open = i.ended_by === 'open', y = laneY(i.resource), w = x(i.end) - x(i.start);
        return (
          <g key={i.resource + i.start}>
            <rect x={x(i.start)} y={y - 15} width={w} height="30" rx="4" fill={COLOUR[i.holder]} fillOpacity={open ? 0.2 : 1} stroke={COLOUR[i.holder]} strokeWidth="2" strokeDasharray={open ? '5 4' : undefined} />
            <text x={x(i.start) + (w < 60 ? 0 : 8)} y={w < 60 ? y - 22 : y + 5} fontSize="13" fontWeight="600" fill={open || w < 60 ? 'currentColor' : '#fff'}>{i.holder}</text>
          </g>
        );
      })}
      {leases.slice(0, count).map((e, k) => (
        <g key={k}>
          <line x1={x(e.at)} x2={x(e.at)} y1={laneY(e.addr) + 16} y2={laneY(e.addr) + 26} stroke={COLOUR[e.device]} strokeWidth="3" />
          <text x={x(e.at)} y={laneY(e.addr) + (close(k) ? 56 : 40)} fontSize="13" textAnchor="middle" fill="currentColor" fontWeight={k === count - 1 && count < leases.length ? 700 : 400}>{e.kind}</text>
        </g>
      ))}
      {children}
    </svg>
  );
}
