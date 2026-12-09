require("dotenv").config();
const bcrypt = require("bcryptjs");
const prisma = require("../src/config/db");

// kategori awal, nanti admin bisa tambah/ubah/hapus lewat API
const FOOD_CATEGORIES = [
  "Nasi",
  "Ayam & Bebek",
  "Mie & Bakso",
  "Seafood",
  "Sate & Bakar",
  "Jajanan",
  "Kopi",
  "Minuman",
  "Roti & Kue",
  "Sehat",
];

async function main() {
  const email = (process.env.ADMIN_EMAIL || "admin@antarin.com").toLowerCase();
  const password = process.env.ADMIN_PASSWORD || "admin12345";

  const admin = await prisma.user.upsert({
    where: { email },
    update: {},
    create: {
      name: "Admin Antarin",
      email,
      passwordHash: await bcrypt.hash(password, 10),
      role: "ADMIN",
    },
  });
  console.log(`Admin siap: ${admin.email}`);

  for (const [index, name] of FOOD_CATEGORIES.entries()) {
    await prisma.foodCategory.upsert({
      where: { name },
      update: {},
      create: { name, sortOrder: index },
    });
  }
  console.log(`Kategori makanan siap: ${FOOD_CATEGORIES.length}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());