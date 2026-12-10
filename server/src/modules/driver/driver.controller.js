const fs = require("fs");
const path = require("path");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const prisma = require("../../config/db");
const { removeFile, DOCUMENT_DIR } = require("../../middleware/upload");
const { imageUrl, deleteImage } = require("../../middleware/uploadImage");
const { updateDriverSchema } = require("./driver.schema");

const DOC_TYPES = ["KTP", "SIM", "STNK", "KIR"];

function createToken(driver) {
  return jwt.sign({ sub: String(driver.userId) }, process.env.JWT_SECRET, { expiresIn: "7d" });
}

function cleanFiles(req) {
  if (req.files?.photo) req.files.photo.forEach((f) => removeFile(f));
  if (req.files?.documents) req.files.documents.forEach((f) => removeFile(f));
}

const publicDriver = (d, email) => ({
  id: d.id,
  userId: d.userId,
  name: d.name,
  email,
  phone: d.phone,
  status: d.status,
  vehicleType: d.vehicleType,
  plateNumber: d.plateNumber,
  bankAccount: d.bankAccount,
  photoUrl: d.photoUrl,
  online: d.online,
  createdAt: d.createdAt,
  approvedAt: d.approvedAt,
  rejectedReason: d.rejectedReason,
});

async function register(req, res) {
  try {
    const photo = req.files?.photo?.[0];
    const documents = req.files?.documents ?? [];

    if (!photo) {
      cleanFiles(req);
      return res.status(400).json({ message: "Foto driver wajib diunggah (field: photo)" });
    }
    if (documents.length < 3) {
      cleanFiles(req);
      return res.status(400).json({ message: "Minimal 3 dokumen wajib diunggah (KTP, SIM, STNK)" });
    }

    const body = req.body;
    const passwordHash = await bcrypt.hash(body.password, 10);

    const user = await prisma.user.create({
      data: {
        name: body.name,
        email: body.email,
        phone: body.phone,
        passwordHash,
        role: "DRIVER",
        driver: {
          create: {
            name: body.name,
            phone: body.phone,
            vehicleType: body.vehicleType || "Motor",
            plateNumber: body.plateNumber,
            bankAccount: body.bankAccount,
            photoUrl: imageUrl(photo),
            documents: {
              createMany: {
                data: documents.map((doc, idx) => ({
                  type: DOC_TYPES[idx] || "KTP",
                  fileName: doc.filename,
                  originalName: doc.originalname,
                  mimeType: doc.mimetype,
                  size: doc.size,
                })),
              },
            },
          },
        },
      },
      include: { driver: true },
      omit: { passwordHash: true },
    });

    res.status(201).json({
      message: "Pendaftaran driver berhasil, menunggu verifikasi admin",
      token: createToken(user.driver),
      driver: publicDriver(user.driver, user.email),
    });
  } catch (err) {
    cleanFiles(req);
    throw err;
  }
}

async function login(req, res) {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ message: "Email dan password wajib diisi" });
  }

  const user = await prisma.user.findUnique({ where: { email }, include: { driver: true } });
  const match = user && user.role === "DRIVER" && (await bcrypt.compare(password, user.passwordHash));

  if (!match) {
    return res.status(401).json({ message: "Email atau password salah" });
  }
  if (!user.isActive) {
    return res.status(403).json({ message: "Akun driver dinonaktifkan" });
  }

  res.json({ token: createToken(user.driver), driver: publicDriver(user.driver, user.email) });
}

async function getProfile(req, res) {
  const driver = await prisma.driver.findUnique({
    where: { userId: req.user.id },
    include: { documents: true },
  });
  if (!driver) return res.status(404).json({ message: "Driver tidak ditemukan" });

  const user = await prisma.user.findUnique({ where: { id: req.user.id }, select: { email: true } });
  res.json({ driver: { ...publicDriver(driver, user.email), documents: driver.documents } });
}

