# Architecture Decision Records

## ADR-1: SQLite as the database
- **Problem:** The project needs a relational database that every team member can run on any laptop.
- **Solution:** Use SQLite, one file (`db/women_wellbeing.db`).
- **Reasoning:** No server or installation, supports foreign keys and constraints, and is fine for this data size. PostgreSQL would be better for many simultaneous users, but that is not needed here.

## ADR-2: Python standard-library ETL
- **Problem:** Content arrives as CSV files with errors (missing values, duplicates, bad dates).
- **Solution:** A Python script: Extract, Transform (clean and validate), Load, Output. Bad rows go to `errors.csv` instead of stopping the run.
- **Reasoning:** No packages means nothing to install or scan, and rejected rows stay visible and explainable.

## ADR-3: Rule-based assistant instead of an AI model
- **Problem:** The assistant must work without an API key, cost, or sending user questions to a third party.
- **Solution:** Keyword matching, with the keywords and answers coming from `faq.csv`.
- **Reasoning:** Predictable, safe answers (important for safety topics), free, and testable. Trade-off: it only understands the keywords it knows.

## ADR-4: Contacts in localStorage, no backend
- **Problem:** Trusted contacts are private data.
- **Solution:** Store them only in the user's browser; the SOS is sent via the phone's own SMS.
- **Reasoning:** Nothing leaves the device, so there is nothing to leak. Trade-off: contacts do not sync between devices.
