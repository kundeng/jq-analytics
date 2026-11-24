"""check_primer: run the jq blocks of a Markdown page on each engine named and compare each output with the
json block the page shows for it; with --write, write the outputs into the page instead.

Usage (from the repository root):
    python tools/check_primer.py [--library] [--write] <page.md> <jq binary> [<jq binary> ...]

A jq block is run when a json block follows it (a blank line between), or when its name is used elsewhere on
the page. Each program runs as `<binary> -c -n '<program>'`; with --library, as
`<binary> -c -n -L src/jq_analytics 'include "analytics"; <program>'`, for a page whose examples call the library.
Blocks marked ```text or ```bash are not run.

A block may open with directive lines, which are jq comments and stay in the program:
    # input: <file>    the program reads this file (a path from the repository root) instead of running with -n
    # name: <name>     other blocks and output slots refer to the block by this name
    # after: <name>    the program is the named block's program, a pipe, then this block; it reads that block's input
A line `<!-- output: <name> -->` followed by a json block is an output slot: it shows the named block's output
at another place on the page (the answer, before the program that gives it).
A page listed in docs/reader-docs/teaching/cases/cases.json is checked against that list as well: the library
functions its jq blocks call are the functions listed for it, its block named `whole` is the program of
the test case named there, and each of its relative links names a file and a heading that exist.

Output is compared as JSON with the keys sorted (gojq sorts them; the other engines keep the written order) and
whole numbers alike (jaq prints 5.0). --write stops, writing nothing, unless every engine prints the same.
Prints "<n> blocks, <m> differences"; exits 1 on any difference.
"""
import json
import re
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
LIB = ROOT / "src" / "jq_analytics"
CASES = ROOT / "docs" / "reader-docs" / "teaching" / "cases" / "cases.json"
DIRECTIVE = re.compile(r"^# (input|name|after): (\S+)$")
SLOT = re.compile(r"^<!-- output: (\S+) -->$")
WIDTH = 240   # a value longer than this as one line of JSON is written over several lines
WORD = re.compile(r"(?<![A-Za-z0-9_.$@])([a-z_][a-z0-9_]*)(?![A-Za-z0-9_]|\s*:)")


def plain(value: object) -> object:
    """A parsed value with whole-number floats as integers: jaq prints 5.0 where jq prints 5."""
    if isinstance(value, float) and value.is_integer():
        return int(value)
    if isinstance(value, list):
        return [plain(v) for v in value]
    if isinstance(value, dict):
        return {k: plain(v) for k, v in value.items()}
    return value


def values(text: str) -> list[object]:
    """Every JSON value of a text that holds one after another, whatever the line breaks between them."""
    decoder, out, at = json.JSONDecoder(), [], 0
    text = text.strip()
    while at < len(text):
        value, at = decoder.raw_decode(text, at)
        out.append(plain(value))
        while at < len(text) and text[at].isspace():
            at += 1
    return out


def compact(text: str) -> list[str]:
    return [json.dumps(v, separators=(",", ":"), sort_keys=True) for v in values(text)]


def layout(value: object, indent: str = "", top: bool = True) -> str:
    """A value as JSON for a page: on one line when it fits in WIDTH, else one item or field per line. A table
    (an array of objects or arrays) at the top, or as a field of an object at the top that does not fit on a
    line, is always one row per line."""
    one = json.dumps(value, ensure_ascii=False)
    table = top and isinstance(value, list) and value and all(isinstance(v, (dict, list)) for v in value)
    if not isinstance(value, (dict, list)) or not value or (len(indent) + len(one) <= WIDTH and not table):
        return one
    inner = indent + "  "
    if isinstance(value, list):
        return "[\n" + ",\n".join(inner + layout(v, inner, False) for v in value) + "\n" + indent + "]"
    return "{\n" + ",\n".join(f"{inner}{json.dumps(k)}: {layout(v, inner, top)}" for k, v in value.items()) + "\n" + indent + "}"


def parse(lines: list[str]) -> tuple[list[dict], list[dict]]:
    """The page's jq blocks {program, input, name, after, slot} and its output slots {name, slot}; a slot is the
    (first, last) line range of a json block's body."""
    blocks: list[dict] = []
    slots: list[dict] = []

    def fence(i: int) -> int:
        """The line of the closing fence of the block that opens on line i."""
        j = i + 1
        while lines[j] != "```":
            j += 1
        return j

    def json_after(i: int) -> tuple[int, int] | None:
        """The body range of a json block that starts on line i + 1 or, after one blank line, on line i + 2."""
        j = i + 1
        if j < len(lines) and lines[j].strip() == "":
            j += 1
        return (j + 1, fence(j)) if j < len(lines) and lines[j] == "```json" else None

    i = 0
    while i < len(lines):
        if lines[i] == "```jq":   # a fence at the left margin; an indented block (inside a list) is not run
            end = fence(i)
            body = lines[i + 1:end]
            found = dict(m.groups() for m in map(DIRECTIVE.match, body) if m)
            blocks.append({"program": "\n".join(body).strip(), "input": found.get("input"), "name": found.get("name"),
                           "after": found.get("after"), "slot": json_after(end)})
            i = end + 1
        elif lines[i].startswith("```"):
            i = fence(i) + 1
        elif SLOT.match(lines[i]):
            slots.append({"name": SLOT.match(lines[i]).group(1), "slot": json_after(i)})
            i += 1
        else:
            i += 1
    return blocks, slots


