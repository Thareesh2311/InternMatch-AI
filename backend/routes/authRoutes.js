
import express from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";

import User from "../models/User.js";
import authMiddleware from "../middleware/authMiddleware.js";

import {
  validateLogin,
  validateRegistration
} from "../utils/authValidation.js";

const router = express.Router();

const generateToken = (userId) =>
  jwt.sign(
    {
      id: String(userId)
    },
    process.env.JWT_SECRET,
    {
      algorithm: "HS256",
      expiresIn:
        process.env.JWT_EXPIRES_IN || "7d"
    }
  );

const publicUser = (user) => ({
  id: user._id,
  name: user.name,
  email: user.email
});

router.post("/register", async (req, res) => {
  const parsed = validateRegistration(
    req.body
  );

  if (parsed.error) {
    return res.status(400).json({
      success: false,
      message: parsed.error
    });
  }

  const {
    name,
    email,
    password
  } = parsed.value;

  try {
    const existingUser =
      await User.exists({
        email
      });

    if (existingUser) {
      return res.status(409).json({
        success: false,
        message:
          "An account with this email already exists."
      });
    }

    const hashedPassword =
      await bcrypt.hash(password, 12);

    const user = await User.create({
      name,
      email,
      password: hashedPassword
    });

    return res.status(201).json({
      success: true,
      message: "Registration successful.",
      token: generateToken(user._id),
      user: publicUser(user)
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message:
          "An account with this email already exists."
      });
    }

    console.error(
      "Registration failed:",
      error.name
    );

    return res.status(500).json({
      success: false,
      message:
        "Registration failed. Please try again."
    });
  }
});

router.post("/login", async (req, res) => {
  const parsed = validateLogin(
    req.body
  );

  if (parsed.error) {
    return res.status(400).json({
      success: false,
      message: parsed.error
    });
  }

  const { email, password } = parsed.value;

  try {
    const user = await User.findOne({
      email
    }).select("+password");

    if (
      !user ||
      !(await bcrypt.compare(
        password,
        user.password
      ))
    ) {
      return res.status(401).json({
        success: false,
        message:
          "Invalid email or password."
      });
    }

    return res.status(200).json({
      success: true,
      message: "Login successful.",
      token: generateToken(user._id),
      user: publicUser(user)
    });
  } catch (error) {
    console.error(
      "Login failed:",
      error.name
    );

    return res.status(500).json({
      success: false,
      message:
        "Unable to log in. Please try again."
    });
  }
});

router.get(
  "/me",
  authMiddleware,
  async (req, res) =>
    res.status(200).json({
      success: true,
      user: {
        ...publicUser(req.user),
        createdAt: req.user.createdAt
      }
    })
);

export default router;
