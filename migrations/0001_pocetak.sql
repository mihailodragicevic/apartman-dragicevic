-- Rezervacije sa sajta
CREATE TABLE bookings (
  id TEXT PRIMARY KEY,
  status TEXT NOT NULL CHECK (status IN ('ceka','potvrdjeno','odbijeno','otkazano','isteklo')),
  arrival TEXT NOT NULL,
  departure TEXT NOT NULL,
  guests INTEGER NOT NULL CHECK (guests BETWEEN 1 AND 4),
  price INTEGER NOT NULL,
  name TEXT NOT NULL,
  phone TEXT NOT NULL,
  email TEXT NOT NULL,
  lang TEXT NOT NULL DEFAULT 'sr',
  guest_key TEXT NOT NULL UNIQUE,
  host_key TEXT NOT NULL UNIQUE,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,
  decided_at INTEGER
);
CREATE INDEX bookings_status ON bookings (status, expires_at);
CREATE INDEX bookings_arrival ON bookings (arrival);

-- Jedna noć može da postoji samo jednom: baza sama sprečava duplu rezervaciju
CREATE TABLE nights (
  date TEXT PRIMARY KEY,
  kind TEXT NOT NULL,
  booking_id TEXT REFERENCES bookings (id)
);
CREATE INDEX nights_booking ON nights (booking_id);

-- Zauzete noći pročitane sa Booking-a i Airbnb-a
CREATE TABLE external_nights (
  date TEXT NOT NULL,
  source TEXT NOT NULL,
  stay TEXT NOT NULL,
  PRIMARY KEY (date, source)
);

CREATE TABLE calendars (
  source TEXT PRIMARY KEY,
  url TEXT NOT NULL,
  ok_at INTEGER,
  tried_at INTEGER,
  error TEXT
);

-- Emailovi čekaju ovde dok ne odu, pa se nijedan ne izgubi
CREATE TABLE outbox (
  id TEXT PRIMARY KEY,
  recipient TEXT NOT NULL,
  subject TEXT NOT NULL,
  html TEXT NOT NULL,
  body TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'ceka',
  tries INTEGER NOT NULL DEFAULT 0,
  next_at INTEGER NOT NULL,
  error TEXT,
  created_at INTEGER NOT NULL
);
CREATE INDEX outbox_status ON outbox (status, next_at);

-- Prijava domaćina u panel (bez lozinke, linkom sa emaila)
CREATE TABLE sessions (
  key TEXT PRIMARY KEY,
  kind TEXT NOT NULL,
  expires_at INTEGER NOT NULL
);

CREATE TABLE limits (
  key TEXT PRIMARY KEY,
  n INTEGER NOT NULL,
  reset_at INTEGER NOT NULL
);
