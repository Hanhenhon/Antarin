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

  // --- DEMO DATA ---
  const demoPassword = await bcrypt.hash("password123", 10);

  // 1. Demo Customer
  const demoCust = await prisma.user.upsert({
    where: { email: "customer@antarin.com" },
    update: {},
    create: {
      name: "Budi Customer",
      email: "customer@antarin.com",
      passwordHash: demoPassword,
      phone: "081234567890",
      role: "CUSTOMER",
    },
  });
  // Add address for demo customer (skip kalau sudah ada, biar aman dijalankan ulang)
  const hasAddress = await prisma.address.count({ where: { userId: demoCust.id } });
  if (hasAddress === 0) {
    await prisma.address.create({
      data: {
        userId: demoCust.id,
        label: "Rumah",
        recipientName: "Budi Customer",
        phone: "081234567890",
        fullAddress: "Jl. Sudirman No. 1, Jakarta Selatan",
        city: "Jakarta Selatan",
        latitude: -6.2088,
        longitude: 106.8456,
        isDefault: true,
      },
    });
  }

  // 2. Demo Restaurant Owner & Restaurant
  const demoRestoOwner = await prisma.user.upsert({
    where: { email: "restaurant@antarin.com" },
    update: {},
    create: {
      name: "Siti Restoran",
      email: "restaurant@antarin.com",
      passwordHash: demoPassword,
      phone: "081298765432",
      role: "RESTAURANT",
    },
  });

  const demoResto = await prisma.restaurant.upsert({
    where: { ownerId: demoRestoOwner.id },
    update: {},
    create: {
      ownerId: demoRestoOwner.id,
      name: "Warung Demo Nusantara",
      description: "Aneka makanan nusantara lezat dan higienis",
      address: "Jl. Senopati No. 45, Jakarta Selatan",
      phone: "081298765432",
      city: "Jakarta Selatan",
      latitude: -6.225,
      longitude: 106.800,
      status: "APPROVED",
    },
  });

  // Jam operasional demo: buka tiap hari 08:00-23:59 (skip kalau sudah ada)
  await prisma.operatingHour.createMany({
    data: Array.from({ length: 7 }, (_, dayOfWeek) => ({
      restaurantId: demoResto.id,
      dayOfWeek,
      isClosed: false,
      openTime: "00:00",
      closeTime: "23:59",
    })),
    skipDuplicates: true,
  });

  // Add category link and menus
  const catNasi = await prisma.foodCategory.findUnique({ where: { name: "Nasi" } });
  if (catNasi) {
    await prisma.restaurantFoodCategory.upsert({
      where: { restaurantId_foodCategoryId: { restaurantId: demoResto.id, foodCategoryId: catNasi.id } },
      update: {},
      create: { restaurantId: demoResto.id, foodCategoryId: catNasi.id },
    });
  }

  const menuCategory = await prisma.menuCategory.upsert({
    where: { restaurantId_name: { restaurantId: demoResto.id, name: "Menu Utama" } },
    update: {},
    create: { restaurantId: demoResto.id, name: "Menu Utama", sortOrder: 0 },
  });

  const menuCount = await prisma.menu.count({ where: { restaurantId: demoResto.id } });
  if (menuCount === 0) {
    await prisma.menu.createMany({
      data: [
        {
          restaurantId: demoResto.id,
          categoryId: menuCategory.id,
          name: "Nasi Goreng Spesial",
          description: "Nasi goreng dengan telor, ayam, dan sate",
          price: 25000,
          isAvailable: true,
        },
        {
          restaurantId: demoResto.id,
          categoryId: menuCategory.id,
          name: "Ayam Bakar Madu",
          description: "Ayam bakar bumbu madu manis gurih",
          price: 30000,
          isAvailable: true,
        },
      ],
    });
  }

  // 3. Demo Driver
  const demoDriverUser = await prisma.user.upsert({
    where: { email: "driver@antarin.com" },
    update: {},
    create: {
      name: "Joko Driver",
      email: "driver@antarin.com",
      passwordHash: demoPassword,
      phone: "081345678901",
      role: "DRIVER",
    },
  });

  await prisma.driver.upsert({
    where: { userId: demoDriverUser.id },
    update: { online: false },
    create: {
      userId: demoDriverUser.id,
      name: "Joko Driver",
      phone: "081345678901",
      status: "APPROVED",
      vehicleType: "Motor",
      plateNumber: "B 1234 XYZ",
      isActive: true,
      online: false,
    },
  });

  // 4. Demo Vouchers
  const now = new Date();
  const nextMonth = new Date(now.getTime() + 30 * 24 * 3600 * 1000);

  await prisma.voucher.upsert({
    where: { code: "PROMO10" },
    update: {},
    create: {
      code: "PROMO10",
      type: "PERCENT",
      value: 10,
      minSubtotal: 20000,
      maxDiscount: 10000,
      startAt: now,
      endAt: nextMonth,
      isActive: true,
      usageLimit: "UNLIMITED_PER_USER",
    },
  });

  await prisma.voucher.upsert({
    where: { code: "HEMAT3K" },
    update: {},
    create: {
      code: "HEMAT3K",
      type: "FIXED",
      value: 3000,
      minSubtotal: 15000,
      startAt: now,
      endAt: nextMonth,
      isActive: true,
      usageLimit: "UNLIMITED_PER_USER",
    },
  });

  await prisma.voucher.upsert({
    where: { code: "GRATISONGKIR" },
    update: {},
    create: {
      code: "GRATISONGKIR",
      type: "FIXED",
      value: 8000,
      minSubtotal: 30000,
      startAt: now,
      endAt: nextMonth,
      isActive: true,
      usageLimit: "UNLIMITED_PER_USER",
    },
  });

  // --- Sample Orders ---
  const dcust = await prisma.user.findUnique({ where: { email: "customer@antarin.com" } });
  const dresto = await prisma.restaurant.findFirst({ where: { name: "Warung Demo Nusantara" } });
  if (dcust && dresto) {
    const demoDriver = await prisma.driver.findFirst({ where: { isActive: true } });
    const now = new Date();
    
    // Order 1: Completed
    await prisma.order.create({
      data: {
        orderCode: "ORD-DEMO-001",
        customerId: dcust.id,
        restaurantId: dresto.id,
        status: "COMPLETED",
        restaurantName: dresto.name,
        recipientName: "Budi Customer",
        recipientPhone: "081234567890",
        deliveryAddress: "Jl. Sudirman No. 1, Jakarta Selatan",
        deliveryCity: "Jakarta Selatan",
        note: "Order uji coba",
        subtotal: 55000,
        shippingFee: 3000,
        serviceFee: 2000,
        total: 60000,
        commissionPercent: 10,
        commissionAmount: 5500,
        restaurantEarning: 50000,
        driverEarning: demoDriver ? Math.round(50 * 2000) : 0,
        distanceKm: 5.5,
      },
    }).catch(() => {}); // ignore duplicates on re-run
    
    // Order 2: Completed (different driver)
    if (demoDriver) {
      await prisma.order.create({
        data: {
          orderCode: "ORD-DEMO-002",
          customerId: dcust.id,
          restaurantId: dresto.id,
          status: "COMPLETED",
          restaurantName: dresto.name,
          recipientName: "Budi Customer",
          recipientPhone: "081234567890",
          deliveryAddress: "Jl. Sudirman No. 1, Jakarta Selatan",
          deliveryCity: "Jakarta Selatan",
          note: "Order uji coba 2",
          subtotal: 45000,
          shippingFee: 3000,
          serviceFee: 2000,
          total: 50000,
          commissionPercent: 10,
          commissionAmount: 4500,
          restaurantEarning: 45000,
          driverEarning: Math.round(50 * 2000),
          distanceKm: 4.2,
        },
      }).catch(() => {});
    }
    
    // Order 3: AWAITING_RESTAURANT (for driver flow test)
    if (demoDriver) {
      await prisma.order.create({
        data: {
          orderCode: "ORD-DEMO-003",
          customerId: dcust.id,
          restaurantId: dresto.id,
          status: "AWAITING_RESTAURANT",
          restaurantName: dresto.name,
          recipientName: "Budi Customer",
          recipientPhone: "081234567890",
          deliveryAddress: "Jl. Sudirman No. 1, Jakarta Selatan",
          deliveryCity: "Jakarta Selatan",
          note: "Order menunggu restoran",
          subtotal: 30000,
          shippingFee: 3000,
          serviceFee: 2000,
          total: 35000,
          commissionPercent: 10,
          commissionAmount: 3000,
          restaurantEarning: 30000,
          driverEarning: 0,
          distanceKm: 2.1,
        },
      }).catch(() => {});
    }
  }

  console.log("Demo data berhasil di-seed (Customer, Restoran, Driver, Vouchers)!");
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());