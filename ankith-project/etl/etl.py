#!/usr/bin/env python3
"""ETL pipeline for the Women's Well-being project.

Input  : data/*.csv
Process: Extract -> Transform (clean and validate) -> Load (SQLite)
Output : db/women_wellbeing.db
         output/helplines.json, faq.json, articles.json
         output/errors.csv  (rows that were rejected, with the reason)
         output/report.txt  (summary of the run)

Only the Python standard library is used, so there is nothing to install.
Run from anywhere:  python3 etl/etl.py
"""

import csv
import json
import re
import sqlite3
import sys
from collections import Counter
from datetime import datetime
from pathlib import Path

BASE = Path(__file__).resolve().parent.parent
DATA_DIR = BASE / "data"
DB_DIR = BASE / "db"
OUT_DIR = BASE / "output"
DB_FILE = DB_DIR / "women_wellbeing.db"
SCHEMA_FILE = DB_DIR / "schema.sql"

MODULES = {"education", "self-defence", "health"}
YES = {"1", "yes", "y", "true"}
NO = {"0", "no", "n", "false"}

errors = []  # every rejected row ends up here


# ---------------------------------------------------------------- helpers
def clean(value):
    """Trim the text and collapse repeated spaces. None becomes ''."""
    return " ".join((value or "").split())


def reject(source, row_number, reason, raw):
    errors.append({
        "source_file": source,
        "row_number": row_number,
        "reason": reason,
        "raw_data": json.dumps(raw, ensure_ascii=False),
    })


def normalise_phone(raw):
    """Remove spaces, dashes, dots and brackets. Return None if it is not a phone number."""
    phone = re.sub(r"[\s\-().]", "", raw)
    return phone if re.fullmatch(r"\+?\d{3,15}", phone) else None


# ---------------------------------------------------------------- 1. extract
def extract(filename):
    path = DATA_DIR / filename
    if not path.exists():
        sys.exit(f"Missing input file: {path}")
    with open(path, newline="", encoding="utf-8-sig") as f:
        return list(csv.DictReader(f))


# ---------------------------------------------------------------- 2. transform
def transform_countries(rows):
    out, seen = [], set()
    for n, row in enumerate(rows, start=2):
        name = clean(row.get("name"))
        iso = clean(row.get("iso_code")).upper()
        emergency = normalise_phone(clean(row.get("emergency_number")))
        if not (name and iso and emergency):
            reject("countries.csv", n, "missing or invalid name, iso_code or emergency_number", row)
        elif name.casefold() in seen:
            reject("countries.csv", n, "duplicate country", row)
        else:
            seen.add(name.casefold())
            out.append({"name": name, "iso_code": iso, "emergency_number": emergency})
    return out


def transform_helplines(rows, countries):
    lookup = {c["name"].casefold(): c["name"] for c in countries}
    out, seen = [], set()
    for n, row in enumerate(rows, start=2):
        country = lookup.get(clean(row.get("country")).casefold())
        name = clean(row.get("name"))
        raw_phone = clean(row.get("phone"))
        phone = normalise_phone(raw_phone) if raw_phone else None
        if country is None:
            reject("helplines.csv", n, "country is missing or not in countries.csv", row)
        elif not name:
            reject("helplines.csv", n, "missing name", row)
        elif not raw_phone:
            reject("helplines.csv", n, "missing phone", row)
        elif phone is None:
            reject("helplines.csv", n, "phone is not a valid number", row)
        elif (country, phone) in seen:
            reject("helplines.csv", n, "duplicate (country, phone)", row)
        else:
            seen.add((country, phone))
            out.append({
                "country": country,
                "name": name,
                "phone": phone,
                "category": clean(row.get("category")).lower() or "general",
                "hours": clean(row.get("hours")) or "Not stated",
            })
    return out


def transform_articles(rows):
    out, seen = [], set()
    for n, row in enumerate(rows, start=2):
        module = clean(row.get("module")).lower().replace(" ", "-")
        title = clean(row.get("title"))
        body = clean(row.get("body"))
        if module not in MODULES:
            reject("articles.csv", n, f"module must be one of {sorted(MODULES)}", row)
        elif not title or not body:
            reject("articles.csv", n, "missing title or body", row)
        elif (module, title.casefold()) in seen:
            reject("articles.csv", n, "duplicate (module, title)", row)
        else:
            seen.add((module, title.casefold()))
            out.append({"module": module, "title": title, "body": body})
    return out


