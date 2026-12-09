const { ZodError } = require("zod");
const multer = require("multer");

function errorHandler(err, req, res, next) {
  if (err instanceof ZodError) {
    return res.status(400).json({
      message: "Data tidak valid",
      errors: err.issues.map((i) => ({ field: i.path.join("."), message: i.message })),
    });
  }

  if (err instanceof multer.MulterError) {
    const message =
      err.code === "LIMIT_FILE_SIZE" ? "Ukuran file maksimal 2MB" : "Upload file tidak valid";
    return res.status(400).json({ message });
  }

  // P2002 = data unik sudah dipakai
  if (err.code === "P2002") {
    return res.status(409).json({ message: "Data sudah terdaftar" });
  }
  // P2025 = data yang mau diubah/dihapus tidak ketemu
  if (err.code === "P2025") {
    return res.status(404).json({ message: "Data tidak ditemukan" });
  }
  
  const status = err.status || 500;
  if (status === 500) console.error(err);

  res.status(status).json({
    message: status === 500 ? "Terjadi kesalahan di server" : err.message,
    ...(status !== 500 && err.extra),
  });
}

module.exports = errorHandler;