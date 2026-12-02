
import mongoose from "mongoose";

const passwordResetTokenSchema =
  new mongoose.Schema(
    {
      // User requesting the password reset
      user: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true,
        unique: true,
        index: true
      },

      // SHA-256 hash of the reset token
      // Never store the raw reset token.
      tokenHash: {
        type: String,
        required: true,
        unique: true
      },

      // Reset link expiration time
      expiresAt: {
        type: Date,
        required: true
      }
    },
    {
      timestamps: true
    }
  );

// MongoDB automatically removes expired tokens.
// TTL cleanup can be delayed, so the reset API
// must also check expiresAt when validating tokens.

passwordResetTokenSchema.index(
  { expiresAt: 1 },
  { expireAfterSeconds: 0 }
);

// Prevent model recompilation errors.
const PasswordResetToken =
  mongoose.models.PasswordResetToken ||
  mongoose.model(
    "PasswordResetToken",
    passwordResetTokenSchema
  );

export default PasswordResetToken;
