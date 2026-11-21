"""families_table: print the table of families, their public functions and internal helpers, as Markdown.

Usage (from the repository root): python tools/families_table.py
The page number is five times the family's place in analytics.jq (00 for the input checks), as readout.py
numbers them. The board's page of families pastes this table, so that it lists what the library has.
"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import readout  # noqa: E402


def main() -> None:
    lines = ["| Page | Public functions | Internal helpers |", "| --- | --- | --- |"]
    for i, family in enumerate(readout.parse(readout.SOURCE.read_text())):
        names = []
        for d in family["defs"]:
            n = d["key"].split("/")[0]
            if n not in names:
                names.append(n)
        pub = [f"`{n}`" for n in names if not n.startswith("_")]
        internal = [f"`{n}`" for n in names if n.startswith("_")]
        title = family["name"][0].upper() + family["name"][1:]
        lines.append(f"| {i * 5:02d} {title} | {', '.join(pub) or 'none'} | {', '.join(internal) or 'none'} |")
    print("\n".join(lines))


if __name__ == "__main__":
    main()
