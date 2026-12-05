// The project Board as a artbay page (spec-driven-dev, Project Board). Everything shown comes from data.json and parts/,
// written by seed_artbay.py; a card opens the repository's own file. Answers are saved in the page's records.
import { useEffect, useState } from 'react';
import './board.css';

const TABS = ['Overview', 'Needs you', 'Tasks', 'Specs', 'Decisions', 'Documents', 'Worknotes'];
const day = (s) => Date.parse(`${s}T00:00:00Z`) / 864e5;
const short = (s) => (s ? new Date(`${s}T00:00:00Z`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' }) : '');
const Part = ({ of, name }) => { const C = of[name]; return C ? <C /> : null; };
const Pill = ({ word }) => <span className={`bd-pill ${String(word).split(/[^a-z]/i)[0].toLowerCase()}`}>{word}</span>;

function Timeline({ specs, today }) {
  const rows = specs.filter((s) => s.since);
  if (!rows.length) return null;
  const names = 300, right = 1120, rowH = 30, top = 34;
  const from = Math.min(...rows.map((s) => day(s.since))), to = Math.max(day(today), ...rows.map((s) => day(s.end || s.since))) + 1;
  const x = (d) => names + ((d - from) / Math.max(1, to - from)) * (right - names - 70);
  const ticks = Array.from({ length: 6 }, (_, i) => Math.round(from + (i * (to - from)) / 5));
  const colour = (s) => (s.status === 'ACTIVE' ? '#1f5fd1' : s.status === 'CLOSED' ? '#2e8b57' : '#9aa5b1');
  return (
    <div className="bd-time">
      <svg viewBox={`0 0 ${right} ${top + rows.length * rowH + 12}`} role="img" aria-label="One bar per spec, from its start to its last log entry or today">
        {ticks.map((t) => (
          <g key={t}>
            <line x1={x(t)} x2={x(t)} y1={top - 8} y2={top + rows.length * rowH} stroke="#e6eaef" />
            <text x={x(t)} y={18} fontSize="12" fill="#5a6675" textAnchor="middle">{short(new Date(t * 864e5).toISOString().slice(0, 10))}</text>
          </g>
        ))}
        <line x1={x(day(today))} x2={x(day(today))} y1={top - 8} y2={top + rows.length * rowH} stroke="#1f5fd1" strokeDasharray="4 3" />
        {rows.map((s, i) => {
          const y = top + i * rowH, a = x(day(s.since)), b = Math.max(a + 8, x(day(s.end || s.since) + 1));
          const label = `${s.num}  ${s.title}`;
          return (
            <a key={s.id} href={s.href}>
              <title>{s.does || s.summary || s.title}</title>
              <text x="8" y={y + 17} fontSize="13" fill="#12161c">{label.length > 42 ? `${label.slice(0, 41)}…` : label}</text>
              {s.status === 'DRAFT'
                ? <rect x={x(day(today))} y={y + 5} width="46" height="16" rx="5" fill="none" stroke="#9aa5b1" strokeDasharray="4 3" />
                : <rect x={a} y={y + 5} width={b - a} height="16" rx="5" fill={colour(s)} opacity={s.status === 'CLOSED' ? 0.75 : 1} />}
              <text x={(s.status === 'DRAFT' ? x(day(today)) + 46 : b) + 8} y={y + 17} fontSize="12" fill="#5a6675">{s.status === 'DRAFT' ? 'draft' : s.total ? `${s.done}/${s.total}` : ''}</text>
            </a>
          );
        })}
      </svg>
    </div>
  );
}

const COLUMNS = ['Ready to do', 'Waiting on someone', 'Blocked'];

function Kanban({ cards }) {
  // one column per state; a card is one open task in its own words, with its spec and whom it waits on
  if (!cards.length) return <p className="bd-dim">No open tasks: every spec that is not closed has its tasks done.</p>;
  return (
    <div className="bd-kanban">
      {COLUMNS.map((col) => {
        const inCol = cards.filter((c) => c.column === col);
        return (
          <section key={col} className="bd-col">
            <h3>{col} <span className="bd-dim">{inCol.length}</span></h3>
            {inCol.length === 0 && <p className="bd-dim">Nothing here.</p>}
            {inCol.map((c, i) => (
              <div key={i} className="bd-card bd-task">
                <div>{c.text}{c.optional && <span className="bd-dim"> (optional)</span>}</div>
                {c.waits && <div className="bd-waits">Waits on: {c.waits}</div>}
                <div className="bd-dim"><a href={c.href}>{c.spec_title}</a>{c.task && <> · task {c.task}</>}</div>
              </div>
            ))}
          </section>
        );
      })}
    </div>
  );
}

function SpecCard({ s }) {
  return (
    <div className="bd-card">
      <h3><a href={s.href}>{s.num} {s.title}</a></h3>
      <Pill word={s.word} /> {s.since && <span className="bd-dim">since {short(s.since)}</span>}
      {s.total > 0 && <><div className="bd-bar"><i style={{ width: `${(100 * s.done) / s.total}%` }} /></div><div className="bd-dim">{s.done} of {s.total} tasks</div></>}
      {(s.does || s.summary) && <p>{s.does || s.summary}</p>}
      {s.next && <p className="bd-dim"><b>Next:</b> {s.next}</p>}
    </div>
  );
}

function Question({ q, parts, db, answer }) {
  const [choice, setChoice] = useState(''), [note, setNote] = useState(''), [say, setSay] = useState(''), [busy, setBusy] = useState(false);
  useEffect(() => { if (answer) { setChoice(answer.choice || ''); setNote(answer.note || ''); } }, [answer?.at]);
  async function save() {
    setBusy(true); setSay('');
    try {
      const user = await window.claude.use('user'), me = user ? await user.me() : null;
      await db.doc(`answers/${q.id}`).set({ choice, note, question: `${q.title}: ${q.head}`, file: q.file, at: new Date().toISOString(), by: me?.name || me?.displayName || 'reader' });
      setSay('Saved. An agent copies it into the decision file.');
    } catch (e) { setSay(`Not saved: ${e.message || e}`); }
    setBusy(false);
  }
  return (
    <div className={`bd-card bd-q${answer ? ' done' : ''}`}>
      <h3><a href={q.href}>{q.title}</a></h3>
      <div className="bd-dim">{q.head} · opened {short(q.date)}{answer && <> · <b>answered {short(answer.at.slice(0, 10))}, waiting for an agent to copy it</b></>}</div>
      <details open={!answer}><summary>The question in full</summary><Part of={parts} name={q.part} /></details>
      {db ? (
        <>
          <div className="bd-opts">{q.options.map((o) => <button key={o.key} type="button" aria-pressed={choice === o.label} onClick={() => setChoice(o.label)}>{o.label}{o.recommended && <span className="bd-dim"> (recommended)</span>}</button>)}</div>
          <textarea value={note} onChange={(e) => setNote(e.target.value)} placeholder="Your answer or a note" aria-label="Your answer or a note" />
          <p><button type="button" className="bd-save" disabled={busy || !(choice || note.trim())} onClick={save}>Save answer</button> <span className="bd-dim">{say}</span></p>
        </>
      ) : <p className="bd-dim">Answers cannot be saved here; comment on <a href={q.href}>the decision file</a>.</p>}
    </div>
  );
}

function Needs({ data, parts, db, answers }) {
  if (!data.questions.length) return <p>Nothing waits on you.</p>;
  return <div style={{ display: 'grid', gap: 14, gridTemplateColumns: 'minmax(0, 1fr)' }}>{data.questions.map((q) => <Question key={q.id} q={q} parts={parts} db={db} answer={answers[q.id]} />)}</div>;
}

function Listing({ rows, columns }) {
  const [find, setFind] = useState('');
  const shown = rows.filter((r) => !find || JSON.stringify(r).toLowerCase().includes(find.toLowerCase()));
  return (
    <>
      <input className="bd-find" value={find} onChange={(e) => setFind(e.target.value)} placeholder="Find" aria-label="Find" />
      <table><thead><tr>{columns.map((c) => <th key={c[0]}>{c[0]}</th>)}</tr></thead>
        <tbody>{shown.map((r, i) => <tr key={i}>{columns.map((c) => <td key={c[0]}>{c[1](r)}</td>)}</tr>)}</tbody></table>
    </>
  );
}

const Notes = ({ rows }) => <ul className="bd-notes">{rows.map((n, i) => <li key={i}><span className="bd-dim">{n.date}</span><span className="bd-dim">{n.spec}</span><span>{n.text}</span></li>)}</ul>;

export default function Board({ data, parts }) {
  const [tab, setTab] = useState('Overview'), [db, setDb] = useState(null), [answers, setAnswers] = useState({});
  useEffect(() => {
    let stop = () => {};
    (async () => {
      const store = window.claude ? await window.claude.use('db') : null;
      if (!store) return;
      setDb(store);
      stop = store.collection('answers').onSnapshot((snap) => setAnswers(Object.fromEntries(snap.docs.map((d) => [d.id, d.data()]))), () => {});
    })();
    return () => stop();
  }, []);
  const active = data.specs.filter((s) => s.status === 'ACTIVE'), waiting = data.questions.filter((q) => !answers[q.id]).length;
  const counts = { 'Needs you': waiting, Tasks: (data.tasks || []).length, Specs: data.specs.length, Decisions: data.decisions.length, Documents: data.docs.length };
  return (
    <div className="bd">
      <div className="bd-lede"><Part of={parts} name="lede" /></div>
      <div className="bd-nav" role="tablist">
        {TABS.map((t) => <button key={t} type="button" role="tab" aria-selected={t === tab} onClick={() => setTab(t)}>{t}{counts[t] > 0 && <span className={`n${t === 'Needs you' ? ' hot' : ''}`}>{counts[t]}</span>}</button>)}
      </div>
      {tab === 'Overview' && (
        <>
          <Part of={parts} name="intro" />
          <h2>Where we are</h2><Part of={parts} name="here" /><Part of={parts} name="goals" />
          {waiting > 0 && <p><button type="button" className="bd-save" onClick={() => setTab('Needs you')}>{waiting} question{waiting === 1 ? '' : 's'} for you</button></p>}
          <h2>Timeline</h2><Timeline specs={data.specs} today={data.today} />
          {active.length > 0 && <><h2>Being worked on</h2><div className="bd-grid">{active.map((s) => <SpecCard key={s.id} s={s} />)}</div></>}
          {parts.roadmap && <><h2>Roadmap</h2><Part of={parts} name="roadmap" /></>}
          {parts.next && <><h2>Next</h2><Part of={parts} name="next" /></>}
          {parts.why && <><h2>Why</h2><Part of={parts} name="why" /></>}
          <h2>Since you last looked</h2><Notes rows={data.notes.slice(0, 6)} />
        </>
      )}
      {tab === 'Needs you' && <Needs data={data} parts={parts} db={db} answers={answers} />}
      {tab === 'Tasks' && <Kanban cards={data.tasks || []} />}
      {tab === 'Specs' && <div className="bd-grid">{data.specs.map((s) => <SpecCard key={s.id} s={s} />)}</div>}
      {tab === 'Decisions' && <Listing rows={data.decisions} columns={[['Date', (d) => <span style={{ whiteSpace: 'nowrap' }}>{d.date}</span>], ['Decision', (d) => <><a href={d.href}>{d.title}</a><div className="bd-dim">{d.summary}</div></>], ['Status', (d) => <Pill word={d.status.split(/[;,(]/)[0].slice(0, 24)} />]]} />}
      {tab === 'Documents' && <Listing rows={data.docs} columns={[['Kind', (d) => d.group], ['Document', (d) => <><a href={d.href}>{d.title}</a><div className="bd-dim">{d.summary}</div></>], ['Date', (d) => d.date]]} />}
      {tab === 'Worknotes' && <Notes rows={data.notes} />}
      <p className="bd-dim" style={{ marginTop: 28 }}>Made {data.today} from the repository’s files; a card opens the file itself. Refresh with <code>{data.reseed}</code>.</p>
    </div>
  );
}
