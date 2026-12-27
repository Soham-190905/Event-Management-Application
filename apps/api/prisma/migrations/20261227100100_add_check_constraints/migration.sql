ALTER TABLE users ADD
  CONSTRAINT chk_users_role CHECK (role IN ('ORGANIZER','PARTICIPANT'));

ALTER TABLE events ADD
  CONSTRAINT chk_events_category CHECK (category IN
    ('CONFERENCE','WORKSHOP','MEETUP','WEBINAR','HACKATHON','SEMINAR','SOCIAL','OTHER')),
  CONSTRAINT chk_events_capacity_range  CHECK (capacity BETWEEN 1 AND 100000),
  CONSTRAINT chk_events_end_after_start CHECK (end_at > start_at),
  CONSTRAINT chk_events_seat_counters   CHECK (approved_count >= 0 AND pending_count >= 0
                                               AND approved_count <= capacity);

ALTER TABLE registrations ADD
  CONSTRAINT chk_registrations_status CHECK (status IN ('PENDING','APPROVED','REJECTED','CANCELLED')),
  CONSTRAINT chk_registrations_cancel_reason CHECK (cancel_reason IN ('BY_PARTICIPANT','BY_ORGANIZER','EVENT_CANCELLED')),
  CONSTRAINT chk_registrations_referral_source CHECK (referral_source IN
    ('SOCIAL_MEDIA','FRIEND_COLLEAGUE','EMAIL','WEBSITE','COLLEGE_COMPANY','OTHER')),
  CONSTRAINT chk_registrations_state CHECK (
    (status IN ('PENDING','APPROVED') AND cancelled_at IS NULL AND cancel_reason IS NULL AND rejection_reason IS NULL) OR
    (status = 'REJECTED'  AND decided_at IS NOT NULL AND rejection_reason IS NOT NULL AND cancelled_at IS NULL) OR
    (status = 'CANCELLED' AND cancelled_at IS NOT NULL AND cancel_reason IS NOT NULL)
  ),
  CONSTRAINT chk_registrations_approved_decided CHECK (status <> 'APPROVED' OR decided_at IS NOT NULL),
  CONSTRAINT chk_registrations_consent CHECK (consent_accepted = 1);

ALTER TABLE email_outbox ADD
  CONSTRAINT chk_email_outbox_type CHECK (type IN
    ('REGISTRATION_RECEIVED','NEW_REGISTRATION_REQUEST','REGISTRATION_CONFIRMED','REGISTRATION_APPROVED',
     'REGISTRATION_REJECTED','REGISTRATION_CANCELLED','EVENT_CANCELLED','EVENT_UPDATED','EVENT_REMINDER')),
  CONSTRAINT chk_email_outbox_status CHECK (status IN ('PENDING','SENDING','SENT','FAILED','SKIPPED')),
  CONSTRAINT chk_email_outbox_payload CHECK (ISJSON(payload) = 1),
  CONSTRAINT chk_email_outbox_attempts CHECK (attempts >= 0);

-- A plain UNIQUE constraint allows only one NULL in SQL Server; most emails have no dedupe key.
ALTER TABLE email_outbox DROP CONSTRAINT email_outbox_dedupe_key_key;
CREATE UNIQUE INDEX email_outbox_dedupe_key_key ON email_outbox (dedupe_key) WHERE dedupe_key IS NOT NULL;
