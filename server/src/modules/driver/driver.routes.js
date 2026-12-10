const router = require("express").Router();
const prisma = require("../../config/db");
const { authenticate, authorize } = require("../../middleware/auth");
const { loadApprovedDriver } = require("../../middleware/approvedDriver");
const { uploadDriverRegister, checkDriverRegister, uploadDriverPhoto, checkDriverPhoto, uploadDriverDocuments, checkDriverDocuments } = require("../../middleware/driverUpload");
const { register, login, getProfile, updateProfile, setOnline, uploadDocuments, getStatus } = require("./driver.controller");

router.post("/register", uploadDriverRegister, checkDriverRegister, register);
router.post("/login", login);

// wajib login driver
router.use(authenticate, authorize("DRIVER"));

router.post("/login", login);

// wajib login driver
router.use(authenticate, authorize("DRIVER"));

router.get("/me", getProfile);
router.patch("/me", updateProfile);
router.put("/me/photo", uploadDriverPhoto, checkDriverPhoto, async (req, res, next) => {
  try {
    const photo = req.files?.photo?.[0];
    if (!photo) return res.status(400).json({ message: "Foto wajib diunggah" });

    const driver = await prisma.driver.update({
      where: { userId: req.user.id },
      data: { photoUrl: `/uploads/images/${photo.filename}` },
    });

    const user = await prisma.user.findUnique({ where: { id: req.user.id }, select: { email: true } });
    res.json({ driver: { ...driver, email: user.email } });
  } catch (e) {
    next(e);
  }
});
router.put("/me/documents", uploadDriverDocuments, checkDriverDocuments, uploadDocuments);
router.put("/me/online", loadApprovedDriver, setOnline);
router.get("/me/status", getStatus);
router.use("/earnings", require("./driver.earnings.routes"));
router.use("/orders", require("../delivery/delivery.routes"));

module.exports = router;