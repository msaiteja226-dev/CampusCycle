const express = require("express");
const {
  getRequests,
  updateRequestStatus,
  confirmHandover,
} = require("../controllers/requestController");
const { protect, requireVerified } = require("../middleware/auth");
const { validateObjectIdParam } = require("../middleware/validate");

const router = express.Router();

router.use(protect, requireVerified);

router.get("/", getRequests);
router.patch("/:id/status", validateObjectIdParam("id"), updateRequestStatus);
router.post("/:id/confirm", validateObjectIdParam("id"), confirmHandover);

module.exports = router;
