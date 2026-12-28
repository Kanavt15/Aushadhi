-- The whole database. Every statement can run again without harm.
CREATE EXTENSION IF NOT EXISTS vector;

CREATE TABLE IF NOT EXISTS sources (
  id            text PRIMARY KEY,          -- 'PMC6979308' or 'livertox-Turmeric'
  title         text NOT NULL,
  url           text NOT NULL,
  licence       text NOT NULL,             -- 'CC BY', 'CC0' or 'Public domain'
  year          int,
  citation      text NOT NULL DEFAULT '',
  evidence_type text NOT NULL,
  plant_ids     text[] NOT NULL,
  fetched_on    date NOT NULL
);

CREATE TABLE IF NOT EXISTS chunks (
  id            text PRIMARY KEY,          -- source id and position, e.g. 'PMC6979308#004'
  source_id     text NOT NULL REFERENCES sources (id) ON DELETE CASCADE,
  plant_ids     text[] NOT NULL,
  section       text NOT NULL,
  content       text NOT NULL,
  evidence_type text NOT NULL CHECK (evidence_type IN
    ('human_trial', 'systematic_review', 'case_report', 'animal_or_lab', 'traditional_use', 'review')),
  language      text NOT NULL DEFAULT 'en',
  content_hash  text NOT NULL,             -- text and model together, so only changed chunks are embedded again
  embedding     vector(1024) NOT NULL,
  -- The title and section count more than the body when keywords match.
  keywords      tsvector NOT NULL
);

CREATE INDEX IF NOT EXISTS chunks_keywords ON chunks USING gin (keywords);
CREATE INDEX IF NOT EXISTS chunks_plants   ON chunks USING gin (plant_ids);
CREATE INDEX IF NOT EXISTS chunks_source   ON chunks (source_id);
-- No index on the vectors: with some ten thousand chunks an exact scan takes milliseconds and never misses a match.
