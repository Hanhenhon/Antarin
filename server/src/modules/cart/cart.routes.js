const router = require("express").Router();
const { authenticate, authorize } = require("../../middleware/auth");
const c = require("./cart.controller");

router.use(authenticate, authorize("CUSTOMER"));

router.get("/", c.show);
router.delete("/", c.clear);
router.post("/items", c.addItem);
router.patch("/items/:id", c.updateItem);
router.delete("/items/:id", c.removeItem);

module.exports = router;