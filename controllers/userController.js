async function getMe(req, res, next) {
  try {
    return res.status(200).json({
      success: true,
      message: "Profile retrieved",
      data: {
        user: req.user.toPublicProfile(),
      },
    });
  } catch (err) {
    return next(err);
  }
}

async function updateMe(req, res, next) {
  try {
    const { name, department, year } = req.body;

    if (name !== undefined) req.user.name = name.trim();
    if (department !== undefined) req.user.department = department.trim();
    if (year !== undefined) req.user.year = year === null ? null : Number(year);

    await req.user.save();

    return res.status(200).json({
      success: true,
      message: "Profile updated",
      data: {
        user: req.user.toPublicProfile(),
      },
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  getMe,
  updateMe,
};
