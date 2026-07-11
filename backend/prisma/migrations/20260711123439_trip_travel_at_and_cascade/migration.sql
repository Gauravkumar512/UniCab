/*
  Warnings:

  - You are about to drop the column `travel_date` on the `trips` table. All the data in the column will be lost.
  - You are about to drop the column `travel_time` on the `trips` table. All the data in the column will be lost.
  - A unique constraint covering the columns `[user_id,from_location,to_location,travel_at]` on the table `trips` will be added. If there are existing duplicate values, this will fail.
  - Added the required column `travel_at` to the `trips` table without a default value. This is not possible if the table is not empty.

*/
-- DropForeignKey
ALTER TABLE "connections" DROP CONSTRAINT "connections_requesting_user_id_fkey";

-- DropForeignKey
ALTER TABLE "connections" DROP CONSTRAINT "connections_trip_id_fkey";

-- DropForeignKey
ALTER TABLE "trips" DROP CONSTRAINT "trips_user_id_fkey";

-- DropIndex
DROP INDEX "trips_status_from_location_to_location_travel_date_travel_t_idx";

-- DropIndex
DROP INDEX "trips_user_id_from_location_to_location_travel_date_travel__key";

-- AlterTable
ALTER TABLE "trips" DROP COLUMN "travel_date",
DROP COLUMN "travel_time",
ADD COLUMN     "travel_at" TIMESTAMP(3) NOT NULL;

-- CreateIndex
CREATE INDEX "trips_status_from_location_to_location_travel_at_idx" ON "trips"("status", "from_location", "to_location", "travel_at");

-- CreateIndex
CREATE UNIQUE INDEX "trips_user_id_from_location_to_location_travel_at_key" ON "trips"("user_id", "from_location", "to_location", "travel_at");

-- AddForeignKey
ALTER TABLE "trips" ADD CONSTRAINT "trips_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "connections" ADD CONSTRAINT "connections_trip_id_fkey" FOREIGN KEY ("trip_id") REFERENCES "trips"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "connections" ADD CONSTRAINT "connections_requesting_user_id_fkey" FOREIGN KEY ("requesting_user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