def transform_faq(rows):
    out, seen = [], set()
    for n, row in enumerate(rows, start=2):
        words = []
        for k in (row.get("keywords") or "").split(";"):
            k = clean(k).lower()
            if k and k not in words:
                words.append(k)
        keywords = ";".join(words)
        answer = clean(row.get("answer"))
        if not keywords or not answer:
            reject("faq.csv", n, "missing keywords or answer", row)
        elif keywords in seen:
            reject("faq.csv", n, "duplicate keywords", row)
        else:
            seen.add(keywords)
            out.append({"keywords": keywords, "answer": answer})
    return out


def transform_sos_events(rows):
    out = []
    for n, row in enumerate(rows, start=2):
        try:
            created = datetime.fromisoformat(clean(row.get("created_at"))).isoformat()
        except ValueError:
            reject("sos_events.csv", n, "created_at is not a valid date and time", row)
            continue
        try:
            contacts = int(clean(row.get("contacts_notified")))
        except ValueError:
            reject("sos_events.csv", n, "contacts_notified is not a whole number", row)
            continue
        if contacts < 0:
            reject("sos_events.csv", n, "contacts_notified is negative", row)
            continue
        flag = clean(row.get("location_shared")).lower()
        if flag in YES:
            shared = 1
        elif flag in NO:
            shared = 0
        else:
            reject("sos_events.csv", n, "location_shared must be yes/no or 1/0", row)
            continue
        out.append({"created_at": created, "contacts_notified": contacts, "location_shared": shared})
    return out


# ---------------------------------------------------------------- 3. load
def load(countries, helplines, articles, faq, sos_events):
    DB_DIR.mkdir(exist_ok=True)
    if DB_FILE.exists():
        DB_FILE.unlink()
    con = sqlite3.connect(DB_FILE)
    con.executescript(SCHEMA_FILE.read_text(encoding="utf-8"))
    con.execute("PRAGMA foreign_keys = ON")
    with con:
        con.executemany(
            "INSERT INTO countries (name, iso_code, emergency_number) VALUES (:name, :iso_code, :emergency_number)",
            countries)
        ids = {name: cid for cid, name in con.execute("SELECT country_id, name FROM countries")}
        con.executemany(
            "INSERT INTO helplines (country_id, name, phone, category, hours) VALUES (?, ?, ?, ?, ?)",
            [(ids[h["country"]], h["name"], h["phone"], h["category"], h["hours"]) for h in helplines])
        con.executemany(
            "INSERT INTO articles (module, title, body) VALUES (:module, :title, :body)", articles)
        con.executemany("INSERT INTO faq (keywords, answer) VALUES (:keywords, :answer)", faq)
        con.executemany(
            "INSERT INTO sos_events (created_at, contacts_notified, location_shared) "
            "VALUES (:created_at, :contacts_notified, :location_shared)", sos_events)
    return con


# ---------------------------------------------------------------- 4. output
def write_json(name, data):
    with open(OUT_DIR / name, "w", encoding="utf-8") as f:
        json.dump(data, f, indent=2, ensure_ascii=False)


