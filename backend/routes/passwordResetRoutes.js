
import express from "express";
import bcrypt from "bcryptjs";
import { randomBytes, createHash } from "node:crypto";
import { rateLimit } from "express-rate-limit";

import User from "../models/User.js";
import PasswordResetToken from "../models/PasswordResetToken.js";

import {
  sendPasswordResetEmail
} from "../services/passwordResetEmail.js";

const router = express.Router();

const RESET_EXPIRY_MS = 15 * 60 * 1000;

const GENERIC_RESPONSE = {
  success: true,
  message:
    "If an account exists for this email, a password reset link will be sent."
};

const resetLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: {
    success: false,
    message:
      "Too many requests. Please try again later."
  }
});

const hashToken = (token) =>
  createHash("sha256")
    .update(token)
    .digest("hex");

// ==================================================
// POST /api/auth/forgot-password
// ==================================================

router.post(
  "/forgot-password",
  resetLimiter,
  async (req, res) => {
    const email =
      typeof req.body?.email === "string"
        ? req.body.email.trim().toLowerCase()
        : "";

    if (
      !email ||
      email.length > 254 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
    ) {
      return res.status(400).json({
        success: false,
        message: "Enter a valid email address."
      });
    }

    try {
      const user = await User.findOne({
        email
      }).select("_id email");

      // Do not reveal whether an account exists.
      if (!user) {
        return res.status(200).json(
          GENERIC_RESPONSE
        );
      }

      // Avoid sending repeated reset emails
      // for the same account in quick succession.
      const recent = await PasswordResetToken.findOne({
        user: user._id,
        createdAt: {
          $gt: new Date(Date.now() - 60_000)
        },
        expiresAt: {
          $gt: new Date()
        }
      }).select("_id");

      if (recent) {
        return res.status(200).json(
          GENERIC_RESPONSE
        );
      }

      const rawToken =
        randomBytes(32).toString("hex");

      const tokenHash = hashToken(rawToken);

      await PasswordResetToken.deleteMany({
        user: user._id
      });

      await PasswordResetToken.create({
        user: user._id,
        tokenHash,
        expiresAt: new Date(
          Date.now() + RESET_EXPIRY_MS
        )
      });

      try {
        await sendPasswordResetEmail({
          to: user.email,
          token: rawToken
        });
      } catch (emailError) {
        console.error(
          "Password reset delivery error:",
          emailError.message
        );

        await PasswordResetToken.deleteOne({
          user: user._id,
          tokenHash
        }).catch(() => {});
      }

      return res.status(200).json(
        GENERIC_RESPONSE
      );
    } catch (error) {
      console.error(
        "Password reset request error:",
        error.name
      );

      return res.status(200).json(
        GENERIC_RESPONSE
      );
    }
  }
);

// ==================================================
// POST /api/auth/reset-password
// ==================================================

router.post(
  "/reset-password",
  resetLimiter,
  async (req, res) => {
    const { token, password } = req.body ?? {};

    if (
      typeof token !== "string" ||
      !/^[a-f0-9]{64}$/i.test(token)
    ) {
      return res.status(400).json({
        success: false,
        message:
          "Invalid or expired reset link."
      });
    }

    if (
      typeof password !== "string" ||
      password.length < 8 ||
      Buffer.byteLength(password, "utf8") > 72
    ) {
      return res.status(400).json({
        success: false,
        message:
          "Use a password of at least 8 characters and at most 72 UTF-8 bytes."
      });
    }

    try {
      // Hash before consuming the one-time token.
      const hashedPassword =
        await bcrypt.hash(password, 12);

      // Atomically consume the reset token.
      // The same token cannot be used twice.
      const reset = await PasswordResetToken
        .findOneAndDelete({
          tokenHash: hashToken(token),
          expiresAt: {
            $gt: new Date()
          }
        });

      if (!reset) {
        return res.status(400).json({
          success: false,
          message:
            "Invalid or expired reset link. Request a new one."
        });
      }

      // Direct update avoids accidentally hashing
      // the password again in pre-save middleware.
      const result = await User.updateOne(
        {
          _id: reset.user
        },
        {
          $set: {
            password: hashedPassword,
            passwordChangedAt: new Date()
          }
        },
        {
          runValidators: true
        }
      );

      if (result.matchedCount !== 1) {
        return res.status(400).json({
          success: false,
          message:
            "Unable to reset password. Request a new link."
        });
      }

      return res.status(200).json({
        success: true,
        message:
          "Password updated successfully. Sign in with your new password."
      });
    } catch (error) {
      console.error(
        "Password reset error:",
        error.name
      );

      return res.status(500).json({
        success: false,
        message:
          "Unable to reset password. Please request a new link."
      });
    }
  }
);

export default router;
