"""Generate a CSV of fake contacts to exercise the Settings → Contacts import.

Dev/test tool: the output is shaped like a Gmail-style export (Name,Email,Phone
header) so `src/lib/contactImport.js` parses it and the Rust `import_contacts`
command validates it end to end. Import the produced file from the app
(Settings → Contacts → "Import from file"); this script never touches
settings.json, because seeding behind the running app's back would desync its
in-memory state.

Requires (dev-only, not an app dependency):  pip install faker

Usage:
    python3 scripts/generate-fake-contacts.py --count 60 --seed 7
    python3 scripts/generate-fake-contacts.py --count 5 --locale fr_FR
    python3 scripts/generate-fake-contacts.py --count 600   # demonstrates the
                                                            # 500-row refusal
"""
import argparse
import csv
import pathlib
import sys

try:
    from faker import Faker
    from faker.exceptions import UniquenessException
except ImportError:
    sys.exit("This dev script needs Faker: pip install faker")


def make_email(fake, index):
    """A unique, importer-valid address; falls back once Faker's unique pool
    of free-mail addresses is exhausted at high counts."""
    try:
        return fake.unique.email()
    except UniquenessException:
        return f"{fake.user_name()}{index}@example.com"


def make_phone(fake):
    """`msisdn()` is digits-only; the importer's rule is 7-15 digits with an
    optional leading + that may not be followed by a zero, so normalise both."""
    digits = fake.unique.msisdn()[:15]
    if digits.startswith("0"):
        digits = f"{fake.random_digit_not_null()}{digits[1:]}"
    return f"+{digits}"


def main():
    parser = argparse.ArgumentParser(description="Generate a fake-contacts CSV for the import test.")
    parser.add_argument("--count", type=int, default=50, help="rows to write (default 50)")
    parser.add_argument("--seed", type=int, default=20261207, help="Faker seed, for reproducible files")
    parser.add_argument("--locale", default="en_US", help="any Faker locale, e.g. fr_FR")
    parser.add_argument("--out", type=pathlib.Path, default=pathlib.Path("fake-contacts.csv"))
    args = parser.parse_args()

    fake = Faker(args.locale)
    Faker.seed(args.seed)

    with args.out.open("w", newline="", encoding="utf-8") as handle:
        writer = csv.writer(handle)
        writer.writerow(["Name", "Email", "Phone"])
        for index in range(args.count):
            # Names may contain commas or accents: csv.writer quotes them and
            # the importer's tokenizer reads quoted fields back intact.
            writer.writerow([fake.unique.name(), make_email(fake, index), make_phone(fake)])

    print(f"Wrote {args.count} fake contacts ({args.locale}, seed {args.seed}) to {args.out}")


if __name__ == "__main__":
    main()
