# ETL workflow

Python script that builds the project database from CSV files. Standard library only, nothing to install.

```
python3 etl/etl.py
```

Run it from the `ankith-project` folder. It rebuilds everything from scratch each time.

## Workflow

| Step | What happens |
|---|---|
| 1. Extract | Reads the five CSV files in `data/` |
| 2. Transform | Trims text, lowercases keywords, standardises phone numbers (`116 016` becomes `116016`), maps country and module names, converts yes/no to 1/0, removes duplicates, rejects invalid rows |
| 3. Load | Creates `db/women_wellbeing.db` from `db/schema.sql` and inserts the clean rows (countries first, then helplines) |
| 4. Output | Writes JSON files for the website, `errors.csv` for rejected rows, and `report.txt` with a summary |

## Input data (`data/`)

| File | Used by | Columns |
|---|---|---|
| `countries.csv` | Support, SOS | name, iso_code, emergency_number |
| `helplines.csv` | Support, SOS | country, name, phone, category, hours |
| `articles.csv` | Education, Self-Defence, Women's Health | module, title, body |
| `faq.csv` | AI Assistant | keywords (separated by `;`), answer |
| `sos_events.csv` | SOS statistics | created_at, contacts_notified, location_shared |

Some rows are broken on purpose (missing phone, duplicate, bad date) so you can see the Transform step reject them. Check `output/errors.csv` after a run.

## Output data (`output/` and `db/`)

| File | Contents |
|---|---|
| `db/women_wellbeing.db` | SQLite database with 5 tables |
| `output/helplines.json` | Helplines grouped by country |
| `output/faq.json` | Assistant keywords and answers |
| `output/articles.json` | Articles grouped by module |
| `output/errors.csv` | Rejected rows with the reason |
| `output/report.txt` | Rows read, loaded and rejected, plus summary statistics |

## Schema

`countries` 1 to many `helplines` (foreign key `country_id`). `articles`, `faq` and `sos_events` stand alone. See `db/schema.sql` for the types and constraints.

## Notes

- `sos_events` holds anonymous sample data only. The app never stores names, numbers or locations.
- Verify every helpline number against an official source before real use.
