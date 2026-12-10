const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const multer = require("multer");

// folder ini JANGAN di-serve static, dokumen identitas cuma boleh lewat endpoint admin
const DOCUMENT_DIR = path.join(__dirname, "../../uploads/documents");
fs.mkdirSync(DOCUMENT_DIR, { recursive: true });

const storage = multer.diskStorage({
  destination: DOCUMENT_DIR,
  // nama file dibikin acak, nama asli dari user gak dipake buat path
  filename: (req, file, cb) => cb(null, crypto.randomUUID()),
});

const uploadDocument = multer({
  storage,
  limits: { fileSize: 2 * 1024 * 1024, files: 1 },
});

function removeFile(file) {
  if (file) fs.unlink(file.path, () => {});
}

// tipe file dicek dari isi file (magic bytes), bukan dari tipe yang dikirim client
function detectType(buf) {
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return "image/jpeg";
  }
  if (buf.length >= 8 && buf.equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) {
    return "image/png";
  }
  if (buf.length >= 4 && buf.toString("latin1", 0, 4) === "%PDF") {
    return "application/pdf";
  }
  return null;
}

// taruh SETELAH uploadDocument.single(...)
async function checkDocument(req, res, next) {
  if (!req.file) return next();

  const handle = await fs.promises.open(req.file.path, "r");
  const buf = Buffer.alloc(8);
  let bytesRead;
  try {
    ({ bytesRead } = await handle.read(buf, 0, 8, 0));
  } finally {
    await handle.close();
  }

  const type = detectType(buf.subarray(0, bytesRead));
  if (!type) {
    const empty = req.file.size === 0;
    removeFile(req.file);
    const err = new Error(
      empty ? "File kosong, coba pilih ulang filenya" : "Isi file harus JPG, PNG, atau PDF asli"
    );
    err.status = 400;
    throw err;
  }

  req.file.mimetype = type;
  next();
}

module.exports = { uploadDocument, checkDocument, removeFile, DOCUMENT_DIR };