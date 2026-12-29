const express = require("express");
const {
  getRequests,
  updateRequestStatus,
  confirmHandover,
} = require("../controllers/requestController");
const { protect } = require("../middleware/auth");
const { validateObjectIdParam } = require("../middleware/validate");

const router = express.Router();

router.use(protect);

router.get("/", getRequests);
router.patch("/:id/status", validateObjectIdParam("id"), updateRequestStatus);
router.post("/:id/confirm", validateObjectIdParam("id"), confirmHandover);

module.exports = router;
