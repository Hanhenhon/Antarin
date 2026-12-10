const { z } = require("zod");

const updateSettingsSchema = z
  .object({
    commissionPercent: z
      .number("Komisi harus berupa angka")
      .min(0, "Komisi minimal 0%")
      .max(100, "Komisi maksimal 100%"),
    serviceFee: z
      .number("Biaya layanan harus berupa angka")
      .int("Biaya layanan harus bilangan bulat")
      .min(0, "Biaya layanan minimal 0")
      .max(100_000, "Biaya layanan maksimal 100.000"),
    shippingRatePerKm: z
      .number("Tarif pengiriman harus berupa angka")
      .int("Tarif pengiriman harus bilangan bulat")
      .min(0, "Tarif pengiriman minimal 0")
      .max(100_000, "Tarif pengiriman maksimal 100.000 per km"),
    driverRatePerKm: z
      .number("Tarif driver harus berupa angka")
      .int("Tarif driver harus bilangan bulat")
      .min(0, "Tarif driver minimal 0")
      .max(100_000, "Tarif driver maksimal 100.000 per km"),
  })
  .partial()
  .refine((d) => Object.keys(d).length > 0, { message: "Minimal satu field harus diisi" });

module.exports = { updateSettingsSchema };