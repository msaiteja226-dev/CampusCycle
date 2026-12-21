const express = require("express");
const { createReport } = require("../controllers/reportController");
const { protect, requireVerified, authorize } = require("../middleware/auth");

const router = express.Router();

router.post("/", protect, requireVerified, authorize("student"), createReport);

module.exports = router;
