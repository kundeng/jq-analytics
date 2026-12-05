// The chapter's org chart and service needs, and what its pictures compute from them. The numbers come from org.json and deps.json alone.
import org from './org.json';
import deps from './deps.json';

export { deps };
export const BLUE = '#2468b4', ORANGE = '#b04c14';

// The chart as rows, depth first, each with its parent, its depth and its children's ids.
export function nodes() {
  const out = [];
  const walk = (n, parent, depth) => {
    out.push({ id: n.id, role: n.role, people: n.people, parent, depth, children: n.reports.map((c) => c.id) });
    n.reports.forEach((c) => walk(c, n.id, depth + 1));
  };
  walk(org, null, 0);
  return out;
}
const find = (id) => nodes().find((n) => n.id === id);
export const DEEPEST = Math.max(...nodes().map((n) => n.depth));

// A node's own people plus everyone below it.
export const subtree = (id) => { const n = find(id); return (n.people ?? 0) + n.children.reduce((s, c) => s + subtree(c), 0); };

// x from 0 to 1: leaves side by side, a parent over the middle of its children.
export function placed() {
  const all = nodes(), leaves = all.filter((n) => n.children.length === 0);
  const at = (id) => { const n = find(id), i = leaves.findIndex((l) => l.id === id); return i >= 0 ? i / (leaves.length - 1) : n.children.reduce((s, c) => s + at(c), 0) / n.children.length; };
  return all.map((n) => ({ ...n, x: at(n.id) }));
}

export const SERVICES = deps.flatMap((d) => [d.needs, d.service]).filter((s, i, all) => all.indexOf(s) === i);
export const needsOf = (s) => deps.filter((d) => d.service === s).map((d) => d.needs);
export const levelOf = (s) => { const n = needsOf(s); return n.length === 0 ? 0 : 1 + Math.max(...n.map(levelOf)); };

// Distance from one service, edges followed from what is needed to what needs it; null when not reached.
export function hopsFrom(start) {
  const seen = [{ node: start, hops: 0 }];
  for (let i = 0; i < seen.length; i++) {
    deps.filter((d) => d.needs === seen[i].node).forEach((d) => { if (!seen.some((s) => s.node === d.service)) seen.push({ node: d.service, hops: seen[i].hops + 1 }); });
  }
  return seen;
}
