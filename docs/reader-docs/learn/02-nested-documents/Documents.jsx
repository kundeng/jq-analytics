import { COLOUR, requests } from './data.js';
import styles from './chapter.module.css';

export default function Documents({ highlight = [] }) {
  return (
    <div className={styles.card}>
      <div className={styles.docs}>
        {requests.map((r) => (
          <div key={r.id} className={`${styles.lane} ${highlight.includes(r.id) ? styles.lit : ''}`} style={{ borderColor: COLOUR[r.id] }}>
            <h4>id: {r.id}</h4>
            <div className={styles.box}><b>group</b><span>name: {r.group.name}</span><span>site: {r.group.site}</span></div>
            <div className={styles.box}><b>times</b><span>opened: {r.times.opened}</span><span>resolved: {r.times.resolved === '' ? <em className={styles.empty}>"" (empty)</em> : r.times.resolved}</span></div>
            <div className={styles.box}><b>comments</b>
              {r.comments.length === 0 ? <em className={styles.empty}>[ ] (empty list)</em> : r.comments.map((c) => <span key={c.text}>{c.by}: {c.text}</span>)}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
