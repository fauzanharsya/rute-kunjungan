-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateTable
CREATE TABLE "user_profiles" (
    "id" UUID NOT NULL,
    "full_name" VARCHAR(120) NOT NULL,
    "email" VARCHAR(255) NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "user_profiles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "customers" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "address" VARCHAR(500) NOT NULL,
    "phone" VARCHAR(50),
    "notes" VARCHAR(1000),
    "latitude" DECIMAL(10,8) NOT NULL,
    "longitude" DECIMAL(11,8) NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "customers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "saved_addresses" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "label" VARCHAR(120) NOT NULL,
    "category" VARCHAR(50),
    "address" VARCHAR(500) NOT NULL,
    "latitude" DECIMAL(10,8) NOT NULL,
    "longitude" DECIMAL(11,8) NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "saved_addresses_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "vehicle_fuel_settings" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "fuel_consumption_km_per_liter" DECIMAL(6,2) NOT NULL,
    "fuel_price_per_liter" DECIMAL(12,2) NOT NULL,
    "fuel_type" VARCHAR(50),
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "vehicle_fuel_settings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "route_plans" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "start_label" VARCHAR(120) NOT NULL,
    "start_address" VARCHAR(500) NOT NULL,
    "start_latitude" DECIMAL(10,8) NOT NULL,
    "start_longitude" DECIMAL(11,8) NOT NULL,
    "end_label" VARCHAR(120) NOT NULL,
    "end_address" VARCHAR(500) NOT NULL,
    "end_latitude" DECIMAL(10,8) NOT NULL,
    "end_longitude" DECIMAL(11,8) NOT NULL,
    "total_distance_meters" DECIMAL(12,2) NOT NULL,
    "total_duration_seconds" DECIMAL(12,2) NOT NULL,
    "estimated_fuel_liters" DECIMAL(12,3) NOT NULL,
    "estimated_fuel_cost" DECIMAL(14,2) NOT NULL,
    "fuel_consumption_km_per_liter_snapshot" DECIMAL(6,2) NOT NULL,
    "fuel_price_per_liter_snapshot" DECIMAL(12,2) NOT NULL,
    "status" VARCHAR(50) NOT NULL,

    CONSTRAINT "route_plans_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "route_stop_snapshots" (
    "id" UUID NOT NULL,
    "route_plan_id" UUID NOT NULL,
    "order_index" INTEGER NOT NULL,
    "stop_type" VARCHAR(20) NOT NULL,
    "customer_id" UUID,
    "name_snapshot" VARCHAR(120) NOT NULL,
    "address_snapshot" VARCHAR(500) NOT NULL,
    "latitude" DECIMAL(10,8) NOT NULL,
    "longitude" DECIMAL(11,8) NOT NULL,
    "segment_distance_meters" DECIMAL(12,2),
    "segment_duration_seconds" DECIMAL(12,2),

    CONSTRAINT "route_stop_snapshots_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "customers_user_id_idx" ON "customers"("user_id");

-- CreateIndex
CREATE INDEX "customers_name_idx" ON "customers"("name");

-- CreateIndex
CREATE INDEX "customers_address_idx" ON "customers"("address");

-- CreateIndex
CREATE INDEX "saved_addresses_user_id_idx" ON "saved_addresses"("user_id");

-- CreateIndex
CREATE INDEX "saved_addresses_label_idx" ON "saved_addresses"("label");

-- CreateIndex
CREATE UNIQUE INDEX "vehicle_fuel_settings_user_id_key" ON "vehicle_fuel_settings"("user_id");

-- CreateIndex
CREATE INDEX "route_plans_user_id_created_at_idx" ON "route_plans"("user_id", "created_at");

-- CreateIndex
CREATE INDEX "route_stop_snapshots_route_plan_id_order_index_idx" ON "route_stop_snapshots"("route_plan_id", "order_index");

-- AddForeignKey
ALTER TABLE "customers" ADD CONSTRAINT "customers_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "saved_addresses" ADD CONSTRAINT "saved_addresses_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vehicle_fuel_settings" ADD CONSTRAINT "vehicle_fuel_settings_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "route_plans" ADD CONSTRAINT "route_plans_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "route_stop_snapshots" ADD CONSTRAINT "route_stop_snapshots_route_plan_id_fkey" FOREIGN KEY ("route_plan_id") REFERENCES "route_plans"("id") ON DELETE CASCADE ON UPDATE CASCADE;
