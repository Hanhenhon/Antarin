const router = require("express").Router();
const { authenticate, authorize } = require("../../middleware/auth");
const c = require("./dashboard.controller");

router.use(authenticate, authorize("ADMIN"));

router.get("/summary", c.summary);
router.get("/chart", c.chart);
router.get("/users", c.listUsers);
router.patch("/users/:id/active", c.setUserActive);
router.get("/restaurants", c.listRestaurants);
router.patch("/restaurants/:id/status", c.setRestaurantStatus);
router.get("/drivers", c.listDrivers);
router.patch("/drivers/:id/status", c.setDriverStatus);
router.get("/transactions", c.listTransactions);
router.patch("/transactions/:id/refund", c.processRefund);
router.get("/commissions", c.commissions);

module.exports = router;