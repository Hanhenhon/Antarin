-- Drop the unique index on order_id only and add a composite unique index
DROP INDEX IF EXISTS "driver_order_assignments_order_id_key";

-- Add composite unique index to prevent duplicate assignments per driver per order
CREATE UNIQUE INDEX "driver_order_assignments_order_id_driver_id_key" ON "driver_order_assignments"("order_id", "driver_id");

-- Add refund_reason and refunded_by_id columns to the payments table
ALTER TABLE "payments" ADD COLUMN "refund_reason" TEXT;
ALTER TABLE "payments" ADD COLUMN "refunded_by_id" INTEGER;

-- AddForeignKey to reference the admin user who processed the refund
ALTER TABLE "payments" ADD CONSTRAINT "payments_refunded_by_id_fkey" FOREIGN KEY ("refunded_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;