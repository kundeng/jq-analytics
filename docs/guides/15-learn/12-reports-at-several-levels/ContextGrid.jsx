import { useState } from 'react';
import { CALENDAR, CHANGES, COLOUR, NAMES, SITES, covers, describe, requests, rowsAt } from './data.js';
import styles from './chapter.module.css';

const same = (a, b) => a.site === b.site && a.month === b.month;

export default function ContextGrid() {
  const [at, setAt] = useState({ site: 'North', month: '2026-04' });
  const [k, setK] = useState(0);
  const own = rowsAt(at), changed = CHANGES[k][1](at), rows = changed === null ? [] : rowsAt(changed);
  const hit = (r) => changed !== null && rows.some((x) => x.id === r.id);
  const cell = (site, month) => {   // a function, not a component: a component made in here would be new at each click and lose the focus
    const key = month ?? 'all';
    const here = { ...(site ? { site } : {}), ...(month ? { month } : {}) }, mine = rowsAt(here);
    const row = mine.length > 0 && (site || !month);   // rollup(["site", "month"]) has no row for a month over both sites
    const inside = changed !== null && site && month && covers(changed, site, month);
    const cls = [styles.cell, inside ? styles.inside : '', row ? '' : styles.off].join(' ');
    const what = site && month ? mine.map((r) => <span key={r.id} className={`${styles.id} ${hit(r) ? styles.hit : ''}`}>{r.id}</span>) : row ? <b>{mine.length}</b> : null;
    if (!row) return <td key={key}><div className={cls}>{site && month ? <em className={styles.empty}>no row</em> : ''}</div></td>;
    const label = `${site ?? 'both sites'}, ${month ? NAMES[month] : 'all months'}`;
    return <td key={key}><button type="button" className={cls} aria-label={label} aria-pressed={same(here, at)} onClick={() => setAt(here)}>{what}</button></td>;
  };
  const void_ = changed === null, list = rows.map((r) => r.id).join(', ');
  return (
    <div className={styles.card}>
      <p>Pick a cell of the report:</p>
      <div className={styles.scroll}>
        <table className={styles.grid}>
          <thead><tr><th scope="col" />{CALENDAR.map((m) => <th key={m} scope="col">{NAMES[m]}</th>)}<th scope="col">all months</th></tr></thead>
          <tbody>
            {SITES.map((s) => <tr key={s}><th scope="row" style={{ color: COLOUR[s] }}>{s}</th>{CALENDAR.map((m) => cell(s, m))}{cell(s)}</tr>)}
            <tr><th scope="row">both sites</th>{CALENDAR.map((m) => cell(undefined, m))}{cell()}</tr>
          </tbody>
        </table>
      </div>
      <p>Then change its filters:</p>
      <div className={styles.bar} role="group" aria-label="Change of the context">
        {CHANGES.map(([name], i) => <button key={name} type="button" className={styles.step} aria-pressed={i === k} onClick={() => setK(i)}>{name}</button>)}
      </div>
      <div className={styles.result} aria-live="polite">
        <span>filters of the cell</span><span>{describe(at)}</span>
        <span>filters after the change</span><span>{void_ ? 'there is no such month' : describe(changed)}</span>
        <span>rows</span><span>{void_ ? 'none asked for' : list || 'an empty list'}</span>
        <span>requests (the measure)</span><span>{void_ ? 'null' : rows.length}</span>
        <span>the cell’s {own.length} as a share of that</span><span>{void_ || rows.length === 0 ? 'null' : `${own.length} / ${rows.length} = ${Math.round((own.length / rows.length) * 100) / 100}`}</span>
      </div>
    </div>
  );
}
