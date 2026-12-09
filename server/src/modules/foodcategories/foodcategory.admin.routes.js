const router = require("express").Router();
const { authenticate, authorize } = require("../../middleware/auth");
const c = require("./foodcategory.controller");

router.use(authenticate, authorize("ADMIN"));

router.get("/", c.listAdmin);
router.post("/", c.create);
router.patch("/:id", c.update);
router.delete("/:id", c.remove);

module.exports = router;