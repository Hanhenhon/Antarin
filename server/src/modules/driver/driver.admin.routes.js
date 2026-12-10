const router = require("express").Router();
const { authenticate, authorize } = require("../../middleware/auth");
const c = require("./driver.admin.controller");

router.use(authenticate, authorize("ADMIN"));

router.get("/", c.listDrivers);
router.get("/:id", c.getDriver);
router.get("/:id/documents/:docId", c.downloadDriverDocument);
router.patch("/:id/approve", c.approveDriver);
router.patch("/:id/reject", c.rejectDriver);
router.patch("/:id/suspend", c.suspendDriver);

module.exports = router;