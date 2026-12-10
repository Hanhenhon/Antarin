const router = require("express").Router();
const { authenticate, authorize } = require("../../middleware/auth");
const c = require("./voucher.controller");

router.use(authenticate, authorize("ADMIN"));

router.get("/", c.listVouchers);
router.post("/", c.createVoucher);
router.patch("/:id", c.updateVoucher);
router.delete("/:id", c.deleteVoucher);
router.patch("/:id/toggle", c.toggleVoucherStatus);

module.exports = router;