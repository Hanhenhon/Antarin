const jwt = require("jsonwebtoken");
const prisma = require("../config/db");

// cek token: user udah login atau belum
async function authenticate(req, res, next) {
  const [type, token] = (req.headers.authorization || "").split(" ");

  if (type !== "Bearer" || !token) {
    return res.status(401).json({ message: "Silakan login dulu" });
  }

  let payload;
  try {
    payload = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ["HS256"] });
  } catch {
    return res.status(401).json({ message: "Token tidak valid atau kedaluwarsa" });
  }

  const user = await prisma.user.findUnique({
    where: { id: Number(payload.sub) },
    omit: { passwordHash: true },
  });

  if (!user || !user.isActive) {
    return res.status(401).json({ message: "Akun tidak ditemukan atau nonaktif" });
  }

  req.user = user;
  next();
}

// cek role: contoh authorize("ADMIN")
function authorize(...roles) {
  return (req, res, next) => {
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ message: "Kamu tidak punya akses" });
    }
    next();
  };
}

module.exports = { authenticate, authorize };