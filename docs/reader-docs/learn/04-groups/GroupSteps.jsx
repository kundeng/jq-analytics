import { useState } from 'react';
import { colourOf, groups, median, nameOf, requests } from './data.js';
import styles from './chapter.module.css';

const STEPS = [
  ['The table', 'Six rows, in the order they came in. The whole table is one value: an array.'],
  ['The key', 'The key runs on each row and gives it a group. R3 has none, and that is an answer too: null is a key like any other.'],
  ['The groups', 'Rows with the same key stand together. The groups come in the order their key first appeared, and rows keep their order inside.'],
  ['One row each', 'The aggregate runs once per group, on that group’s rows. R5 counts as a request; it adds nothing to the hours.'],
];

function Row({ r, keyed }) {
  return (
    <div className={styles.row} style={{ borderLeftColor: keyed ? colourOf(r.group) : 'transparent' }}>
      <b>{r.id}</b>
      <span>{keyed ? nameOf(r.group) : ''}</span>
      <span className={r.hours === null ? styles.empty : undefined}>{r.hours === null ? 'open' : `${r.hours} h`}</span>
    </div>
  );
}

export default function GroupSteps() {
  const [at, setAt] = useState(0);
  return (
    <div className={styles.card}>
      <div className={styles.bar} role="group" aria-label="Steps">
        {STEPS.map(([name], i) => <button key={name} type="button" className={styles.step} aria-pressed={i === at} onClick={() => setAt(i)}>{i + 1}. {name}</button>)}
      </div>
      <p className={styles.say} aria-live="polite">{STEPS[at][1]}</p>
      {at < 2 ? (
        <div className={styles.list}>{requests.map((r) => <Row key={r.id} r={r} keyed={at === 1} />)}</div>
      ) : (
        <div className={styles.lanes}>
          {groups().map(({ group, rows, hours }) => (
            <div key={nameOf(group)} className={styles.lane} style={{ borderColor: colourOf(group) }}>
              <h4>{nameOf(group)}</h4>
              {rows.map((r) => <Row key={r.id} r={r} keyed />)}
              {at === 3 && (
                <div className={styles.result}>
                  <span>requests</span><span>{rows.length}</span>
                  <span>measured</span><span>{hours.length}</span>
                  <span>typical</span><span>{median(hours)} h</span>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
