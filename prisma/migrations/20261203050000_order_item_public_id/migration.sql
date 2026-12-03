-- Customer-facing APIs (returns, reviews) validate a UUID order-item id, but
-- order items only had a sequential internal id. Give each item a public id.
ALTER TABLE "order_items"
  ADD COLUMN "public_id" UUID NOT NULL DEFAULT gen_random_uuid();

CREATE UNIQUE INDEX "order_items_public_id_key" ON "order_items"("public_id");
