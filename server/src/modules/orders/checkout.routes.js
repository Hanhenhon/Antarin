const router = require("express").Router();
const { authenticate, authorize } = require("../../middleware/auth");
const { preview, checkout } = require("./checkout.controller");

router.use(authenticate, authorize("CUSTOMER"));

router.get("/preview", preview);
router.post("/", checkout);

module.exports = router;