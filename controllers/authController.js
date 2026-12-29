const bcrypt = require("bcryptjs");
const User = require("../models/User");
const {
  UnauthorizedError,
  ForbiddenError,
  ConflictError,
} = require("../middleware/errorHandler");
const { signAccessToken } = require("../utils/tokens");

async function register(req, res, next) {
  try {
    const { name, email, password, department, year } = req.body;
    const normalizedEmail = email.trim().toLowerCase();

    const existing = await User.findOne({ email: normalizedEmail });
    if (existing) {
      throw new ConflictError("Email is already registered");
    }

    const passwordHash = await bcrypt.hash(password, 12);

    const user = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      passwordHash,
      role: "student",
      department: typeof department === "string" ? department.trim() : "",
      year: year !== undefined && year !== null ? Number(year) : null,
      verifiedAt: new Date(),
      isActive: true,
    });

    const token = signAccessToken(user);

    return res.status(201).json({
      success: true,
      message: "Account created successfully",
      data: {
        token,
        user: user.toPublicProfile(),
      },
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
  login,
};
