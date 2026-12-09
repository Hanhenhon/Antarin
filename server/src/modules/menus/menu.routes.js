const router = require("express").Router();
const { uploadPhoto } = require("../../middleware/uploadImage");
const menu = require("./menu.controller");
const variant = require("./variant.controller");

router.get("/", menu.listMenus);
router.post("/", menu.createMenu);
router.get("/:id", menu.getMenu);
router.patch("/:id", menu.updateMenu);
router.delete("/:id", menu.deleteMenu);

router.put("/:id/photo", uploadPhoto, menu.setPhoto);
router.delete("/:id/photo", menu.removePhoto);

router.post("/:id/variants", variant.createVariant);
router.patch("/:id/variants/:variantId", variant.updateVariant);
router.delete("/:id/variants/:variantId", variant.deleteVariant);

module.exports = router;