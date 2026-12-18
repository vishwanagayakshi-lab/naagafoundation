-- ============================================================
-- NAAGA FOUNDATION — Core Schema
-- Ported from bhavanisakthipeetam's prasna/events/devotee backend,
-- scoped to: devotees (contacts), events, event registrations
-- (Satsang gatherings), payments, and the Athmeeya Darsanam private
-- consultation flow (prasna_* tables, kept under their original
-- names to minimize porting risk against the admin code being
-- adapted from the same source).
-- Left out on purpose (peetam-specific, out of scope here):
-- remedies/remedy_recommendations/remedy_completions, tripti_*,
-- ayurveda_bookings, _private_consultations_legacy, email_templates.
-- ============================================================

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ============================================================
-- PROFILES (admin accounts — extends Supabase auth.users)
-- ============================================================
CREATE TABLE profiles (
  id           UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  email        TEXT NOT NULL,
  display_name TEXT,
  role         TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('admin', 'user')),
  is_active    BOOLEAN NOT NULL DEFAULT TRUE,
  created_at   TIMESTAMPTZ DEFAULT NOW(),
  CONSTRAINT profiles_pkey PRIMARY KEY (id)
);

-- ============================================================
-- CONTACTS (devotees)
-- ============================================================
CREATE TABLE contacts (
  id                  UUID NOT NULL DEFAULT gen_random_uuid(),
  full_name           TEXT NOT NULL,
  email               TEXT UNIQUE,
  phone               TEXT,
  city                TEXT,
  state               TEXT,
  country             TEXT DEFAULT 'IN',
  nakshatra           TEXT,
  preferred_language  TEXT DEFAULT 'English',
  notes               TEXT,
  created_at          TIMESTAMPTZ DEFAULT NOW(),
  updated_at          TIMESTAMPTZ DEFAULT NOW(),
  deleted_at          TIMESTAMPTZ,
  CONSTRAINT contacts_pkey PRIMARY KEY (id)
);

CREATE TABLE contact_messages (
  id         UUID NOT NULL DEFAULT gen_random_uuid(),
  name       TEXT NOT NULL,
  email      TEXT NOT NULL,
  phone      TEXT,
  topic      TEXT DEFAULT 'General',
  message    TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  CONSTRAINT contact_messages_pkey PRIMARY KEY (id)
);

-- ============================================================
-- EVENTS (Satsang gatherings, and any scheduled Athmeeya Darsanam
-- consultation windows)
-- ============================================================
CREATE TABLE events (
  id                 UUID NOT NULL DEFAULT gen_random_uuid(),
  name               TEXT NOT NULL,
  description        TEXT,
  event_date         DATE,
  event_time         TEXT DEFAULT '09:00',
  capacity           INTEGER,
  dakshina_paise     INTEGER DEFAULT 0,
  location           TEXT,
  location_address   TEXT,
  location_map_url   TEXT,
  currency           TEXT DEFAULT 'INR',
  is_active          BOOLEAN DEFAULT TRUE,
  category           TEXT DEFAULT 'general',
  event_end_date     DATE,
  event_end_time     TEXT,
  in_person          BOOLEAN DEFAULT TRUE,
  online             BOOLEAN DEFAULT FALSE,
  created_at         TIMESTAMPTZ DEFAULT NOW(),
  CONSTRAINT events_pkey PRIMARY KEY (id)
);

CREATE TABLE event_registrations (
  id               UUID NOT NULL DEFAULT gen_random_uuid(),
  event_id         UUID,
  event_name       TEXT NOT NULL DEFAULT 'Satsang',
  name             TEXT NOT NULL,
  email            TEXT NOT NULL,
  phone            TEXT,
  attendee_count   INTEGER,
  attendance_mode  TEXT DEFAULT 'in_person',
  amount_paise     INTEGER,
  payment_id       TEXT UNIQUE,
  status           TEXT DEFAULT 'confirmed',
  contact_id       UUID,
  registered_at    TIMESTAMPTZ DEFAULT NOW(),
  deleted_at       TIMESTAMPTZ,
  CONSTRAINT event_registrations_pkey PRIMARY KEY (id),
  CONSTRAINT event_registrations_event_id_fkey FOREIGN KEY (event_id) REFERENCES events(id),
  CONSTRAINT event_registrations_contact_id_fkey FOREIGN KEY (contact_id) REFERENCES contacts(id)
);

