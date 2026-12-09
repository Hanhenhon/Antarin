const router = require("express").Router();
const { authenticate, authorize } = require("../../middleware/auth");
const { uploadDocument, checkDocument } = require("../../middleware/upload");
const { registerRestaurant, myRestaurant } = require("./restaurant.controller");

// multipart/form-data, file dikirim di field "document"
router.post("/register", uploadDocument.single("document"), checkDocument, registerRestaurant);
router.get("/me", authenticate, authorize("RESTAURANT"), myRestaurant);

module.exports = router;