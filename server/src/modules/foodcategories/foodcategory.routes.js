const router = require("express").Router();
const { listPublic } = require("./foodcategory.controller");

// publik, gak perlu login
router.get("/", listPublic);

module.exports = router;