-- ============================================================
-- PAYMENTS (shared by prasna applications and event registrations
-- via source_type/source_id)
-- ============================================================
CREATE TABLE payments (
  id                UUID NOT NULL DEFAULT gen_random_uuid(),
  contact_id        UUID,
  source_type       TEXT NOT NULL,
  source_id         TEXT,
  amount_paise      INTEGER NOT NULL DEFAULT 0,
  currency          TEXT DEFAULT 'INR',
  payment_status    TEXT NOT NULL DEFAULT 'unpaid',
  payment_method    TEXT DEFAULT 'online',
  payment_link      TEXT,
  payment_link_id   TEXT UNIQUE,
  payment_id        TEXT,
  receipt_no        TEXT,
  receipt_sent_at   TIMESTAMPTZ,
  created_at        TIMESTAMPTZ DEFAULT NOW(),
  CONSTRAINT payments_pkey PRIMARY KEY (id),
  CONSTRAINT payments_contact_id_fkey FOREIGN KEY (contact_id) REFERENCES contacts(id)
);

CREATE TABLE receipt_counter (
  id       INTEGER NOT NULL DEFAULT 1,
  last_seq INTEGER NOT NULL DEFAULT 0,
  CONSTRAINT receipt_counter_pkey PRIMARY KEY (id)
);
INSERT INTO receipt_counter (id, last_seq) VALUES (1, 0);

-- Atomically claims the next receipt sequence number (used to build
-- "NF-YYYYMMDD-###" receipt numbers) — the UPDATE...RETURNING is what makes
-- two concurrent receipts never collide on the same number.
CREATE OR REPLACE FUNCTION increment_receipt_counter()
RETURNS INTEGER
LANGUAGE plpgsql
AS $$
DECLARE
  new_seq INTEGER;
BEGIN
  UPDATE receipt_counter SET last_seq = last_seq + 1 WHERE id = 1
  RETURNING last_seq INTO new_seq;
  RETURN new_seq;
END;
$$;

-- ============================================================
-- ATHMEEYA DARSANAM — private one-question consultation with
-- Ambotti Thampuran (table names kept as "prasna_*" from the
-- source backend; the product is presented to devotees as
-- "Athmeeya Darsanam" at the UI layer only, to keep the admin
-- workflow code portable as-is).
-- ============================================================
CREATE SEQUENCE prasna_applications_id_seq;

CREATE TABLE prasna_applications (
  id                              BIGINT NOT NULL DEFAULT nextval('prasna_applications_id_seq'),
  contact_id                      UUID NOT NULL,
  event_id                        UUID,
  status                          TEXT NOT NULL DEFAULT 'pending',
  question_summary                TEXT,
  preferred_date                  DATE,
  preferred_dates                 TEXT,
  preferred_slot                  TEXT,
  confirmed_date                  DATE,
  confirmed_slot                  TEXT,
  agreed_terms                    BOOLEAN DEFAULT FALSE,
  agreed_nature_of_reading        BOOLEAN DEFAULT FALSE,
  agreed_arrival_time             BOOLEAN DEFAULT FALSE,
  practitioner_notes              TEXT,
  photo_url                       TEXT,
  payment_requested_at            TIMESTAMPTZ,
  payment_screenshot_url          TEXT,
  payment_screenshot_uploaded_at  TIMESTAMPTZ,
  participants_token              UUID DEFAULT gen_random_uuid(),
  created_at                      TIMESTAMPTZ DEFAULT NOW(),
  CONSTRAINT prasna_applications_pkey PRIMARY KEY (id),
  CONSTRAINT prasna_applications_contact_id_fkey FOREIGN KEY (contact_id) REFERENCES contacts(id),
  CONSTRAINT prasna_applications_event_id_fkey FOREIGN KEY (event_id) REFERENCES events(id)
);

ALTER SEQUENCE prasna_applications_id_seq OWNED BY prasna_applications.id;

CREATE TABLE prasna_event_days (
  id              UUID NOT NULL DEFAULT gen_random_uuid(),
  event_id        UUID NOT NULL,
  session_date    DATE NOT NULL,
  offered_slot_am TEXT,
  offered_slot_pm TEXT,
  start_time      TEXT,
  end_time        TEXT,
  CONSTRAINT prasna_event_days_pkey PRIMARY KEY (id),
  CONSTRAINT prasna_event_days_event_id_fkey FOREIGN KEY (event_id) REFERENCES events(id)
);

