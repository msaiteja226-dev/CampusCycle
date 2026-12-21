const express = require("express");
const { getMe, updateMe } = require("../controllers/userController");
const { protect } = require("../middleware/auth");
const { validateUpdateProfile } = require("../middleware/validate");

const router = express.Router();

router.get("/me", protect, getMe);
router.put("/me", protect, validateUpdateProfile, updateMe);

module.exports = router;
