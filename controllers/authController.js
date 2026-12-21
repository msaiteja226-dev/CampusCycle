const bcrypt = require("bcryptjs");
const User = require("../models/User");
const {
  BadRequestError,
  UnauthorizedError,
  ForbiddenError,
  ConflictError,
} = require("../middleware/errorHandler");
const {
  hashToken,
  generateVerificationToken,
  signAccessToken,
} = require("../utils/tokens");
const { sendVerificationEmail } = require("../utils/email");

async function register(req, res, next) {
  try {
    const { name, email, password, department, year } = req.body;
    const normalizedEmail = email.trim().toLowerCase();

    const existing = await User.findOne({ email: normalizedEmail });
    if (existing) {
      throw new ConflictError("Email is already registered");
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const { rawToken, tokenHash, expiresAt } = generateVerificationToken();

    const user = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      passwordHash,
      role: "student",
      department: typeof department === "string" ? department.trim() : "",
      year: year !== undefined && year !== null ? Number(year) : null,
      verifiedAt: null,
      isActive: true,
      verificationTokenHash: tokenHash,
      verificationTokenExpiresAt: expiresAt,
    });

    await sendVerificationEmail({
      to: user.email,
      name: user.name,
      rawToken,
    });

    return res.status(201).json({
      success: true,
      message: "Account created. Please verify your college email.",
      data: {
        user: user.toPublicProfile(),
      },
    });
  } catch (err) {
    return next(err);
  }
}

async function verifyEmail(req, res, next) {
  try {
    const rawToken = String(req.body?.token || req.query?.token || "").trim();
    if (!rawToken) {
      throw new BadRequestError("Verification token is required");
    }

    const tokenHash = hashToken(rawToken);
    const now = new Date();

    const user = await User.findOneAndUpdate(
      {
        verificationTokenHash: tokenHash,
        verificationTokenExpiresAt: { $gt: now },
        verifiedAt: null,
      },
      {
        $set: {
          verifiedAt: now,
          verificationTokenHash: null,
          verificationTokenExpiresAt: null,
        },
      },
      { new: true }
    );

    if (!user) {
      throw new BadRequestError("Invalid or expired verification token");
    }

    return res.status(200).json({
      success: true,
      message: "Email verified successfully",
      data: {
        user: user.toPublicProfile(),
      },
    });
  } catch (err) {
    return next(err);
  }
}

async function resendVerification(req, res, next) {
  try {
    const normalizedEmail = req.body.email.trim().toLowerCase();
    const user = await User.findOne({ email: normalizedEmail });

    if (user && user.isActive && !user.verifiedAt) {
      const { rawToken, tokenHash, expiresAt } = generateVerificationToken();
      user.verificationTokenHash = tokenHash;
      user.verificationTokenExpiresAt = expiresAt;
      await user.save();

      await sendVerificationEmail({
        to: user.email,
        name: user.name,
        rawToken,
      });
    }

    return res.status(200).json({
      success: true,
      message: "If an unverified account exists for that email, a verification link has been sent.",
    });
  } catch (err) {
    return next(err);
  }
}

async function login(req, res, next) {
  try {
    const normalizedEmail = req.body.email.trim().toLowerCase();
    const { password } = req.body;

    const user = await User.findOne({ email: normalizedEmail }).select("+passwordHash");
    if (!user) {
      throw new UnauthorizedError("Invalid credentials");
    }

    const isMatch = await bcrypt.compare(password, user.passwordHash);
    if (!isMatch) {
      throw new UnauthorizedError("Invalid credentials");
    }

    if (!user.isActive) {
      throw new ForbiddenError("Account is suspended");
    }

    const token = signAccessToken(user);

    return res.status(200).json({
      success: true,
      message: "Login successful",
      data: {
        token,
        user: user.toPublicProfile(),
      },
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  register,
  verifyEmail,
  resendVerification,
  login,
};