async function updateProfile(req, res) {
  const data = updateDriverSchema.parse(req.body);
  const driver = await prisma.driver.update({ where: { userId: req.user.id }, data });
  const user = await prisma.user.findUnique({ where: { id: req.user.id }, select: { email: true } });

  // nama ikut disinkronkan ke tabel user
  if (data.name) {
    await prisma.user.update({ where: { id: req.user.id }, data: { name: data.name, phone: data.phone } });
  }

  res.json({ driver: publicDriver(driver, user.email) });
}

async function uploadPhoto(req, res) {
  try {
    if (!req.file) {
      return res.status(400).json({ message: "Foto wajib diunggah (field: photo)" });
    }

    const driver = await prisma.driver.update({
      where: { userId: req.user.id },
      data: { photoUrl: imageUrl(req.file) },
    });

    deleteImage(req.driver.photoUrl);
    const user = await prisma.user.findUnique({ where: { id: req.user.id }, select: { email: true } });
    res.json({ driver: publicDriver(driver, user.email) });
  } catch (err) {
    removeFile(req.file);
    throw err;
  }
}

async function setOnline(req, res) {
  const { online } = req.body;
  if (typeof online !== "boolean") {
    return res.status(400).json({ message: "Status online harus boolean" });
  }

  const now = new Date();
  const driver = await prisma.driver.update({
    where: { userId: req.user.id },
    data: { online, ...(online ? { lastOnline: now } : { lastOffline: now }) },
  });
  const user = await prisma.user.findUnique({ where: { id: req.user.id }, select: { email: true } });

  res.json({ driver: publicDriver(driver, user.email) });
}

async function uploadDocuments(req, res) {
  try {
    const documents = req.files ?? [];
    if (documents.length === 0) {
      return res.status(400).json({ message: "Pilih minimal 1 dokumen (field: documents)" });
    }

    const driver = await prisma.driver.findUnique({ where: { userId: req.user.id } });
    if (!driver) {
      documents.forEach((f) => removeFile(f));
      return res.status(404).json({ message: "Driver tidak ditemukan" });
    }

    // dokumen bisa sampai 4 (KTP, SIM, STNK, KIR). Ganti dokumen dengan tipe yang sama.
    const incoming = documents.slice(0, DOC_TYPES.length);
    const created = [];
    for (let i = 0; i < incoming.length; i++) {
      const type = DOC_TYPES[i];
      const old = await prisma.driverDocument.findFirst({ where: { driverId: driver.id, type } });
      if (old) {
        fs.unlink(path.join(DOCUMENT_DIR, old.fileName), () => {});
        await prisma.driverDocument.delete({ where: { id: old.id } });
      }
      created.push(
        await prisma.driverDocument.create({
          data: {
            driverId: driver.id,
            type,
            fileName: incoming[i].filename,
            originalName: incoming[i].originalname,
            mimeType: incoming[i].mimetype,
            size: incoming[i].size,
          },
        })
      );
    }

    // driver yang ditolak lalu mengunggah ulang dokumen otomatis kembali PENDING
    if (driver.status === "REJECTED") {
      await prisma.driver.update({
        where: { id: driver.id },
        data: { status: "PENDING", rejectedReason: null, rejectedBy: null, rejectedAt: null },
      });
    }

    res.json({ message: "Dokumen diperbarui", documents: created });
  } catch (err) {
    cleanFiles(req);
    throw err;
  }
}

async function getStatus(req, res) {
  const driver = await prisma.driver.findUnique({ where: { userId: req.user.id } });
  if (!driver) return res.status(404).json({ message: "Driver tidak ditemukan" });

  res.json({
    status: driver.status,
    isActive: driver.isActive,
    online: driver.online,
    rejectedReason: driver.rejectedReason,
  });
}

module.exports = { register, login, getProfile, updateProfile, uploadPhoto, setOnline, uploadDocuments, getStatus };