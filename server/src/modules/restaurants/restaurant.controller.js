const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const prisma = require("../../config/db");
const { removeFile } = require("../../middleware/upload");
const { registerRestaurantSchema } = require("./restaurant.schema");

async function registerRestaurant(req, res) {
  try {
    if (!req.file) {
      return res.status(400).json({ message: "Dokumen identitas pemilik wajib diunggah" });
    }

    const body = registerRestaurantSchema.parse(req.body);
    const passwordHash = await bcrypt.hash(body.password, 10);

    // nested create = satu transaksi, user + restoran + dokumen masuk semua atau batal semua
    const user = await prisma.user.create({
      data: {
        name: body.ownerName,
        email: body.email,
        phone: body.phone,
        passwordHash,
        role: "RESTAURANT",
        restaurant: {
          create: {
            name: body.restaurantName,
            description: body.description,
            address: body.address,
            phone: body.phone,
            // ponytail: default lokasi Jakarta, ganti nanti kalau ada form set lokasi
            latitude: -6.2088,
            longitude: 106.8456,
            documents: {
              create: {
                fileName: req.file.filename,
                originalName: req.file.originalname,
                mimeType: req.file.mimetype,
                size: req.file.size,
              },
            },
          },
        },
      },
      include: { restaurant: true },
      omit: { passwordHash: true },
    });

    const token = jwt.sign({ sub: String(user.id) }, process.env.JWT_SECRET, { expiresIn: "7d" });
    res.status(201).json({
      message: "Pendaftaran berhasil, menunggu verifikasi admin",
      token,
      user,
    });
  } catch (err) {
    // pendaftaran gagal -> file yang sudah masuk disk dibuang
    removeFile(req.file);
    throw err;
  }
}

async function myRestaurant(req, res) {
  const restaurant = await prisma.restaurant.findUnique({
    where: { ownerId: req.user.id },
    omit: { reviewedById: true },
  });

  if (!restaurant) {
    return res.status(404).json({ message: "Restoran tidak ditemukan" });
  }
  res.json({ restaurant });
}

async function myRestaurantStatus(req, res) {
  const restaurant = await prisma.restaurant.findUnique({ where: { ownerId: req.user.id } });
  if (!restaurant) return res.status(404).json({ message: "Restoran tidak ditemukan" });
  res.json({ status: restaurant.status });
}

module.exports = { registerRestaurant, myRestaurant, myRestaurantStatus };