const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const multer = require("multer");

// folder ini boleh di-serve static (foto restoran & menu itu publik)
const IMAGE_DIR = path.join(__dirname, "../../uploads/images");
const URL_PREFIX = "/uploads/images/";
fs.mkdirSync(IMAGE_DIR, { recursive: true });

const upload = multer({
  storage: multer.diskStorage({
    destination: IMAGE_DIR,
    filename: (req, file, cb) => cb(null, crypto.randomUUID()),
  }),
  limits: { fileSize: 2 * 1024 * 1024, files: 1 },
});

function removeFile(file) {
  if (file) fs.unlink(file.path, () => {});
}

// tipe file dicek dari isi file (magic bytes), bukan dari tipe yang dikirim client
function detectImage(buf) {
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

// cek isi file, kalau valid kasih ekstensi yang bener
async function checkImage(req, res, next) {
  if (!req.file) return next();

  const handle = await fs.promises.open(req.file.path, "r");
  const buf = Buffer.alloc(12);
  let bytesRead;
  try {
    ({ bytesRead } = await handle.read(buf, 0, 12, 0));
  } finally {
    await handle.close();
  }

  const type = detectImage(buf.subarray(0, bytesRead));
  if (!type) {
    const empty = req.file.size === 0;
    removeFile(req.file);
    const err = new Error(
      empty ? "File kosong, coba pilih ulang filenya" : "Isi file harus JPG, PNG, atau WebP asli"
    );
    err.status = 400;
    throw err;
  }

  const filename = req.file.filename + type.ext;
  const newPath = path.join(IMAGE_DIR, filename);
  await fs.promises.rename(req.file.path, newPath);

  req.file.filename = filename;
  req.file.path = newPath;
  req.file.mimetype = type.mime;
  next();
}

// dipakai di route: router.put("/:id/photo", uploadPhoto, handler)  -> field form-data: "photo"
const uploadPhoto = [upload.single("photo"), checkImage];

// url yang disimpan di database (relatif, nanti frontend yang nambahin alamat server)
function imageUrl(file) {
  return URL_PREFIX + file.filename;
}

// hapus file lama dari disk kalau fotonya diganti/dihapus
function deleteImage(url) {
  if (!url || !url.startsWith(URL_PREFIX)) return;
  fs.unlink(path.join(IMAGE_DIR, path.basename(url)), () => {});
}

module.exports = { uploadPhoto, removeFile, imageUrl, deleteImage, IMAGE_DIR };