CREATE TABLE prasna_participants (
  id                       UUID NOT NULL DEFAULT gen_random_uuid(),
  prasna_application_id    BIGINT NOT NULL,
  contact_id               UUID,
  full_name                TEXT NOT NULL,
  relation                 TEXT NOT NULL DEFAULT 'self',
  nakshatra                TEXT,
  is_primary               BOOLEAN NOT NULL DEFAULT FALSE,
  created_at               TIMESTAMPTZ DEFAULT NOW(),
  CONSTRAINT prasna_participants_pkey PRIMARY KEY (id),
  CONSTRAINT prasna_participants_prasna_application_id_fkey FOREIGN KEY (prasna_application_id) REFERENCES prasna_applications(id),
  CONSTRAINT prasna_participants_contact_id_fkey FOREIGN KEY (contact_id) REFERENCES contacts(id)
);

-- ============================================================
-- INDEXES
-- ============================================================
CREATE INDEX idx_contacts_email ON contacts(email);
CREATE INDEX idx_event_registrations_event_id ON event_registrations(event_id);
CREATE INDEX idx_prasna_applications_contact_id ON prasna_applications(contact_id);
CREATE INDEX idx_prasna_applications_status ON prasna_applications(status);
CREATE INDEX idx_prasna_participants_application_id ON prasna_participants(prasna_application_id);
CREATE INDEX idx_payments_source ON payments(source_type, source_id);

-- ============================================================
-- updated_at TRIGGERS
-- ============================================================
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN NEW.updated_at = NOW(); RETURN NEW; END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_contacts_updated_at BEFORE UPDATE ON contacts FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ============================================================
-- ROW LEVEL SECURITY
-- All writes from the app go through the service-role client
-- (bypasses RLS) — these policies only govern direct anon-key
-- reads, e.g. the logged-in admin dashboard's own client.
-- ============================================================
ALTER TABLE profiles             ENABLE ROW LEVEL SECURITY;
ALTER TABLE contacts             ENABLE ROW LEVEL SECURITY;
ALTER TABLE contact_messages     ENABLE ROW LEVEL SECURITY;
ALTER TABLE events                ENABLE ROW LEVEL SECURITY;
ALTER TABLE event_registrations  ENABLE ROW LEVEL SECURITY;
ALTER TABLE payments             ENABLE ROW LEVEL SECURITY;
ALTER TABLE prasna_applications  ENABLE ROW LEVEL SECURITY;
ALTER TABLE prasna_event_days    ENABLE ROW LEVEL SECURITY;
ALTER TABLE prasna_participants  ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION is_admin()
RETURNS BOOLEAN AS $$
  SELECT EXISTS (
    SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin' AND is_active = TRUE
  );
$$ LANGUAGE sql SECURITY DEFINER STABLE;

CREATE POLICY "Users view own profile"   ON profiles FOR SELECT USING (id = auth.uid() OR is_admin());
CREATE POLICY "Admin manage profiles"    ON profiles FOR ALL USING (is_admin());

CREATE POLICY "Admin manage contacts"          ON contacts FOR ALL USING (is_admin());
CREATE POLICY "Admin manage contact_messages"  ON contact_messages FOR ALL USING (is_admin());

CREATE POLICY "Public read active events" ON events FOR SELECT USING (is_active = TRUE OR is_admin());
CREATE POLICY "Admin manage events"       ON events FOR ALL USING (is_admin());

CREATE POLICY "Admin manage registrations" ON event_registrations FOR ALL USING (is_admin());
CREATE POLICY "Admin manage payments"      ON payments FOR ALL USING (is_admin());
CREATE POLICY "Admin manage prasna_applications" ON prasna_applications FOR ALL USING (is_admin());
CREATE POLICY "Admin manage prasna_event_days"   ON prasna_event_days FOR ALL USING (is_admin());
CREATE POLICY "Admin manage prasna_participants" ON prasna_participants FOR ALL USING (is_admin());

-- ============================================================
-- NEW ADMIN USER TRIGGER: auto-create a profile row when an
-- auth.users row is created via the Supabase dashboard/CLI
-- (first admins are provisioned this way, then promoted to
-- role = 'admin' manually).
-- ============================================================
CREATE OR REPLACE FUNCTION handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, email) VALUES (NEW.id, NEW.email);
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;
-- search_path is pinned explicitly because Supabase's auth service (GoTrue)
-- fires this trigger from a role whose default search_path excludes
-- "public" — without this, "profiles" fails to resolve and user signup
-- errors with a generic "Database error creating new user".

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION handle_new_user();
