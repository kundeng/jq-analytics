// One request drawn as the JSON it is, and a row of filters: pick one and the part it reaches is marked, with what
// jq prints for it. The results are worked out here from request.json, the same way jq reads a path.
import { useState } from 'react';
import request from './request.json';
import styles from './chapter.module.css';

// Each filter as the path it follows; a number is a position in an array, negative from the end.
const FILTERS = [
  ['.', []],
  ['.id', ['id']],
  ['.requester', ['requester']],
  ['.requester.site', ['requester', 'site']],
  ['.tags', ['tags']],
  ['.tags[0]', ['tags', 0]],
  ['.tags[-1]', ['tags', -1]],
  ['.owner', ['owner']],
];

// Where a path lands, as jq reads it: a missing field or position gives null.
function follow(value, path) {
  let v = value;
  const real = [];
  for (const step of path) {
    if (v === null || v === undefined) return { value: null, real: null };
    if (typeof step === 'number') {
      const i = step < 0 ? v.length + step : step;
      v = v[i];
      real.push(i);
    } else {
      v = v[step];
      real.push(step);
    }
  }
  return { value: v === undefined ? null : v, real: v === undefined ? null : real };
}

const same = (a, b) => a && b && a.length === b.length && a.every((x, i) => x === b[i]);

// The JSON written out by hand, so each part can carry its own mark.
function Json({ value, path, mark, indent = 0 }) {
  const on = same(path, mark);
  const pad = '  '.repeat(indent);
  let body;
  if (Array.isArray(value)) {
    body = <>[{value.map((v, i) => <span key={i}>{i ? ', ' : ''}<Json value={v} path={[...path, i]} mark={mark} indent={indent} /></span>)}]</>;
  } else if (value !== null && typeof value === 'object') {
    const keys = Object.keys(value);
    body = (
      <>
        {'{'}
        {keys.map((k, i) => (
          <span key={k}>
            {'\n' + pad + '  '}
            <span className={styles.key}>"{k}"</span>: <Json value={value[k]} path={[...path, k]} mark={mark} indent={indent + 1} />
            {i < keys.length - 1 ? ',' : ''}
          </span>
        ))}
        {'\n' + pad + '}'}
      </>
    );
  } else {
    body = JSON.stringify(value);
  }
  return <span className={on ? styles.hit : undefined}>{body}</span>;
}

export default function ValueTree() {
  const [at, setAt] = useState(3);
  const [name, path] = FILTERS[at];
  const { value, real } = follow(request, path);
  return (
    <div className={styles.card}>
      <div className={styles.bar} role="group" aria-label="Filters">
        {FILTERS.map(([f], i) => <button key={f} type="button" className={styles.step} aria-pressed={i === at} onClick={() => setAt(i)}><code>{f}</code></button>)}
      </div>
      <pre className={styles.doc} aria-label="request.json, with the part the filter reaches marked"><code><Json value={request} path={[]} mark={real} /></code></pre>
      <p className={styles.say} aria-live="polite">
        <code>{name}</code> prints <code>{JSON.stringify(value)}</code>
        {real === null ? ': the request has no such field, and jq gives null rather than an error.' : '.'}
      </p>
    </div>
  );
}
