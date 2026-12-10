const router = require("express").Router();
const { requireApprovedRestaurant } = require("../../middleware/approvedRestaurant");
const c = require("./dashboard.controller");

router.use(requireApprovedRestaurant);

router.get("/summary", c.summary);
router.get("/sales", c.sales);
router.get("/transactions", c.transactions);

module.exports = router;