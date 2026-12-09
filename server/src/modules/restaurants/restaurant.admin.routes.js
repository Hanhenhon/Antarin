const router = require("express").Router();
const { authenticate, authorize } = require("../../middleware/auth");
const c = require("./restaurant.admin.controller");

router.use(authenticate, authorize("ADMIN"));

router.get("/", c.listRestaurants);
router.get("/:id", c.getRestaurant);
router.get("/:id/documents/:docId", c.downloadDocument);
router.patch("/:id/approve", c.approveRestaurant);
router.patch("/:id/reject", c.rejectRestaurant);

module.exports = router;