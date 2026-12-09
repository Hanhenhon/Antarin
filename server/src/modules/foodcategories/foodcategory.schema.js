const { z } = require("zod");

const createFoodCategorySchema = z.object({
  name: z.string().trim().min(2, "Nama kategori minimal 2 karakter").max(50, "Nama kategori maksimal 50 karakter"),
  sortOrder: z.number().int().min(0, "Urutan minimal 0").optional(),
});

const updateFoodCategorySchema = createFoodCategorySchema
  .partial()
  .refine((d) => Object.keys(d).length > 0, { message: "Minimal satu field harus diisi" });

module.exports = { createFoodCategorySchema, updateFoodCategorySchema };