const router = require("express").Router();
const { searchMenus } = require("./menu.public.controller");

// publik, gak perlu login
router.get("/", searchMenus);

module.exports = router;