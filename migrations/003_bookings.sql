CREATE TABLE bookings (
  id                INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id           INTEGER NOT NULL REFERENCES users (id),
  event_id          INTEGER NOT NULL REFERENCES events (id),
  tickets           INTEGER NOT NULL CHECK (tickets >= 1),
  unit_price_minor  INTEGER NOT NULL CHECK (unit_price_minor >= 0),
  total_price_minor INTEGER NOT NULL CHECK (total_price_minor >= 0),
  status            TEXT NOT NULL CHECK (status IN ('confirmed', 'cancelled')),
  booked_at         TEXT NOT NULL,
  cancelled_at      TEXT
);

CREATE INDEX bookings_by_user ON bookings (user_id, booked_at);
