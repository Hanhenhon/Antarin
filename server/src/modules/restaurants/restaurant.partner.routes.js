const router = require("express").Router();
const c = require("./restaurant.partner.controller");

router.patch("/restaurant", c.updateProfile);
router.get("/operating-hours", c.getHours);
router.put("/operating-hours", c.setHours);

module.exports = router;