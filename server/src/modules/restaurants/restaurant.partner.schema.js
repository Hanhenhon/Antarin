const { z } = require("zod");

const updateProfileSchema = z
  .object({
    name: z.string().trim().min(2, "Nama restoran minimal 2 karakter").max(100),
    description: z.string().trim().max(500, "Deskripsi maksimal 500 karakter"),
    address: z.string().trim().min(5, "Alamat minimal 5 karakter").max(255),
    phone: z.string().trim().min(8, "Nomor telepon minimal 8 digit").max(20),
  })
  .partial()
  .refine((d) => Object.keys(d).length > 0, { message: "Minimal satu field harus diisi" });

const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
const time = z.string().regex(TIME_RE, "Format jam harus HH:mm, contoh 08:00");

const hourSchema = z
  .object({
    day: z.number().int().min(0, "day 0-6 (0 = Minggu)").max(6, "day 0-6 (0 = Minggu)"),
    isClosed: z.boolean().default(false),
    open: time.optional(),
    close: time.optional(),
  })
  .superRefine((h, ctx) => {
    if (h.isClosed) return;

    if (!h.open || !h.close) {
      ctx.addIssue({ code: "custom", path: ["open"], message: "Jam buka dan tutup wajib diisi" });
    } else if (TIME_RE.test(h.open) && TIME_RE.test(h.close) && h.open >= h.close) {
      ctx.addIssue({ code: "custom", path: ["close"], message: "Jam tutup harus setelah jam buka" });
    }
  });

const setHoursSchema = z.object({
  hours: z
    .array(hourSchema)
    .min(1, "Minimal 1 hari")
    .max(7, "Maksimal 7 hari")
    .refine((arr) => new Set(arr.map((h) => h.day)).size === arr.length, {
      message: "Hari tidak boleh dobel",
    }),
});

module.exports = { updateProfileSchema, setHoursSchema };