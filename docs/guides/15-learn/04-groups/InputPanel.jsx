// The chapter's input, kept at hand while the reader goes down the page: three views of the same rows, Table, Schema
// and JSON, as n8n shows a node's input. On a page that scrolls itself (the site) it floats at the bottom right and opens
// on a click; inside a viewer's frame that grows to fit the page (artbay), nothing can float, so it sits where it is placed.
// A trial in chapter 4; if it is kept, one copy moves to the site's shared components.
import { useEffect, useState } from 'react';
import styles from './InputPanel.module.css';

const VIEWS = [['table', 'Table'], ['schema', 'Schema'], ['json', 'JSON']];

// The type of each value as jq names it, and how many rows have none.
function fields(rows) {
  const names = [];
  for (const r of rows) for (const k of Object.keys(r)) if (!names.includes(k)) names.push(k);
  return names.map((name) => {
    const types = [];
    for (const r of rows) {
      const v = r[name];
      const t = v === null || v === undefined ? 'null' : Array.isArray(v) ? 'array' : typeof v === 'object' ? 'object' : typeof v;
      if (!types.includes(t)) types.push(t);
    }
    return { name, types: types.sort(), missing: rows.filter((r) => r[name] === null || r[name] === undefined).length };
  });
}

const cell = (v) => (v === null || v === undefined ? <em className={styles.empty}>null</em> : typeof v === 'object' ? JSON.stringify(v) : String(v));

// mode: 'auto' floats where the page scrolls itself and sits inline in a frame; 'inline' and 'float' force one.
export default function InputPanel({ rows, title = 'Input', outline = null, highlight = [], view: first = 'table', mode = 'auto' }) {
  const [view, setView] = useState(first);
  // Inline until the page is known to scroll itself; a frame that grows to fit cannot hold a floating panel.
  const [floating, setFloating] = useState(false);
  const [open, setOpen] = useState(true);
  useEffect(() => {
    const float = mode === 'float' || (mode === 'auto' && window.self === window.top);
    setFloating(float);
    setOpen(!float);
  }, []);
  useEffect(() => {
    if (!floating || !open) return undefined;
    const close = (e) => { if (e.key === 'Escape') setOpen(false); };
    window.addEventListener('keydown', close);
    return () => window.removeEventListener('keydown', close);
  }, [floating, open]);

  const cols = fields(rows);
  const summary = `${title} · ${rows.length} rows, ${cols.length} fields`;

  if (floating && !open) {
    return (
      <button type="button" className={`${styles.pill} ${styles.float}`} aria-expanded="false" onClick={() => setOpen(true)}>
        <span aria-hidden="true">▤</span> {summary}
      </button>
    );
  }

  return (
    <section className={`${styles.panel} ${floating ? styles.float : styles.inline}`} aria-label={summary}>
      <header className={styles.head}>
        <strong className={styles.title}>{title}</strong>
        <span className={styles.count}>{rows.length} rows, {cols.length} fields</span>
        <div className={styles.views} role="tablist" aria-label="How to show the input">
          {VIEWS.map(([key, label]) => (
            <button key={key} type="button" role="tab" aria-selected={view === key} className={styles.view} onClick={() => setView(key)}>{label}</button>
          ))}
        </div>
        <button type="button" className={styles.toggle} aria-expanded={open} aria-label={open ? 'Hide the input' : 'Show the input'} onClick={() => setOpen(!open)}>
          {open ? '▾' : '▸'}
        </button>
      </header>
      {open && (
        <div className={styles.body} role="tabpanel">
          {view === 'table' && (
            <table className={styles.table}>
              <thead><tr>{cols.map((c) => <th key={c.name} className={c.types.includes('number') ? styles.num : undefined}>{c.name}</th>)}</tr></thead>
              <tbody>
                {rows.map((r, i) => (
                  <tr key={i} className={highlight.includes(r.id) ? styles.mark : undefined}>
                    {cols.map((c) => <td key={c.name} className={c.types.includes('number') ? styles.num : undefined}>{cell(r[c.name])}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {view === 'schema' && (
            <>
              <table className={styles.table}>
                <thead><tr><th>field</th><th>type</th><th className={styles.num}>rows with null</th></tr></thead>
                <tbody>
                  {cols.map((c) => (
                    <tr key={c.name}><td><code>{c.name}</code></td><td><code>{c.types.join(' | ')}</code></td><td className={styles.num}>{c.missing}</td></tr>
                  ))}
                </tbody>
              </table>
              {outline && (
                <p className={styles.note}>
                  The library says the same with <code>type_outline</code>: <code>{JSON.stringify(outline)}</code>
                </p>
              )}
            </>
          )}
          {view === 'json' && (
            <pre className={styles.json}><code>{'[\n' + rows.map((r) => '  ' + JSON.stringify(r)).join(',\n') + '\n]'}</code></pre>
          )}
        </div>
      )}
    </section>
  );
}
