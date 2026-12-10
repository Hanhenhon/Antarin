const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const multer = require("multer");
const { DOCUMENT_DIR } = require("./upload");
const { IMAGE_DIR } = require("./uploadImage");

// foto driver masuk folder publik (gambar), dokumen masuk folder privat (KTP/SIM/STNK/KIR)
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, file.fieldname === "photo" ? IMAGE_DIR : DOCUMENT_DIR),
  filename: (req, file, cb) => cb(null, crypto.randomUUID()),
});

const uploadDriverRegister = multer({
  storage,
  limits: { fileSize: 2 * 1024 * 1024, files: 5 },
}).fields([
  { name: "photo", maxCount: 1 },
  { name: "documents", maxCount: 4 },
]);

// upload foto driver saja (ganti foto)
const uploadDriverPhoto = multer({
  storage,
  limits: { fileSize: 2 * 1024 * 1024, files: 1 },
}).fields([{ name: "photo", maxCount: 1 }]);

const uploadDriverDocuments = multer({
  storage,
  limits: { fileSize: 2 * 1024 * 1024, files: 4 },
}).array("documents", 4);

function detectDocument(buf) {
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return "image/jpeg";
  }
  if (buf.length >= 8 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) {
    return "image/png";
  }
  if (buf.length >= 4 && buf.toString("latin1", 0, 4) === "%PDF") {
    return "application/pdf";
  }
  return null;
}

function detectImageExt(buf) {
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return { mime: "image/jpeg", ext: ".jpg" };
  }
  if (buf.length >= 8 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) {
    return { mime: "image/png", ext: ".png" };
  }
  if (buf.length >= 12 && buf.toString("latin1", 0, 4) === "RIFF" && buf.toString("latin1", 8, 12) === "WEBP") {
    return { mime: "image/webp", ext: ".webp" };
  }
  return null;
}

async function readMagic(file) {
  const handle = await fs.promises.open(file.path, "r");
  const buf = Buffer.alloc(12);
  let bytesRead;
  try {
    ({ bytesRead } = await handle.read(buf, 0, 12, 0));
  } finally {
    await handle.close();
  }
  return buf.subarray(0, bytesRead);
}

function fail(file, message) {
  fs.unlink(file.path, () => {});
  const err = new Error(message);
  err.status = 400;
  return err;
}

// validasi isi file dari magic bytes: foto harus gambar, dokumen boleh gambar/PDF
async function checkDriverRegister(req, res, next) {
  const photo = req.files?.photo?.[0];
  const docs = req.files?.documents ?? [];

  try {
    if (photo) {
      const buf = await readMagic(photo);
      const type = detectImageExt(buf);
      if (!type) throw fail(photo, photo.size === 0 ? "File foto kosong" : "Foto harus JPG, PNG, atau WebP asli");
      const filename = photo.filename + type.ext;
      const newPath = path.join(IMAGE_DIR, filename);
      await fs.promises.rename(photo.path, newPath);
      photo.filename = filename;
      photo.path = newPath;
      photo.mimetype = type.mime;
    }

    for (const doc of docs) {
      const buf = await readMagic(doc);
      const type = detectDocument(buf);
      if (!type) throw fail(doc, doc.size === 0 ? "File dokumen kosong" : "Dokumen harus JPG, PNG, atau PDF asli");
      doc.mimetype = type;
    }

    next();
  } catch (err) {
    next(err);
  }
}

async function checkDriverDocuments(req, res, next) {
  const docs = req.files ?? [];
  try {
    for (const doc of docs) {
      const buf = await readMagic(doc);
      const type = detectDocument(buf);
      if (!type) throw fail(doc, doc.size === 0 ? "File dokumen kosong" : "Dokumen harus JPG, PNG, atau PDF asli");
      doc.mimetype = type;
    }
    next();
  } catch (err) {
    next(err);
  }
}

async function checkDriverPhoto(req, res, next) {
  const photo = req.files?.photo?.[0];
  if (!photo) return next();

  try {
    const buf = await readMagic(photo);
    const type = detectImageExt(buf);
    if (!type) throw fail(photo, photo.size === 0 ? "File foto kosong" : "Foto harus JPG, PNG, atau WebP asli");

    const filename = photo.filename + type.ext;
    const newPath = path.join(IMAGE_DIR, filename);
    await fs.promises.rename(photo.path, newPath);
    photo.filename = filename;
    photo.path = newPath;
    photo.mimetype = type.mime;
    next();
  } catch (err) {
    next(err);
  }
}

module.exports = { 
  uploadDriverRegister, 
  checkDriverRegister, 
  uploadDriverDocuments, 
  checkDriverDocuments, 
  uploadDriverPhoto,
  checkDriverPhoto 
};