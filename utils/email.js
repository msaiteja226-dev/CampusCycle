const nodemailer = require("nodemailer");

function isSmtpConfigured() {
  return Boolean(
    process.env.SMTP_HOST &&
      process.env.SMTP_USER &&
      process.env.SMTP_PASS
  );
}

async function sendVerificationEmail({ to, name, rawToken }) {
  const baseUrl = (process.env.APP_BASE_URL || "http://localhost:3000").replace(/\/+$/, "");
  const verificationLink = `${baseUrl}/api/auth/verify-email?token=${rawToken}`;

  if (!isSmtpConfigured()) {
    console.log(`[CampusCycle] Verification link for ${to}: ${verificationLink}`);
    return { delivered: false, mode: "console", verificationLink };
  }

  const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT) || 587,
    secure: process.env.SMTP_SECURE === "true",
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
  });

  await transporter.sendMail({
    from: process.env.SMTP_FROM || "no-reply@campuscycle.local",
    to,
    subject: "Verify your CampusCycle college email",
    text: `Hello ${name},\n\nVerify your CampusCycle account using this link:\n${verificationLink}\n\nThis link expires soon and can only be used once.`,
  });

  return { delivered: true, mode: "smtp" };
}

module.exports = {
  sendVerificationEmail,
  isSmtpConfigured,
};
