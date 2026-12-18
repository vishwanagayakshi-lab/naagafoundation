-- ============================================================
-- Additive fix discovered while porting the devotee-facing
-- Athmeeya Darsanam flow from bhavanisakthipeetam. Needed by code
-- in this migration's companion commit but missing from
-- 001_core_schema.sql (left untouched per the parent build's
-- convention of treating it as fixed).
--
-- Note: 001_core_schema.sql already defines increment_receipt_counter()
-- (added independently by the admin-panel port, for the same reason) —
-- not duplicated here.
-- ============================================================

-- Slot-locking race-condition guard for the Athmeeya Darsanam confirm step
-- (devotee picks a preferred_date/preferred_slot after approval). Mirrors
-- bhavanisakthipeetam's prasna_applications unique constraint: two
-- non-terminal applications for the same event can't lock the same
-- (date, slot) pair. Partial index excludes terminal statuses so a
-- rejected/cancelled/archived application never blocks a slot.
CREATE UNIQUE INDEX idx_prasna_applications_slot_unique
  ON prasna_applications (event_id, preferred_date, preferred_slot)
  WHERE status NOT IN ('rejected', 'cancelled', 'archived')
    AND preferred_date IS NOT NULL
    AND preferred_slot IS NOT NULL;
