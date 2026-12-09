const { z } = require("zod");

const nonEmpty = { message: "Minimal satu field harus diisi" };

const menuFields = {
  name: z.string().trim().min(2, "Nama menu minimal 2 karakter").max(100, "Nama menu maksimal 100 karakter"),
  description: z.string().trim().max(500, "Deskripsi maksimal 500 karakter").nullable(),
  price: z
    .number("Harga harus berupa angka")
    .int("Harga harus bilangan bulat")
    .min(1, "Harga harus lebih dari 0")
    .max(10_000_000, "Harga maksimal 10.000.000"),
  categoryId: z.number().int().positive().nullable(),
  isAvailable: z.boolean(),
};

const createMenuSchema = z.object({
  name: menuFields.name,
  price: menuFields.price,
  description: menuFields.description.optional(),
  categoryId: menuFields.categoryId.optional(),
  isAvailable: menuFields.isAvailable.optional(),
});

const updateMenuSchema = z.object(menuFields).partial().refine((d) => Object.keys(d).length > 0, nonEmpty);

const listMenusQuerySchema = z.object({
  categoryId: z.coerce.number().int().positive().optional(),
  search: z.string().trim().optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
});

const createVariantSchema = z.object({
  name: z.string().trim().min(1, "Nama variasi wajib diisi").max(50, "Nama variasi maksimal 50 karakter"),
  extraPrice: z
    .number("Harga tambahan harus berupa angka")
    .int("Harga tambahan harus bilangan bulat")
    .min(0, "Harga tambahan minimal 0")
    .max(1_000_000, "Harga tambahan maksimal 1.000.000")
    .optional(),
  isAvailable: z.boolean().optional(),
});

const updateVariantSchema = createVariantSchema.partial().refine((d) => Object.keys(d).length > 0, nonEmpty);

module.exports = {
  createMenuSchema,
  updateMenuSchema,
  listMenusQuerySchema,
  createVariantSchema,
  updateVariantSchema,
};