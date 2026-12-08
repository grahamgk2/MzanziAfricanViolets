"""Pause or resume ordering on the website (holiday closure).

Usage:  python scripts/set_closed.py --until 2026-12-27                 close now; shop reopens on that date
        python scripts/set_closed.py --until 2026-12-27 --message "Text"  same, with your own notice text
        python scripts/set_closed.py --open                             reopen now
        python scripts/set_closed.py --no-push ...                      commit only

Writes closed.json, commits and pushes. GitHub Pages takes 1-2 minutes to publish, and browsers may cache for a few minutes.
The shop also reopens by itself on the --until date (South African time), so forgetting to run --open is safe.
"""
import json, re, subprocess, sys
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
FILE = ROOT / "closed.json"


def main(argv):
    push = "--no-push" not in argv
    args = [a for a in argv if a != "--no-push"]
    if args == ["--open"]:
        data, msg = {"closed": False, "until": "", "message": ""}, "Reopen ordering"
    elif args[:1] == ["--until"] and len(args) in (2, 4) and (len(args) == 2 or args[2] == "--message"):
        until = args[1]
        if not re.fullmatch(r"\d{4}-\d{2}-\d{2}", until):
            sys.exit("--until needs a date like 2026-12-27\n\n" + __doc__)
        try:
            if date.fromisoformat(until) <= date.today():
                sys.exit("--until must be a date in the future.")
        except ValueError:
            sys.exit("That is not a real date.")
        data, msg = {"closed": True, "until": until, "message": args[3] if len(args) == 4 else ""}, "Pause ordering until " + until
    else:
        sys.exit(__doc__)
    FILE.write_text(json.dumps(data, indent=2) + "\n", encoding="utf-8")
    run = lambda *a: subprocess.run(a, cwd=ROOT, check=True)
    run("git", "add", "closed.json")
    if subprocess.run(["git", "diff", "--cached", "--quiet", "--", "closed.json"], cwd=ROOT).returncode == 0:
        print("Nothing to change: closed.json already had that.")
        return
    run("git", "commit", "-m", msg, "--", "closed.json")
    if push:
        run("git", "push")
        print("Pushed. The change shows once GitHub Pages republishes (usually 1-2 minutes).")


main(sys.argv[1:])
