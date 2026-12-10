const { z } = require("zod");

const quantity = z
  .number("Jumlah harus berupa angka")
  .int("Jumlah harus bilangan bulat")
  .min(1, "Jumlah minimal 1")
  .max(50, "Jumlah maksimal 50");

const note = z.string().trim().max(200, "Catatan maksimal 200 karakter").nullable();

const addItemSchema = z.object({
  menuId: z.number("menuId harus berupa angka").int("menuId tidak valid").positive("menuId tidak valid"),
  variantId: z.number("variantId harus berupa angka").int("variantId tidak valid").positive("variantId tidak valid").nullable().optional(),
  quantity: quantity.default(1),
  note: note.optional(),
  // true = customer sudah setuju ngosongin keranjang restoran lama
  replaceCart: z.boolean("replaceCart harus true/false").optional(),
});

const updateItemSchema = z
  .object({ quantity, note })
  .partial()
  .refine((d) => Object.keys(d).length > 0, { message: "Minimal satu field harus diisi" });

module.exports = { addItemSchema, updateItemSchema, MAX_QUANTITY: 50 };