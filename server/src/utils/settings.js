const prisma = require("../config/db");

// pengaturan platform cuma 1 baris (id = 1). Kalau belum ada, dibuat otomatis pakai nilai default
function getSettings() {
  return prisma.platformSetting.upsert({ where: { id: 1 }, update: {}, create: { id: 1 } });
}

module.exports = { getSettings };