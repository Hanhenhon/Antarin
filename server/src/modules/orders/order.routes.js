const router = require("express").Router();
const { authenticate, authorize } = require("../../middleware/auth");
const c = require("./order.controller");

router.use(authenticate, authorize("CUSTOMER"));

router.get("/", c.list);
router.get("/:id", c.show);
router.post("/:id/pay", c.pay);
router.post("/:id/cancel", c.cancel);

module.exports = router;