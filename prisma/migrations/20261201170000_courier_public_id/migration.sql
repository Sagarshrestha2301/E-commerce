-- Add an opaque public identifier for courier API references.
ALTER TABLE "couriers" ADD COLUMN "public_id" UUID NOT NULL DEFAULT gen_random_uuid();
CREATE UNIQUE INDEX "couriers_public_id_key" ON "couriers"("public_id");
