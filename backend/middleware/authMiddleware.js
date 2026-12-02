
import jwt from "jsonwebtoken";
import User from "../models/User.js";

const isUserId = (value) =>
  typeof value === "string" &&
  /^[0-9a-f]{24}$/i.test(value);

export default async function authMiddleware(
  req,
  res,
  next
) {

  const authorization =
    req.get("authorization") || "";

  const match =
    /^Bearer ([A-Za-z0-9._-]+)$/.exec(
      authorization
    );

  if (!match) {
    return res.status(401).json({
      success: false,
      message:
        "Authentication required. Please sign in."
    });
  }

  let decoded;

  try {
    decoded = jwt.verify(
      match[1],
      process.env.JWT_SECRET,
      {
        algorithms: ["HS256"]
      }
    );
  } catch {
    return res.status(401).json({
      success: false,
      message:
        "Invalid or expired authentication token."
    });
  }

  if (
    !decoded ||
    typeof decoded !== "object" ||
    !isUserId(decoded.id)
  ) {
    return res.status(401).json({
      success: false,
      message:
        "Invalid authentication token."
    });
  }

  try {
    const user = await User.findById(
      decoded.id
    );

    if (!user) {
      return res.status(401).json({
        success: false,
        message:
          "Authentication required. Please sign in."
      });
    }

    if (user.passwordChangedAt) {
      const passwordChangedAt =
        new Date(
          user.passwordChangedAt
        ).getTime();

      if (
        !Number.isFinite(passwordChangedAt) ||
        !Number.isInteger(decoded.iat) ||
        decoded.iat <=
          Math.floor(
            passwordChangedAt / 1000
          )
      ) {
        return res.status(401).json({
          success: false,
          message:
            "Your password has changed. Please sign in again."
        });
      }
    }

    req.user = user;

    return next();
  } catch (error) {
    return next(error);
  }
}
