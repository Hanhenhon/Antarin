const router = require("express").Router();
const { uploadPhoto } = require("../../middleware/uploadImage");
const c = require("./restaurant.partner.controller");

router.patch("/restaurant", c.updateProfile);
router.put("/restaurant/photo", uploadPhoto, c.setPhoto);
router.get("/operating-hours", c.getHours);
router.put("/operating-hours", c.setHours);

module.exports = router;