const router = require("express").Router();
const { requireApprovedRestaurant } = require("../../middleware/approvedRestaurant");

// semua route di bawah /api/partner wajib: login + role RESTAURANT + status APPROVED
router.use(requireApprovedRestaurant);

router.use("/", require("../restaurants/restaurant.partner.routes"));
router.use("/menu-categories", require("../menus/category.routes"));

module.exports = router;