
import { rateLimit } from "express-rate-limit";

const createLimiter = (windowMs, limitCount, message) =>
  rateLimit({
    windowMs,
    limit: limitCount,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: {
      success: false,
      message
    }
  });

export const apiLimiter = createLimiter(
  15 * 60 * 1000,
  300,
  "Too many requests. Please try again later."
);

export const loginLimiter = createLimiter(
  15 * 60 * 1000,
  10,
  "Too many login attempts. Try again in 15 minutes."
);

export const registerLimiter = createLimiter(
  60 * 60 * 1000,
  5,
  "Too many registration attempts. Try again later."
);

export const resumeLimiter = createLimiter(
  60 * 60 * 1000,
  20,
  "Resume upload limit reached. Try again later."
);
