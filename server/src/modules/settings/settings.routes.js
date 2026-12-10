const router = require("express").Router();
const { authenticate, authorize } = require("../../middleware/auth");
const { show, update } = require("./settings.controller");

router.use(authenticate, authorize("ADMIN"));

router.get("/", show);
router.patch("/", update);

module.exports = router;