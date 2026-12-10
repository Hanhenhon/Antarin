const router = require("express").Router();
const { authenticate, authorize } = require("../../middleware/auth");
const c = require("./customer.controller");

router.use(authenticate, authorize("CUSTOMER"));

router.patch("/profile", c.updateProfile);
router.patch("/profile/password", c.changePassword);
router.get("/favorites", c.listFavorites);
router.post("/favorites/:restaurantId", c.addFavorite);
router.delete("/favorites/:restaurantId", c.removeFavorite);
router.get("/home", c.home);

module.exports = router;
