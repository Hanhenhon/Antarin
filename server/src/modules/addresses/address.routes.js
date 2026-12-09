const router = require("express").Router();
const { authenticate, authorize } = require("../../middleware/auth");
const c = require("./address.controller");

router.use(authenticate, authorize("CUSTOMER"));

router.get("/", c.list);
router.post("/", c.create);
router.patch("/:id", c.update);
router.put("/:id/default", c.setDefault);
router.delete("/:id", c.remove);

module.exports = router;