def resolve(block: dict, named: dict[str, dict]) -> tuple[str, str | None]:
    """The program a block runs and the file it reads: its own, after the chain of blocks it follows."""
    if not block["after"]:
        return block["program"], block["input"]
    if block["after"] not in named:
        raise SystemExit(f"no block is named {block['after']}")
    program, source = resolve(named[block["after"]], named)
    return program + "\n| " + block["program"], block["input"] or source


def run(engine: str, program: str, source: str | None, library: bool) -> tuple[bool, str]:
    command = [engine, "-c"] + ([] if source else ["-n"]) + (["-L", str(LIB)] if library else [])
    command += [('include "analytics"; ' if library else "") + program] + ([str(ROOT / source)] if source else [])
    out = subprocess.run(command, capture_output=True, text=True)
    return out.returncode == 0, out.stdout if out.returncode == 0 else out.stderr.strip()


def program_words(program: str) -> set[str]:
    """The bare words of a program, outside comments and strings: candidates for function calls."""
    code = re.sub(r'"(?:\\.|[^"\\])*"', '""', re.sub(r"(?m)#.*$", "", program))
    return set(WORD.findall(code))


def against_list(page: Path, blocks: list[dict], named: dict[str, dict]) -> list[str]:
    """For a page listed in cases.json: what differs between the page and its entry there."""
    entry = next((c for c in json.loads(CASES.read_text()) if page.resolve() == (CASES.parent / c["page"]).resolve()), None) if CASES.exists() else None
    if entry is None:
        return []
    public = set(re.findall(r"(?m)^def ([a-z][a-z0-9_]*)[(:]", (LIB / "analytics.jq").read_text()))
    called = set().union(*(program_words(b["program"]) for b in blocks)) & public
    problems = []
    if called != set(entry["functions"]):
        problems.append(f"cases.json lists {sorted(set(entry['functions']) - called)} that the page does not call, and the page calls {sorted(called - set(entry['functions']))} that it does not list")
    tests = {c["name"]: c for c in json.loads((ROOT / "tests" / "cases.json").read_text())}
    strip = lambda text: "\n".join(line for line in text.split("\n") if not DIRECTIVE.match(line)).strip()
    if "whole" not in named or entry["test"] not in tests:
        problems.append(f"the page needs a block named whole and tests/cases.json a case named {entry['test']}")
    elif strip(resolve(named["whole"], named)[0]) != tests[entry["test"]]["jq"].strip() or resolve(named["whole"], named)[1] != tests[entry["test"]]["input"]:
        problems.append(f"the block named whole is not the program and input of the test case {entry['test']}")
    return problems + dead_links(page, lines_of(page))


def lines_of(page: Path) -> list[str]:
    return page.read_text().split("\n")


def anchor(heading: str) -> str:
    """The anchor GitHub gives a heading: lower case, punctuation dropped, spaces as hyphens."""
    return re.sub(r"[^a-z0-9_ -]", "", heading.strip().lower()).replace(" ", "-")


def dead_links(page: Path, lines: list[str]) -> list[str]:
    """The relative links of a page that name no file, or no heading of the file they name."""
    problems = []
    for target in re.findall(r"\]\(([^)#\s]*)(#[^)\s]*)?\)", "\n".join(lines)):
        path, fragment = target
        if "://" in path:
            continue
        file = (page.parent / path) if path else page
        if not file.exists():
            problems.append(f"link to {path}: no such file")
        elif fragment and fragment[1:] not in {anchor(h[1]) for h in re.findall(r"(?m)^(#+) (.+)$", file.read_text())}:
            problems.append(f"link to {path}{fragment}: no such heading")
    return problems


def main() -> int:
    flags = {a for a in sys.argv[1:] if a.startswith("--")}
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    library, write = "--library" in flags, "--write" in flags
    page, engines = Path(args[0]), args[1:]
    lines = page.read_text().split("\n")
    blocks, slots = parse(lines)
    named = {b["name"]: b for b in blocks if b["name"]}
    shown = [(b, b["slot"]) for b in blocks if b["slot"]]
    for s in slots:
        if s["name"] not in named or s["slot"] is None:
            raise SystemExit(f"output slot {s['name']}: no block of that name, or no json block under the slot")
        shown.append((named[s["name"]], s["slot"]))
    bad = 0
    edits: list[tuple[tuple[int, int], str]] = []
    for block, slot in shown:
        program, source = resolve(block, named)
        want = "\n".join(lines[slot[0]:slot[1]])
        results = [run(engine, program, source, library) for engine in engines]
        if write:
            outputs = [compact(text) if ok else ["error: " + text] for ok, text in results]
            if not results[0][0] or any(o != outputs[0] for o in outputs):
                bad += 1
                print(f"not written: {program[:70]!r}\n  " + "\n  ".join(f"{e}: {o}"[:400] for e, o in zip(engines, outputs)))
            else:
                edits.append((slot, "\n".join(layout(v) for v in values(results[0][1]))))
            continue
        for engine, (ok, text) in zip(engines, results):
            got = compact(text) if ok else [text]
            if got != compact(want):
                bad += 1
                print(f"{engine}: {program[:70]}\n  got  {got}\n  want {compact(want)}")
    for problem in against_list(page, blocks, named):
        bad += 1
        print(problem)
    if write and not bad:
        for (first, last), text in sorted(edits, reverse=True):
            lines[first:last] = text.split("\n")
        page.write_text("\n".join(lines))
    print(f"{len(shown)} blocks, {bad} differences")
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main())
