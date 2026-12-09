require("dotenv").config();
const bcrypt = require("bcryptjs");
const prisma = require("../src/config/db");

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
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());