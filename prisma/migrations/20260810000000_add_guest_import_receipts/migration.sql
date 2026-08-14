ALTER TABLE "route_plans" ADD COLUMN "google_maps_segments" JSONB;

CREATE TABLE "guest_import_receipts" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "guest_id" VARCHAR(128) NOT NULL,
    "fingerprint" CHAR(64) NOT NULL,
    "result" JSONB NOT NULL,
    "imported_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "guest_import_receipts_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "guest_import_receipts_user_id_guest_id_key" ON "guest_import_receipts"("user_id", "guest_id");

ALTER TABLE "guest_import_receipts" ADD CONSTRAINT "guest_import_receipts_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;
