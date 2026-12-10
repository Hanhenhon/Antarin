const prisma = require("../../config/db");
const { rejectDriverSchema, listQuerySchema } = require("./driver.schema");
const toId = require("../../utils/toId");

const MESSAGES = {
  PENDING: "Driver menunggu verifikasi admin",
  REJECTED: "Driver ditolak admin",
  SUSPENDED: "Driver ditangguhkan",
};

async function listDrivers(req, res) {
  const q = listQuerySchema.parse(req.query);
  const where = q.status ? { status: q.status } : {};

  const [total, rows] = await Promise.all([
    prisma.driver.count({ where }),
    prisma.driver.findMany({
      where,
      include: {
        user: { select: { email: true, isActive: true } },
      },
      orderBy: { id: "desc" },
      skip: (q.page - 1) * q.limit,
      take: q.limit,
    }),
  ]);

  const data = rows.map((d) => ({
    id: d.id,
    name: d.name,
    email: d.user?.email ?? "-",
    phone: d.phone,
    status: d.status,
    vehicleType: d.vehicleType,
    plateNumber: d.plateNumber,
    online: d.online,
    createdAt: d.createdAt,
    approvedAt: d.approvedAt,
    rejectedReason: d.rejectedReason,
  }));

  res.json({ data, meta: { page: q.page, limit: q.limit, total, totalPages: Math.ceil(total / q.limit) } });
}

async function getDriver(req, res) {
  const id = toId(req.params.id);
  if (!id || id <= 0) {
    return res.status(400).json({ message: "ID driver tidak valid" });
  }

  const driver = await prisma.driver.findUnique({
    where: { id },
    include: {
      user: { select: { email: true, isActive: true, createdAt: true } },
      documents: true,
    },
  });

  if (!driver) {
    return res.status(404).json({ message: "Driver tidak ditemukan" });
  }

  const { user, ...driverData } = driver;
  res.json({ driver: { ...driverData, email: user?.email ?? "-", isActive: user?.isActive ?? false } });
}

async function downloadDriverDocument(req, res) {
  const { id, docId } = req.params;
  const doc = await prisma.driverDocument.findFirst({
    where: { id: parseInt(docId), driverId: parseInt(id) },
  });

  if (!doc) {
    return res.status(404).json({ message: "Dokumen tidak ditemukan" });
  }

  // file berada di folder /uploads/documents/ dengan nama filename UUID
  // folder itu tidak di-serve static, jadi kita baca dan stream
  const fs = require("fs");
  const path = require("path");
  const filePath = path.join(__dirname, "../../../uploads/documents", doc.fileName);

  if (!fs.existsSync(filePath)) {
    return res.status(404).json({ message: "File tidak ditemukan di server" });
  }

  res.setHeader("Content-Type", doc.mimeType);
  res.setHeader("Content-Disposition", `attachment; filename="${doc.originalName}"`);
  const readStream = fs.createReadStream(filePath);
  readStream.pipe(res);
}

async function approveDriver(req, res) {
  const id = toId(req.params.id);
  if (!id) return res.status(400).json({ message: "ID driver tidak valid" });

  const driver = await prisma.driver.findUnique({ where: { id } });
  if (!driver) return res.status(404).json({ message: "Driver tidak ditemukan" });
  if (driver.status === "APPROVED") {
    return res.status(409).json({ message: "Driver sudah disetujui sebelumnya" });
  }

  const updated = await prisma.driver.update({
    where: { id },
    data: {
      status: "APPROVED",
      approvedBy: req.user.id,
      approvedAt: new Date(),
      rejectedBy: null,
      rejectedAt: null,
      rejectedReason: null,
    },
  });

  res.json({ message: "Driver berhasil disetujui", driver: updated });
}

async function rejectDriver(req, res) {
  const id = toId(req.params.id);
  if (!id) return res.status(400).json({ message: "ID driver tidak valid" });

  const { reason } = rejectDriverSchema.parse(req.body);
  const driver = await prisma.driver.findUnique({ where: { id } });
  if (!driver) return res.status(404).json({ message: "Driver tidak ditemukan" });

  const updated = await prisma.driver.update({
    where: { id },
    data: {
      status: "REJECTED",
      rejectedBy: req.user.id,
      rejectedAt: new Date(),
      rejectedReason: reason,
      approvedBy: null,
      approvedAt: null,
    },
  });

  res.json({ message: "Driver berhasil ditolak", driver: updated });
}

async function suspendDriver(req, res) {
  const id = toId(req.params.id);
  if (!id) return res.status(400).json({ message: "ID driver tidak valid" });

  const driver = await prisma.driver.findUnique({ where: { id } });
  if (!driver) return res.status(404).json({ message: "Driver tidak ditemukan" });

  const updated = await prisma.driver.update({
    where: { id },
    data: { status: "SUSPENDED", isActive: false, online: false },
  });

  res.json({ message: "Driver berhasil ditangguhkan", driver: updated });
}

module.exports = { listDrivers, getDriver, downloadDriverDocument, approveDriver, rejectDriver, suspendDriver };