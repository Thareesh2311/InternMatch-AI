
import { Resend } from "resend";

export async function sendPasswordResetEmail({
  to,
  token
}) {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.RESET_EMAIL_FROM;

  const frontendOrigin =
    process.env.PASSWORD_RESET_FRONTEND_URL;

  if (!apiKey || !from || !frontendOrigin) {
    throw new Error(
      "Password reset email configuration is incomplete."
    );
  }

  const origin = new URL(frontendOrigin);

  const isLocalDevelopment =
    process.env.NODE_ENV !== "production" &&
    ["localhost", "127.0.0.1"].includes(
      origin.hostname
    );

  if (
    origin.protocol !== "https:" &&
    !isLocalDevelopment
  ) {
    throw new Error(
      "Password reset frontend URL must use HTTPS."
    );
  }

  // Fixed configured origin: never construct the
  // reset link from user-controlled request headers.
  const resetUrl = new URL(
    "/reset-password",
    origin
  );

  // A URL fragment is not sent to the frontend
  // server as part of its HTTP request.
  resetUrl.hash = `token=${token}`;

  const resend = new Resend(apiKey);

  const { error } = await resend.emails.send({
    from,
    to,
    subject: "Reset your InternMatch AI password",

    text: [
      "We received a request to reset your password.",
      "",
      "Use the following link:",
      resetUrl.toString(),
      "",
      "This link expires in 15 minutes.",
      "",
      "If you did not request this, ignore this email.",
      "Your current password remains unchanged."
    ].join("\n")
  });

  if (error) {
    throw new Error(
      "Email provider could not send reset email."
    );
  }
}
