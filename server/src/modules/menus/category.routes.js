const router = require("express").Router();
const c = require("./category.controller");

router.get("/", c.listCategories);
router.post("/", c.createCategory);
router.patch("/:id", c.updateCategory);
router.delete("/:id", c.deleteCategory);

module.exports = router;