const prisma = require("../config/db");
const { authenticate, authorize } = require("./auth");

const MESSAGES = {
  PENDING: "Driver kamu masih menunggu verifikasi admin",
  REJECTED: "Pendaftaran driver kamu ditolak admin",
  SUSPENDED: "Driver kamu sedang ditangguhkan",
};

async function loadApprovedDriver(req, res, next) {
  const driver = await prisma.driver.findUnique({ where: { userId: req.user.id } });

  if (!driver) {
    return res.status(404).json({ message: "Driver tidak ditemukan" });
  }
  if (driver.status !== "APPROVED") {
    return res.status(403).json({ message: MESSAGES[driver.status], status: driver.status });
  }
  if (!driver.isActive) {
    return res.status(403).json({ message: "Driver tidak aktif" });
  }

  req.driver = driver;
  next();
}

const requireApprovedDriver = [authenticate, authorize("DRIVER"), loadApprovedDriver];

module.exports = { requireApprovedDriver, loadApprovedDriver };