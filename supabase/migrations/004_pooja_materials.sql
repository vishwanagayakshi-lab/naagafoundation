-- ============================================================
-- POOJA MATERIALS — admin edits to the materials library
-- The starting list lives in src/data/poojaMaterials.ts.
-- A row here replaces the built-in item with the same id; any other
-- ids are items added from /admin/materials. Safe to run again.
-- ============================================================
CREATE TABLE IF NOT EXISTS pooja_materials (
  id          INTEGER PRIMARY KEY CHECK (id > 0),
  category    TEXT NOT NULL,
  unit        TEXT NOT NULL,
  combine     TEXT NOT NULL DEFAULT 'add' CHECK (combine IN ('add', 'share', 'person')),
  en          TEXT NOT NULL,
  ml          TEXT NOT NULL,
  tl          TEXT NOT NULL DEFAULT '',
  tip_en      TEXT,
  tip_ml      TEXT,
  photo_url   TEXT,             -- NULL = keep the built-in photo, if any
  check_note  TEXT,             -- internal: what is still to be confirmed
  is_active   BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE pooja_materials ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Admin manage pooja_materials" ON pooja_materials;
CREATE POLICY "Admin manage pooja_materials" ON pooja_materials FOR ALL USING (is_admin());

-- ============================================================
-- POOJA LISTS — which materials each pooja or homam needs
-- lines: [{ m: material id, qty, unit, noteEn, noteMl, check }]
-- Devotees see a list only once is_published is true.
-- ============================================================
CREATE TABLE IF NOT EXISTS pooja_lists (
  id            TEXT PRIMARY KEY,
  name_en       TEXT NOT NULL,
  name_ml       TEXT NOT NULL,
  lines         JSONB NOT NULL DEFAULT '[]',
  is_published  BOOLEAN NOT NULL DEFAULT FALSE,
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE pooja_lists ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Admin manage pooja_lists" ON pooja_lists;
CREATE POLICY "Admin manage pooja_lists" ON pooja_lists FOR ALL USING (is_admin());

-- ============================================================
-- POOJAS — admin edits to the Poojas & Homams page
-- The starting 18 live in src/data/poojas.ts. A row here replaces the
-- built-in pooja with the same id; other ids were added in /admin/poojas.
-- A pooja and its materials list share the same id.
-- ============================================================
CREATE TABLE IF NOT EXISTS poojas (
  id          TEXT PRIMARY KEY,
  group_id    TEXT NOT NULL,
  name_en     TEXT NOT NULL,
  name_ml     TEXT NOT NULL,
  desc_en     TEXT NOT NULL,
  desc_ml     TEXT NOT NULL,
  is_visible  BOOLEAN NOT NULL DEFAULT TRUE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE poojas ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Admin manage poojas" ON poojas;
CREATE POLICY "Admin manage poojas" ON poojas FOR ALL USING (is_admin());
