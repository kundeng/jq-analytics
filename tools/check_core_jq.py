"""check_core_jq: every public function of analytics.jq is named on docs/guides/90-reference/10-core-jq.md.

Usage (from the repository root): python tools/check_core_jq.py
Prints the public functions the page does not name and exits 1 if there are any.
"""
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def main() -> int:
    source = (ROOT / "src" / "jq_analytics" / "analytics.jq").read_text()
    page = (ROOT / "docs" / "guides" / "90-reference" / "10-core-jq.md").read_text()
    in_tzdata = False
    public: list[str] = []
    for line in source.splitlines():
        if re.match(r"^# -{20,} tzdata", line):
            in_tzdata = True
        elif re.match(r"^# -{20,} end of tzdata", line):
            in_tzdata = False
        found = re.match(r"^def ([a-z][A-Za-z0-9_]*)\b", line)
        if found and not in_tzdata and found.group(1) not in public:
            public.append(found.group(1))
    missing = [name for name in public if f"`{name}`" not in page]
    print(f"{len(public)} public functions, {len(missing)} not named on docs/guides/90-reference/10-core-jq.md" + (": " + ", ".join(missing) if missing else ""))
    return 1 if missing else 0


if __name__ == "__main__":
    sys.exit(main())
