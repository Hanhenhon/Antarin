const router = require("express").Router();
const { authenticate, authorize } = require("../../middleware/auth");
const { uploadDocument, checkDocument } = require("../../middleware/upload");
const { registerRestaurant, myRestaurant, myRestaurantStatus } = require("./restaurant.controller");
const { listRestaurants, getRestaurant } = require("./restaurant.public.controller");

// multipart/form-data, file dikirim di field "document"
router.post("/register", uploadDocument.single("document"), checkDocument, registerRestaurant);
router.get("/me", authenticate, authorize("RESTAURANT"), myRestaurant);
// status approval owner, tanpa middleware approved biar owner bisa cek statusnya
router.get("/me/status", authenticate, myRestaurantStatus);

// publik (tanpa login), harus di bawah /me
router.get("/", listRestaurants);
router.get("/:id", getRestaurant);

module.exports = router;