const { z } = require("zod");

const fields = {
  label: z.string().trim().min(1, "Label wajib diisi").max(30, "Label maksimal 30 karakter"),
  recipientName: z.string().trim().min(2, "Nama penerima minimal 2 karakter").max(100, "Nama penerima maksimal 100 karakter"),
  phone: z.string().trim().min(8, "Nomor telepon minimal 8 digit").max(20, "Nomor telepon maksimal 20 karakter"),
  fullAddress: z.string().trim().min(5, "Alamat minimal 5 karakter").max(300, "Alamat maksimal 300 karakter"),
  city: z.string().trim().min(1, "Kota tidak boleh kosong").max(100, "Kota maksimal 100 karakter").nullable(),
  note: z.string().trim().max(200, "Catatan maksimal 200 karakter").nullable(),
  latitude: z
    .number("Latitude harus berupa angka")
    .min(-90, "Latitude harus antara -90 dan 90")
    .max(90, "Latitude harus antara -90 dan 90"),
  longitude: z
    .number("Longitude harus berupa angka")
    .min(-180, "Longitude harus antara -180 dan 180")
    .max(180, "Longitude harus antara -180 dan 180"),
};

const createAddressSchema = z.object({
  label: fields.label,
  recipientName: fields.recipientName,
  phone: fields.phone,
  fullAddress: fields.fullAddress,
  latitude: fields.latitude,
  longitude: fields.longitude,
  city: fields.city.optional(),
  note: fields.note.optional(),
  isDefault: z.boolean("isDefault harus true/false").optional(),
});

// alamat utama diganti lewat endpoint khusus (PUT /:id/default), bukan di sini
const updateAddressSchema = z
  .object(fields)
  .partial()
  .refine((d) => Object.keys(d).length > 0, { message: "Minimal satu field harus diisi" });

module.exports = { createAddressSchema, updateAddressSchema };