-- Women's Well-being: database schema (SQLite)
-- Created by etl/etl.py every time the pipeline runs.

PRAGMA foreign_keys = ON;

DROP TABLE IF EXISTS sos_events;
DROP TABLE IF EXISTS faq;
DROP TABLE IF EXISTS articles;
DROP TABLE IF EXISTS helplines;
DROP TABLE IF EXISTS countries;

-- One row per country the app supports.
CREATE TABLE countries (
  country_id       INTEGER PRIMARY KEY,
  name             TEXT NOT NULL UNIQUE,
  iso_code         TEXT NOT NULL UNIQUE,
  emergency_number TEXT NOT NULL
);

-- Support page and SOS page: helpline numbers per country.
CREATE TABLE helplines (
  helpline_id INTEGER PRIMARY KEY,
  country_id  INTEGER NOT NULL REFERENCES countries(country_id),
  name        TEXT NOT NULL,
  phone       TEXT NOT NULL,
  category    TEXT NOT NULL DEFAULT 'general',
  hours       TEXT NOT NULL DEFAULT 'Not stated',
  UNIQUE (country_id, phone)
);

-- Education, Self-Defence and Women's Health pages.
CREATE TABLE articles (
  article_id INTEGER PRIMARY KEY,
  module     TEXT NOT NULL CHECK (module IN ('education', 'self-defence', 'health')),
  title      TEXT NOT NULL,
  body       TEXT NOT NULL,
  UNIQUE (module, title)
);

-- AI Assistant: keyword list (separated by ;) and the prepared answer.
CREATE TABLE faq (
  faq_id   INTEGER PRIMARY KEY,
  keywords TEXT NOT NULL UNIQUE,
  answer   TEXT NOT NULL
);

-- Emergency SOS: anonymous usage log (no names, numbers or locations stored).
CREATE TABLE sos_events (
  event_id          INTEGER PRIMARY KEY,
  created_at        TEXT NOT NULL,
  contacts_notified INTEGER NOT NULL CHECK (contacts_notified >= 0),
  location_shared   INTEGER NOT NULL CHECK (location_shared IN (0, 1))
);

CREATE INDEX idx_helplines_country ON helplines(country_id);
CREATE INDEX idx_articles_module   ON articles(module);
CREATE INDEX idx_sos_created       ON sos_events(created_at);
