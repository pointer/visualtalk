#!/usr/bin/env python3
"""Report closed-testing gate progress from the gitignored tester-list.csv.

Why this exists
---------------
Google gates production access for personal developer accounts behind a
closed test: the **published** minimum is 12 testers opted in continuously for
14 consecutive days, and the review also weighs tester engagement and whether
updates answer reported issues (docs/play-store-submission.md §7,
docs/play-tester-feedback-kit.md). MIN_TESTERS keeps the stricter recruitment
target from the dossier; the Console Testing page states the exact figure for
this account. tester-list.csv holds personal email addresses and is gitignored
(.gitignore:134), so this script only ever prints counts and dates - never the
addresses - and never touches the network.

Optional column: `feedback_at` (YYYY-MM-DD) logs when a tester returned real
feedback, so "opted in" and "actually told us something" are not confused.

Usage
-----
    python3 scripts/play-tester-tracker.py          # status report
    python3 scripts/play-tester-tracker.py --check  # exit 1 while opted-in < MIN_TESTERS
"""

import argparse
import csv
import datetime as dt
import sys
from pathlib import Path

MIN_TESTERS = 20  # dossier target; published Google minimum is 12, Console wins
GATE_DAYS = 14  # consecutive days the minimum must hold
OPT_OUT_BUFFER = 4  # recruit this many above the minimum to survive opt-outs
CSV_PATH = Path(__file__).resolve().parent.parent / "tester-list.csv"
TRUTHY = {"y", "yes", "true", "1"}


def load_rows():
    with CSV_PATH.open(newline="", encoding="utf-8") as fh:
        return [row for row in csv.DictReader(fh) if (row.get("email") or "").strip()]


def parse_date(value):
    value = (value or "").strip()
    return dt.date.fromisoformat(value) if value else None


def build_report(rows):
    """Render the status report as lines. Pure, so it is testable without a CSV.

    Returns (lines, missing) where `missing` is how many opted-in testers are
    still needed to reach MIN_TESTERS.
    """
    lines = []
    opted = [d for d in (parse_date(row.get("optin_confirmed")) for row in rows) if d]
    installed = sum(
        1 for row in rows if (row.get("installed") or "").strip().lower() in TRUTHY
    )
    has_feedback = bool(rows) and "feedback_at" in rows[0]
    feedback = sum(1 for row in rows if parse_date(row.get("feedback_at")))

    lines.append(f"testers on list : {len(rows)}")
    lines.append(f"opted in        : {len(opted)} / {MIN_TESTERS} required")
    lines.append(f"installed       : {installed}")
    if has_feedback:
        lines.append(f"feedback given  : {feedback}")
    else:
        lines.append(
            "feedback given  : n/a - no feedback_at column "
            "(docs/play-tester-feedback-kit.md §5)"
        )

    missing = MIN_TESTERS - len(opted)
    if missing > 0:
        lines.append(
            f"still to recruit: {missing} (aim for {MIN_TESTERS + OPT_OUT_BUFFER} total to survive opt-outs)"
        )
        lines.append(
            "gate window     : not started - fill optin_confirmed (YYYY-MM-DD) as testers opt in"
        )
    else:
        start = max(opted)
        earliest = start + dt.timedelta(days=GATE_DAYS)
        lines.append(
            f"gate window     : {start} .. {earliest} (closed release must stay live throughout)"
        )
        lines.append(f"earliest production request: {earliest}")
    return lines, missing


def main():
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument(
        "--check",
        action="store_true",
        help="exit 1 while opted-in testers are below the minimum",
    )
    args = parser.parse_args()

    try:
        rows = load_rows()
    except FileNotFoundError:
        print(f"no tester list at {CSV_PATH.name} (gitignored, personal data).")
        print("Rebuild it from Play Console -> Test and release -> Testing -> Testers,")
        print("with columns: email,date_added,optin_confirmed,installed,notes[,feedback_at]")
        return 2

    lines, missing = build_report(rows)
    for line in lines:
        print(line)
    return 1 if (args.check and missing > 0) else 0


if __name__ == "__main__":
    sys.exit(main())
