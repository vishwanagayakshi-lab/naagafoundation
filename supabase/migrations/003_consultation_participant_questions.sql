-- ============================================================
-- Private Consultation is one registrant attending one session,
-- who may bring a question concerning themselves and up to 3
-- immediate family members (self, father, mother, son, daughter,
-- brother, sister) — not a group of up to 4 separate attendees
-- each with their own question. Each named person needs their
-- own question recorded, which prasna_participants didn't carry.
--
-- relation values are enforced at the application layer (see
-- src/pages/api/admin/private-consultation-participants/create.ts
-- and src/pages/api/private-consultation-submit.ts), not via a
-- DB CHECK constraint, matching this schema's existing convention.
-- Allowed values: 'self', 'father', 'mother', 'son', 'daughter',
-- 'brother', 'sister'.
-- ============================================================

ALTER TABLE prasna_participants ADD COLUMN question TEXT;
