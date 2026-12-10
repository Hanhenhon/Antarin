const router = require("express").Router();
const { requireApprovedRestaurant } = require("../../middleware/approvedRestaurant");
const { listPartnerOrdersSchema, rejectOrderSchema } = require("../orders/order.partner.schema");
const { authenticate } = require("../../middleware/auth");
const c = require("../orders/order.partner.controller");

router.use(requireApprovedRestaurant);
router.use(authenticate);

router.get("/", c.list);
router.get("/:id", c.show);
router.post("/:id/accept", c.accept);
router.post("/:id/reject", c.reject);
router.post("/:id/prepare", c.prepare);
router.post("/:id/ready", c.ready);

module.exports = router;