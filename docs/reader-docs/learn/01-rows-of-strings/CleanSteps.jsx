import { useState } from 'react';
import { COLOUR, hoursOf, isMarker, replaced, requests, short, toSeconds, whyNot } from './data.js';
import styles from './chapter.module.css';

const STEPS = [
  ['The text', 'Every cell is text. An empty cell is the text "", and N/A is text like any other.'],
  ['Check', 'A check names the cells that hold a marker for “missing”. It changes nothing.'],
  ['Replace', 'The program says what the marker means here: null, no value. Empty cells stay as they are.'],
  ['Cast', 'Each time becomes a number: seconds since 1970 in UTC. An empty cell becomes null. Anything else that is not a time would stop the program.'],
  ['Measure', 'Two numbers give a duration. A null on either side gives null: R5, R7 and R8 drop out, each for its own reason.'],
];

function Cell({ text, at }) {
  if (at >= 3) {
    const s = toSeconds(replaced(text));
    return s === null ? <em className={styles.empty}>null</em> : <span className={styles.figures}>{s}</span>;
  }
  if (at === 2 && isMarker(text)) return <em className={styles.empty}>null</em>;
  if (text === '') return <code>""</code>;
  const flagged = at === 1 && isMarker(text);
  return <code style={flagged ? { outline: `2px solid ${COLOUR.marker}`, outlineOffset: '2px' } : undefined}>{isMarker(text) ? text : short(text)}</code>;
}

export default function CleanSteps() {
  const [at, setAt] = useState(0);
  return (
    <div className={styles.card}>
      <div className={styles.bar} role="group" aria-label="Steps">
        {STEPS.map(([name], i) => <button key={name} type="button" className={styles.step} aria-pressed={i === at} onClick={() => setAt(i)}>{i + 1}. {name}</button>)}
      </div>
      <p className={styles.say} aria-live="polite">{STEPS[at][1]}</p>
      <div className={styles.wide}>
        <table className={styles.table}>
          <thead><tr><th>id</th><th>state</th><th>opened</th><th>resolved</th><th className={styles.num}>hours</th><th /></tr></thead>
          <tbody>
            {requests.map((r) => {
              const why = at === 4 ? whyNot(r) : null;
              return (
                <tr key={r.id} style={why ? { opacity: 0.85, boxShadow: `inset 5px 0 ${COLOUR[why[0]]}` } : undefined}>
                  <td><b>{r.id}</b></td><td>{r.state}</td>
                  <td><Cell text={r.opened} at={at} /></td><td><Cell text={r.resolved} at={at} /></td>
                  <td className={styles.num}>{at < 4 ? '' : hoursOf(r) ?? <em className={styles.empty}>null</em>}</td>
                  <td>{why ? why[1] : ''}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
