# Documentation: Women's Well-being (Ankith's branch)

## Introduction
Women's Well-being is a web app that gives women fast access to safety tools and trustworthy information in one place. A big SOS button sends the user's location to trusted contacts, and the app adds self-defence advice, education, women's health information, helplines for violence against women, and a simple assistant. The content is stored in a relational database and prepared by an ETL pipeline, so it is clean, checked and easy to update.

## Components / modules / features
1. Emergency SOS with saved trusted contacts (SMS with a map link, call 112)
2. Self-defence tips
3. Education (rights, recognising abuse, digital safety, travel safety)
4. Women's health (articles and a cycle estimator)
5. Support: helplines for violence against women (India, Germany)
6. AI Assistant (rule-based keyword assistant, no AI model)
7. Database + ETL (SQLite, CSV input, JSON/CSV/text output)

## Tech stack
| Layer | Technology |
|---|---|
| Front end | HTML, CSS, JavaScript, browser Geolocation API, localStorage |
| Database | SQLite (relational) |
| ETL | Python 3, standard library only |
| Tests | Python `unittest` |
| Version control | Git, GitHub |

**Vulnerability and data-leakage check.** Because there are no third-party packages, there is no dependency list to scan. A text scan of the repo for keys, passwords and tokens found none. The sample SOS data is synthetic and anonymous. Trusted contacts are kept only in the user's own browser (localStorage) and are never sent to a server. Before submission, also run GitHub's free secret scanning / Dependabot (Settings > Code security) and note the result here.

## Database
- Diagram: `docs/er-diagram.png` (source `docs/er-diagram.mmd`). It is a physical ER diagram: 5 tables, one relationship, `countries` 1-to-many `helplines`.
- Schema with all types and constraints: `db/schema.sql`.
- Table roles: `countries` is a reference table; `helplines` depends on it through a foreign key; `articles` and `faq` are content tables; `sos_events` is a fact table (one row per event) holding anonymous sample data.

## ETL workflow
Diagram: `docs/etl-flow.png`. Input: `data/*.csv`. Output: `db/women_wellbeing.db`, `output/*.json`, `output/errors.csv`, `output/report.txt`. Details in `etl/README.md`. The JSON files are the data the website pages can read; connecting the pages to them is the next step.

## Testing
Test suite: `tests/test_etl.py` (11 tests: transform rules, database constraints, one end-to-end run).
```
python3 -m unittest discover -s tests -v
```

## Security (reasoning behind the stack)
- No server and no accounts: the least data possible is collected.
- Contacts stay on the device; the SOS message is sent by the user's own phone.
- Plain HTML/JS and SQLite/Python stdlib: nothing to install, nothing outdated to patch, and easy for the team to run.
- Parameterised SQL (`?` and named placeholders) in the ETL, so CSV content cannot inject SQL.
- Limits: helpline numbers must be verified against official sources before real use.
