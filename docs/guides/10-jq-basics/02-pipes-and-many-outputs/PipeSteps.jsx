// The program [.[] | .hours] stepped through: one value in, six values out of .[], six numbers out of .hours, and one
// array again from [ ]. Every value drawn is worked out from requests.json.
import { useState } from 'react';
import requests from './requests.json';
import styles from './chapter.module.css';

const short = (v) => JSON.stringify(v);

const STEPS = [
  ['The input', 'One value goes in: the whole file, an array of six requests.', () => [[requests]]],
  ['.[]', '.[] takes that one array and gives back each item as a value of its own. One value in, six out.', () => [requests.map((r) => r)]],
  ['| .hours', 'Whatever follows | runs once for each value that arrives: six times, each time on one request.', () => [requests.map((r) => r.hours)]],
  ['[ … ]', 'Square brackets collect every value the inside gives into one array. Six values in, one out.', () => [[requests.map((r) => r.hours)]]],
];

export default function PipeSteps() {
  const [at, setAt] = useState(0);
  const [, say, values] = STEPS[at];
  const [shown] = values();
  return (
    <div className={styles.card}>
      <div className={styles.bar} role="group" aria-label="Steps of the program [.[] | .hours]">
        {STEPS.map(([name], i) => <button key={name} type="button" className={styles.step} aria-pressed={i === at} onClick={() => setAt(i)}>{i + 1}. <code>{name}</code></button>)}
      </div>
      <p className={styles.say} aria-live="polite">{say}</p>
      <p className={styles.say}>{shown.length === 1 ? <><b>One value</b> comes out of this step:</> : <><b>{shown.length} values</b> come out of this step:</>}</p>
      <div>
        {shown.map((v, i) => <div key={i} className={`${styles.value} ${shown.length === 1 ? styles.one : ''}`} title={short(v)}>{short(v)}</div>)}
      </div>
    </div>
  );
}
