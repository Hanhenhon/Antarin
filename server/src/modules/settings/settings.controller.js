const prisma = require("../../config/db");
const { getSettings } = require("../../utils/settings");
const { updateSettingsSchema } = require("./settings.schema");

async function show(req, res) {
  res.json({ settings: await getSettings() });
}

async function update(req, res) {
  const data = updateSettingsSchema.parse(req.body);
  await getSettings(); // pastiin barisnya ada
  const settings = await prisma.platformSetting.update({ where: { id: 1 }, data });
  res.json({ settings });
}

module.exports = { show, update };