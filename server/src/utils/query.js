const { z } = require("zod");

// "?x=" (kosong) dianggap gak diisi, bukan angka 0
const optionalNumber = (schema) => z.preprocess((v) => (v === "" ? undefined : v), schema.optional());

const pagination = {
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
};

// pencarian teks tanpa peduli huruf besar/kecil
const insensitive = (value) => ({ contains: value, mode: "insensitive" });

// restoran yang boleh tampil ke publik: sudah disetujui admin & akun pemiliknya aktif
const visibleRestaurant = { status: "APPROVED", owner: { isActive: true } };

module.exports = { optionalNumber, pagination, insensitive, visibleRestaurant };