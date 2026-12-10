const prisma = require("../config/db");
const { authenticate, authorize } = require("./auth");

const MESSAGES = {
  PENDING: "Restoran kamu masih menunggu verifikasi admin",
  REJECTED: "Pendaftaran restoran kamu ditolak admin",
  SUSPENDED: "Restoran kamu sedang ditangguhkan",
};

// restoran hanya boleh pakai fitur operasional kalau sudah APPROVED
async function loadApprovedRestaurant(req, res, next) {
  const restaurant = await prisma.restaurant.findUnique({ where: { ownerId: req.user.id } });

  if (!restaurant) {
    return res.status(404).json({ message: "Restoran tidak ditemukan" });
  }
  if (restaurant.status !== "APPROVED") {
    return res.status(403).json({ message: MESSAGES[restaurant.status], status: restaurant.status });
  }

  req.restaurant = restaurant;
  next();
}

const requireApprovedRestaurant = [authenticate, authorize("RESTAURANT"), loadApprovedRestaurant];

module.exports = { requireApprovedRestaurant };