def export_outputs(con, stats):
    OUT_DIR.mkdir(exist_ok=True)
    stamp = datetime.now().isoformat(timespec="seconds")

    # helplines.json, grouped by country (used by the Support page)
    grouped = {}
    for cname, iso, emergency, hname, phone, category, hours in con.execute(
            "SELECT c.name, c.iso_code, c.emergency_number, h.name, h.phone, h.category, h.hours "
            "FROM countries c LEFT JOIN helplines h ON h.country_id = c.country_id "
            "ORDER BY c.name, h.name"):
        entry = grouped.setdefault(cname, {"country": cname, "iso_code": iso,
                                           "emergency_number": emergency, "helplines": []})
        if hname:
            entry["helplines"].append({"name": hname, "phone": phone, "category": category, "hours": hours})
    write_json("helplines.json", {"generated_at": stamp, "countries": list(grouped.values())})

    # faq.json (used by the AI Assistant)
    write_json("faq.json", {"generated_at": stamp, "faq": [
        {"keywords": k.split(";"), "answer": a}
        for k, a in con.execute("SELECT keywords, answer FROM faq ORDER BY faq_id")]})

    # articles.json, grouped by module (used by Education, Self-Defence, Health pages)
    by_module = {m: [] for m in sorted(MODULES)}
    for module, title, body in con.execute("SELECT module, title, body FROM articles ORDER BY article_id"):
        by_module[module].append({"title": title, "body": body})
    write_json("articles.json", {"generated_at": stamp, "modules": by_module})

    # errors.csv
    with open(OUT_DIR / "errors.csv", "w", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(f, fieldnames=["source_file", "row_number", "reason", "raw_data"])
        writer.writeheader()
        writer.writerows(errors)

    # report.txt
    lines = [f"ETL REPORT   {stamp}", "=" * 50, "",
             f"{'Table':<14}{'Read':>6}{'Loaded':>8}{'Rejected':>10}", "-" * 38]
    for table, s in stats.items():
        lines.append(f"{table:<14}{s['read']:>6}{s['loaded']:>8}{s['read'] - s['loaded']:>10}")
    lines += ["", "Helplines per country", "-" * 38]
    for name, count in con.execute(
            "SELECT c.name, COUNT(h.helpline_id) FROM countries c "
            "LEFT JOIN helplines h ON h.country_id = c.country_id GROUP BY c.name ORDER BY c.name"):
        lines.append(f"  {name:<20}{count}")
    lines += ["", "Articles per module", "-" * 38]
    for module, count in con.execute("SELECT module, COUNT(*) FROM articles GROUP BY module ORDER BY module"):
        lines.append(f"  {module:<20}{count}")
    total, avg, pct = con.execute(
        "SELECT COUNT(*), ROUND(AVG(contacts_notified), 1), ROUND(100.0 * AVG(location_shared), 0) "
        "FROM sos_events").fetchone()
    lines += ["", "SOS events (valid rows)", "-" * 38,
              f"  Events: {total}",
              f"  Average contacts notified: {avg if avg is not None else 0}",
              f"  Location shared: {int(pct) if pct is not None else 0}%"]
    lines += ["", "Rejected rows by reason", "-" * 38]
    reasons = Counter(e["reason"] for e in errors)
    if reasons:
        for reason, count in reasons.most_common():
            lines.append(f"  {count} x {reason}")
    else:
        lines.append("  none")
    report = "\n".join(lines) + "\n"
    (OUT_DIR / "report.txt").write_text(report, encoding="utf-8")
    return report


# ---------------------------------------------------------------- main
def main():
    print("1/4 Extract")
    raw = {name: extract(f"{name}.csv")
           for name in ("countries", "helplines", "articles", "faq", "sos_events")}
    for name, rows in raw.items():
        print(f"    {name}.csv: {len(rows)} rows")

    print("2/4 Transform")
    countries = transform_countries(raw["countries"])
    helplines = transform_helplines(raw["helplines"], countries)
    articles = transform_articles(raw["articles"])
    faq = transform_faq(raw["faq"])
    sos_events = transform_sos_events(raw["sos_events"])
    clean_data = {"countries": countries, "helplines": helplines, "articles": articles,
                  "faq": faq, "sos_events": sos_events}
    for name, rows in clean_data.items():
        print(f"    {name}: {len(rows)} valid, {len(raw[name]) - len(rows)} rejected")

    print("3/4 Load")
    con = load(countries, helplines, articles, faq, sos_events)
    print(f"    database written to {DB_FILE.relative_to(BASE)}")

    print("4/4 Output")
    stats = {name: {"read": len(raw[name]), "loaded": len(clean_data[name])} for name in raw}
    report = export_outputs(con, stats)
    con.close()
    print("    output/helplines.json, faq.json, articles.json, errors.csv, report.txt")
    print()
    print(report)


if __name__ == "__main__":
    main()
