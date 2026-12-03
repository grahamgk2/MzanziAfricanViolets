"""Mark orders as paid so their change links stop working.

Usage:  python scripts/mark_paid.py MAV-7K3F [MAV-XXXX ...]     add, commit and push
        python scripts/mark_paid.py --undo MAV-7K3F             take a reference off the list
        python scripts/mark_paid.py --no-push MAV-7K3F          commit only

paid.json is public on the website, so it holds only the random order references (no names or other details).
GitHub Pages can take a minute or two to publish, and browsers may cache the file for a few minutes.
"""
import json, re, subprocess, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
FILE = ROOT / "paid.json"


def main(argv):
    undo = "--undo" in argv
    push = "--no-push" not in argv
    refs = [a.upper() for a in argv if not a.startswith("--")]
    if not refs or not all(re.fullmatch(r"MAV-[A-Z0-9]{4}", r) for r in refs):
        sys.exit(__doc__)
    paid = json.loads(FILE.read_text(encoding="utf-8")).get("paid", [])
    for r in refs:
        if undo and r in paid:
            paid.remove(r)
        elif not undo and r not in paid:
            paid.append(r)
    FILE.write_text(json.dumps({"paid": sorted(paid)}, indent=2) + "\n", encoding="utf-8")
    run = lambda *a: subprocess.run(a, cwd=ROOT, check=True)
    run("git", "add", "paid.json")
    if subprocess.run(["git", "diff", "--cached", "--quiet", "--", "paid.json"], cwd=ROOT).returncode == 0:
        print("Nothing to change: paid.json already had that.")
        return
    run("git", "commit", "-m", ("Unmark paid: " if undo else "Mark paid: ") + ", ".join(refs), "--", "paid.json")
    if push:
        run("git", "push")
        print("Pushed. Changes are blocked once GitHub Pages republishes (usually 1-2 minutes).")


main(sys.argv[1:])
