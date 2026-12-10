const router = require("express").Router();
const { loadApprovedDriver } = require("../../middleware/approvedDriver");
const c = require("./driver.earnings.controller");

router.use(loadApprovedDriver);

router.get("/summary", c.summary);
router.get("/chart", c.chart);
router.get("/transactions", c.transactions);
router.get("/transactions/:id", c.show);

module.exports = router;