const router = require("express").Router();
const c = require("./voucher.controller");

// GET /api/vouchers/available - list active vouchers valid now (no auth, public)
router.get("/available", c.listAvailableVouchers);

module.exports = router;