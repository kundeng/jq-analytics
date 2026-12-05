"""engine_differences: run each program of CASES on every engine and print the outputs as a Markdown table.

Usage (from the repository root, under uv so that the Python jq package, which carries jq 1.8.2, is there):
    uv run --no-project --python 3.13 --with jq==1.13.0 python -I tools/engine_differences.py [--check docs/guides/90-reference/15-engines.md] <jq binary> [...]
Each program runs as `<binary> -c -n '<program>'` (or on the files named in `files`, with `args`); a jq error is shown as
"error". The Python package runs the same program in a subprocess. docs/guides/90-reference/15-engines.md holds the table between the lines
<!-- table --> and <!-- /table -->; --check compares what is printed now with it and exits 1 on any difference.
"""
import json
import os
import re
import subprocess
import sys
import tempfile
import time
from pathlib import Path

import jq as jqpkg

# (id, what it shows, program, environment, input files as JSON values, extra arguments)
CASES: list[tuple[str, str, str, dict, list, list]] = [
    ("key-order", "object key order", '{"b": 1, "a": 2}', {}, [], []),
    ("setpath-null", "setpath creates an array from null", 'null | setpath([0]; "x")', {}, [], []),
    ("setpath-past-end", "setpath past the end of an array", '[1] | setpath([3]; "x")', {}, [], []),
    ("reduce-in-object", "`reduce` as an unparenthesised object value", '{"a": reduce range(3) as $x (0; . + $x)}', {}, [], []),
    ("assign-alternative", "`.a = .b // \"none\"`", '{} | .a = .b // "none"', {}, [], []),
    ("in", "`IN` defined", '2 | IN(1, 2)', {}, [], []),
    ("index-object-by-number", "`{a: 1} | .[0]`", '{"a": 1} | .[0]', {}, [], []),
    ("del-select-empties", "`del(.. | select(...))` with the emptiness test, on emptied containers", '{"a": {"b": null}, "c": 1, "d": [null]} | del(.. | select(. == null or . == "" or . == [] or . == {}))', {}, [], []),
    ("del-key-order", "key order after `del` (jaq #436)", '{"a": 1, "b": 2, "c": 3, "d": 4} | del(.b)', {}, [], []),
    ("from-entries-names", "`from_entries` with Name, Key, Value (jaq #478)", '[{"name": "a", "value": 1}, {"Key": "b", "Value": 2}, {"Name": "c", "Value": 3}] | from_entries', {}, [], []),
    ("isnan-non-number", "`isnan` of a string (gojq #327)", '["a", [], {}, true] | map(isnan)', {}, [], []),
    ("slurp-two-files", "`--slurp` with two files (jaq #377)", '.', {}, [[1, 2], [3]], ["--slurp"]),
    ("fromstream-no-end-marker", "`fromstream` without the closing marker (jq #3479)", '[fromstream([["a"], 1], [["a"]])], [fromstream([["a"], 1])]', {}, [], []),
    ("index-undefined", "`INDEX` defined", '[{"id": 1}] | INDEX(.id) | keys', {}, [], []),
    ("index-null-key", "`INDEX` on a null key", '[{"id": null}] | INDEX(.id)', {}, [], []),
    ("iso-fraction", "`fromdateiso8601` with fractional seconds", '"2026-03-01T10:00:00.5Z" | fromdateiso8601', {}, [], []),
    ("iso-offset", "`fromdateiso8601` with a +05:30 offset", '"2026-03-01T10:00:00+05:30" | fromdateiso8601', {}, [], []),
    ("iso-30-february", "`fromdateiso8601` of 30 February", '"2026-02-30T00:00:00Z" | fromdateiso8601 | todate', {}, [], []),
    ("tonumber-space", "`\" 12\" | tonumber`", '" 12" | tonumber', {}, [], []),
    ("strflocaltime-dst-start", "`strflocaltime` the first second of daylight saving time (TZ=America/Detroit)", '1772953200 | strflocaltime("%H:%M %z %Z")', {"TZ": "America/Detroit"}, [], []),
    ("strflocaltime-august", "`strflocaltime(\"%Z\")` in August (TZ=America/Detroit)", '1786541400 | strflocaltime("%Z")', {"TZ": "America/Detroit"}, [], []),
    ("leaf-paths", "`leaf_paths` defined", '[1] | [leaf_paths]', {}, [], []),
]


def run_binary(binary: str, program: str, env: dict, files: list, args: list) -> str:
    with tempfile.TemporaryDirectory() as tmp:
        paths = []
        for i, value in enumerate(files):
            path = Path(tmp) / f"in{i}.json"
            path.write_text(json.dumps(value))
            paths.append(str(path))
        command = [binary, "-c", *args] + ([] if files else ["-n"]) + [program, *paths]
        out = subprocess.run(command, capture_output=True, text=True, env={**os.environ, **env})
    return out.stdout.strip().replace("\n", " ") if out.returncode == 0 else "error"


def run_package(program: str, env: dict, files: list, args: list) -> str:
    """The same program in the Python jq package (jq 1.8.2), in this process; TZ is set for the call and put back."""
    saved = {k: os.environ.get(k) for k in env}
    os.environ.update(env)
    time.tzset()
    try:
        value = [files] if "--slurp" in args else (files[0] if files else None)
        outs = jqpkg.compile(program).input_value(value).all() if value is not None else jqpkg.compile(program).input_value(None).all()
        if files and "--slurp" not in args:
            outs = [o for f in files for o in jqpkg.compile(program).input_value(f).all()]
        return " ".join(json.dumps(o, separators=(",", ":")) for o in outs)
    except Exception:
        return "error"
    finally:
        for k, v in saved.items():
            if v is None:
                os.environ.pop(k, None)
            else:
                os.environ[k] = v
        time.tzset()


def table(binaries: list[str]) -> str:
    labels = [subprocess.run([b, "--version"], capture_output=True, text=True).stdout.strip().split("\n")[0] or b for b in binaries]
    labels = [re.sub(r"\s*\(.*", "", label) for label in labels] + ["jq 1.8.2 (Python package 1.13.0)"]
    lines = ["| Case | " + " | ".join(labels) + " |", "|---|" + "---|" * len(labels)]
    for cid, what, program, env, files, args in CASES:
        cells = [run_binary(b, program, env, files, args) for b in binaries] + [run_package(program, env, files, args)]
        lines.append(f"| {what.replace('|', chr(92) + '|')} | " + " | ".join("`" + c.replace("|", "\\|") + "`" for c in cells) + " |")
    return "\n".join(lines)


def main() -> int:
    args = sys.argv[1:]
    check = None
    if args and args[0] == "--check":
        check, args = args[1], args[2:]
    current = table(args)
    if check is None:
        print(current)
        return 0
    text = Path(check).read_text()
    found = re.search(r"<!-- table -->\n(.*?)\n<!-- /table -->", text, re.S)
    ok = found is not None and found.group(1).strip() == current.strip()
    print("same as " + check if ok else "different from " + check)
    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(main())
