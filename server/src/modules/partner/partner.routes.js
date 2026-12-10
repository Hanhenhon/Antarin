const router = require("express").Router();
const { requireApprovedRestaurant } = require("../../middleware/approvedRestaurant");

router.use(requireApprovedRestaurant);

router.use("/", require("../restaurants/restaurant.partner.routes"));
router.use("/menu-categories", require("../menus/category.routes"));
router.use("/menus", require("../menus/menu.routes"));
router.use("/orders", require("../orders/order.partner.routes"));
router.use("/dashboard", require("../dashboard/dashboard.routes"));

module.exports = router;