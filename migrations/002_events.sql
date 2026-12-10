CREATE TABLE events (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  code            TEXT NOT NULL UNIQUE COLLATE NOCASE,
  name            TEXT NOT NULL,
  venue           TEXT NOT NULL,
  category        TEXT NOT NULL,
  starts_at       TEXT NOT NULL,
  price_minor     INTEGER NOT NULL CHECK (price_minor >= 0),
  available_seats INTEGER NOT NULL CHECK (available_seats >= 0),
  created_at      TEXT NOT NULL,
  updated_at      TEXT NOT NULL,
  deleted_at      TEXT
);

CREATE INDEX events_upcoming ON events (starts_at) WHERE deleted_at IS NULL;
