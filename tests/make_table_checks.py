"""make_table_checks: write a generated table for check_unique and check_columns, and their expected
answers from an implementation in Python that shares no code with analytics.jq.

Usage (from the repository root): python tests/make_table_checks.py
Writes tests/fixtures/table_checks.json (300 rows from a fixed seed: an id, a number, a text, a code,
with nulls, wrong types, out-of-range numbers and missing fields) and tests/expected/table_checks.json
({unique: [...], columns: [...]}), the answers of check_unique(.id) and of check_columns with
SPEC below, computed from the rules as written in the spec 105 requirements.
"""
import json
import random
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SPEC = {"n": {"type": "number", "nullable": False, "min": 0, "max": 100},
        "s": {"type": "string", "pattern": "^[a-z]+$"},
        "c": {"required": True, "in": ["x", "y", "z"]}}


def rows() -> list[dict]:
    rng = random.Random(105)
    out = []
    for i in range(300):
        row: dict = {"id": None if rng.random() < 0.03 else rng.randrange(0, 260)}
        pick = rng.random()
        if pick < 0.05:
            pass  # n missing
        elif pick < 0.12:
            row["n"] = None
        elif pick < 0.17:
            row["n"] = str(rng.randrange(0, 100))
        else:
            row["n"] = rng.choice([-5, 0, 50, 100, 101, 250, 7.5])
        pick = rng.random()
        row["s"] = rng.choice(["abc", "x", "B2", "", "hello", 3, None]) if pick < 0.9 else None
        if rng.random() > 0.08:
            row["c"] = rng.choice(["x", "y", "z", "q", None, 1])
        out.append(row)
    return out


def is_type(v, t: str) -> bool:
    return {"number": isinstance(v, (int, float)) and not isinstance(v, bool), "string": isinstance(v, str),
            "boolean": isinstance(v, bool), "array": isinstance(v, list), "object": isinstance(v, dict)}[t]


def unique(table: list[dict]) -> list[dict]:
    groups: dict[str, dict] = {}
    for n, r in enumerate(table, 1):
        k = json.dumps(r["id"])
        groups.setdefault(k, {"key": r["id"], "count": 0, "rows": []})
        groups[k]["count"] += 1
        groups[k]["rows"].append(n)
    return sorted((g for g in groups.values() if g["count"] > 1 or g["key"] is None), key=lambda g: g["rows"][0])


def columns(table: list[dict]) -> list[dict]:
    bad = []
    for n, r in enumerate(table, 1):
        for f in sorted(SPEC):
            s = SPEC[f]
            if f not in r:
                if s.get("required"):
                    bad.append({"row": n, "field": f, "rule": "required", "value": None})
                continue
            v = r[f]
            if v is None:
                if s.get("nullable") is False:
                    bad.append({"row": n, "field": f, "rule": "nullable", "value": None})
                continue
            if "type" in s and not is_type(v, s["type"]):
                bad.append({"row": n, "field": f, "rule": "type", "value": v})
            if "min" in s and is_type(v, "number") and v < s["min"]:
                bad.append({"row": n, "field": f, "rule": "min", "value": v})
            if "max" in s and is_type(v, "number") and v > s["max"]:
                bad.append({"row": n, "field": f, "rule": "max", "value": v})
            if "in" in s and v not in s["in"]:
                bad.append({"row": n, "field": f, "rule": "in", "value": v})
            if "pattern" in s and isinstance(v, str) and not re.search(s["pattern"], v):
                bad.append({"row": n, "field": f, "rule": "pattern", "value": v})
    return bad


def main() -> None:
    table = rows()
    (ROOT / "tests" / "fixtures" / "table_checks.json").write_text(json.dumps(table, indent=0) + "\n")
    (ROOT / "tests" / "expected" / "table_checks.json").write_text(json.dumps({"unique": unique(table), "columns": columns(table)}, indent=0) + "\n")
    print(len(unique(table)), "repeated keys,", len(columns(table)), "violations")


if __name__ == "__main__":
    main()
