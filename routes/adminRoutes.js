const express = require("express");
const {
  getReports,
  reviewReport,
  hideListing,
  updateUserStatus,
  updateUserRole,
} = require("../controllers/adminController");
const { protect, authorize } = require("../middleware/auth");
const { validateObjectIdParam } = require("../middleware/validate");

const router = express.Router();

router.use(protect);

router.get("/reports", authorize("admin", "moderator"), getReports);
router.patch(
  "/reports/:id",
  authorize("admin", "moderator"),
  validateObjectIdParam("id"),
  reviewReport
);
router.patch(
  "/listings/:id/hide",
  authorize("admin", "moderator"),
  validateObjectIdParam("id"),
  hideListing
);
router.patch(
  "/users/:id/status",
  authorize("admin", "moderator"),
  validateObjectIdParam("id"),
  updateUserStatus
);
router.patch(
  "/users/:id/role",
  authorize("admin"),
  validateObjectIdParam("id"),
  updateUserRole
);

module.exports = router;
