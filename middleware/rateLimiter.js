const rateLimit = require("express-rate-limit");

function createLimiter({ windowMs, max, message }) {
  return rateLimit({
    windowMs,
    max,
    standardHeaders: true,
    legacyHeaders: false,
    handler: (req, res) => {
      res.status(429).json({
        success: false,
        message,
      });
    },
  });
}

const loginLimiter = createLimiter({
  windowMs: 15 * 60 * 1000,
  max: Number(process.env.LOGIN_RATE_LIMIT_MAX) || 10,
  message: "Too many login attempts, please try again later",
});

const resendVerificationLimiter = createLimiter({
  windowMs: 15 * 60 * 1000,
  max: Number(process.env.RESEND_RATE_LIMIT_MAX) || 5,
  message: "Too many verification email requests, please try again later",
});

module.exports = {
  loginLimiter,
  resendVerificationLimiter,
};
