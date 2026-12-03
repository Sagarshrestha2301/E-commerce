-- Reservation release reasons reuse the (up to 500 character) cancellation
-- reason, which overflowed the original VARCHAR(40) and rolled back the
-- cancellation transaction.
ALTER TABLE "stock_reservations"
  ALTER COLUMN "release_reason" TYPE VARCHAR(255);
