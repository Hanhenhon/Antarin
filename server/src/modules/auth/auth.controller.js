const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const prisma = require("../../config/db");
const { registerSchema, loginSchema } = require("./auth.schema");

function createToken(user) {
  return jwt.sign({ sub: String(user.id) }, process.env.JWT_SECRET, { expiresIn: "7d" });
}

async function register(req, res) {
  const { password, ...data } = registerSchema.parse(req.body);
  const passwordHash = await bcrypt.hash(password, 10);

  // role sengaja gak diambil dari request, register umum selalu CUSTOMER
  const user = await prisma.user.create({
    data: { ...data, passwordHash },
    omit: { passwordHash: true },
  });

  res.status(201).json({ token: createToken(user), user });
}

async function login(req, res) {
  const { email, password, mode } = loginSchema.parse(req.body);

  const roleMap = { user: 'CUSTOMER', driver: 'DRIVER', owner: 'RESTAURANT', admin: 'ADMIN' };
  const found = await prisma.user.findUnique({ where: { email } });
  const match = found
    && found.role === roleMap[mode]
    && (await bcrypt.compare(password, found.passwordHash));

  if (!match) {
    return res.status(401).json({ message: "Email atau password salah" });
  }
  if (!found.isActive) {
    return res.status(403).json({ message: "Akun kamu dinonaktifkan" });
  }

  const { passwordHash, ...user } = found;
  res.json({ token: createToken(user), user });
}

function me(req, res) {
  res.json({ user: req.user });
}

module.exports = { register, login, me };