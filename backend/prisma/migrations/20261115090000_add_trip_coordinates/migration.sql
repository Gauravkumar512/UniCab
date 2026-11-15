-- AlterTable
ALTER TABLE "trips"
ADD COLUMN "from_lat" DOUBLE PRECISION,
ADD COLUMN "from_lng" DOUBLE PRECISION,
ADD COLUMN "to_lat" DOUBLE PRECISION,
ADD COLUMN "to_lng" DOUBLE PRECISION;

-- CreateIndex
CREATE INDEX "trips_status_travel_at_idx" ON "trips"("status", "travel_at");
