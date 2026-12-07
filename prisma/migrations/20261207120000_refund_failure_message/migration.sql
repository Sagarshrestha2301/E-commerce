-- A provider refund can fail after the refund row exists (Khalti rejecting the
-- call, provider outage, missing transaction reference). Store why, so the admin
-- refunds screen can show it and offer a retry without editing the reason text.
ALTER TABLE "refunds"
  ADD COLUMN "failure_message" VARCHAR(500);
