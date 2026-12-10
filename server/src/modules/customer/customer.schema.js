const { z } = require("zod");
const { pagination } = require("../../utils/query");

// nomor HP Indonesia: diawali 08, total 10-14 digit
const phone = z.string().trim().regex(/^08\d{8,11}$/, "Nomor telepon harus diawali 08 (10-14 digit)");
const optionalPhone = z.preprocess((v) => (v === "" || v == null ? undefined : v), phone.optional());

const updateProfileSchema = z.object({
  name: z.string().trim().min(2, "Nama minimal 2 karakter").max(60, "Nama maksimal 60 karakter").optional(),
  phone: optionalPhone,
});

const changePasswordSchema = z
  .object({
    oldPassword: z.string().min(1, "Password lama wajib diisi"),
    newPassword: z.string().min(8, "Password baru minimal 8 karakter").max(72, "Password maksimal 72 karakter"),
  })
  .refine((d) => d.oldPassword !== d.newPassword, {
    message: "Password baru harus berbeda dari password lama",
    path: ["newPassword"],
  });

const favoriteListQuerySchema = z.object({ ...pagination });

module.exports = { updateProfileSchema, changePasswordSchema, favoriteListQuerySchema };
