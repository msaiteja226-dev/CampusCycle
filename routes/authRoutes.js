const express = require("express");
const {
  register,
  verifyEmail,
  resendVerification,
  login,
} = require("../controllers/authController");
const {
  validateRegister,
  validateVerifyEmail,
  validateResendVerification,
  validateLogin,
} = require("../middleware/validate");
const { loginLimiter, resendVerificationLimiter } = require("../middleware/rateLimiter");

const router = express.Router();

router.post("/register", validateRegister, register);
router.post("/verify-email", validateVerifyEmail, verifyEmail);
router.post("/resend-verification", resendVerificationLimiter, validateResendVerification, resendVerification);
router.post("/login", loginLimiter, validateLogin, login);

module.exports = router;
