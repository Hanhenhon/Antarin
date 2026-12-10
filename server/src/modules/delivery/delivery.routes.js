const router = require("express").Router();
const { loadApprovedDriver } = require("../../middleware/approvedDriver");
const { uploadPhoto } = require("../../middleware/uploadImage");
const { 
  getAvailableOrders, 
  acceptOrder, 
  rejectOrder, 
  pickupOrder, 
  deliverOrder, 
  uploadProof, 
  completeDelivery 
} = require("./delivery.controller");

// semua route di bawah wajib driver APPROVED + aktif
router.use(loadApprovedDriver);

router.get("/available", getAvailableOrders);
router.post("/:id/accept", acceptOrder);
router.post("/:id/reject", rejectOrder);
router.post("/:id/pickup", pickupOrder);
router.post("/:id/deliver", deliverOrder);
router.post("/:id/proof", uploadPhoto, uploadProof);
router.post("/:id/complete", completeDelivery);

module.exports = router;