-- AlterTable
ALTER TABLE "restaurants" ADD COLUMN     "city" TEXT,
ADD COLUMN     "latitude" DOUBLE PRECISION,
ADD COLUMN     "longitude" DOUBLE PRECISION;

-- CreateTable
CREATE TABLE "food_categories" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "food_categories_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "restaurant_food_categories" (
    "restaurant_id" INTEGER NOT NULL,
    "food_category_id" INTEGER NOT NULL,

    CONSTRAINT "restaurant_food_categories_pkey" PRIMARY KEY ("restaurant_id","food_category_id")
);

-- CreateIndex
CREATE UNIQUE INDEX "food_categories_name_key" ON "food_categories"("name");

-- CreateIndex
CREATE INDEX "restaurant_food_categories_food_category_id_idx" ON "restaurant_food_categories"("food_category_id");

-- AddForeignKey
ALTER TABLE "restaurant_food_categories" ADD CONSTRAINT "restaurant_food_categories_restaurant_id_fkey" FOREIGN KEY ("restaurant_id") REFERENCES "restaurants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "restaurant_food_categories" ADD CONSTRAINT "restaurant_food_categories_food_category_id_fkey" FOREIGN KEY ("food_category_id") REFERENCES "food_categories"("id") ON DELETE CASCADE ON UPDATE CASCADE;
