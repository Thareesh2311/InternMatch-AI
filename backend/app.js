
import express from "express";
import cors from "cors";
import helmet from "helmet";

import healthRoutes from "./routes/healthRoutes.js";
import authRoutes from "./routes/authRoutes.js";
import resumeRoutes from "./routes/resumeRoutes.js";
import internshipRoutes from "./routes/internshipRoutes.js";
import recommendationRoutes from "./routes/recommendationRoutes.js";
import savedInternshipRoutes from "./routes/savedInternshipRoutes.js";
import applicationRoutes from "./routes/applicationRoutes.js";
import notificationRoutes from "./routes/notificationRoutes.js";
import passwordResetRoutes from "./routes/passwordResetRoutes.js";

import {
  apiLimiter,
  loginLimiter,
  registerLimiter,
  resumeLimiter
} from "./middleware/rateLimiters.js";

const isProduction =
  process.env.NODE_ENV === "production";

const app = express();

const origins = (
  process.env.CLIENT_URL ||
  (isProduction ? "" : "http://localhost:5173")
)
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

const proxyHops = Number(
  process.env.TRUST_PROXY_HOPS || 0
);

if (
  !Number.isInteger(proxyHops) ||
  proxyHops < 0 ||
  proxyHops > 3
) {
  throw new Error(
    "TRUST_PROXY_HOPS must be an integer from 0 to 3."
  );
}

app.set("trust proxy", proxyHops);
app.disable("x-powered-by");

app.use(
  helmet({
    strictTransportSecurity: isProduction
      ? { maxAge: 15552000 }
      : false,

    contentSecurityPolicy: isProduction
      ? undefined
      : {
          directives: {
            upgradeInsecureRequests: null
          }
        }
  })
);

app.use(
  cors({
    origin(origin, callback) {
      if (!origin || origins.includes(origin)) {
        return callback(null, true);
      }

      const error = new Error(
        "Origin not allowed."
      );

      error.status = 403;
      return callback(error);
    },

    credentials: true,
    optionsSuccessStatus: 204
  })
);

app.use("/api", (req, res, next) => {
  res.set("Cache-Control", "no-store");
  next();
});

app.use("/api", apiLimiter);
app.use("/api/auth/login", loginLimiter);
app.use("/api/auth/register", registerLimiter);
app.use("/api/resume/upload", resumeLimiter);

app.use(
  express.json({
    limit: "64kb"
  })
);

app.use(
  express.urlencoded({
    extended: false,
    limit: "64kb"
  })
);

app.use("/api/health", healthRoutes);
app.use("/api/auth", authRoutes);
app.use("/api/resume", resumeRoutes);
app.use("/api/internships", internshipRoutes);
app.use(
  "/api/recommendations",
  recommendationRoutes
);
app.use(
  "/api/saved-internships",
  savedInternshipRoutes
);
app.use(
  "/api/applications",
  applicationRoutes
);

app.get("/", (_req, res) => {
  res.json({
    success: true,
    message: "InternMatch AI API"
  });
});
app.use(
  "/api/notifications",
  notificationRoutes
);
app.use("/api/auth", passwordResetRoutes);
app.use((_req, res) => {
  return res.status(404).json({
    success: false,
    message: "API endpoint not found."
  });
});

app.use((error, _req, res, next) => {
  if (res.headersSent) {
    return next(error);
  }

  const status =
    error.status || error.statusCode;

  if (
    error.type === "entity.parse.failed"
  ) {
    return res.status(400).json({
      success: false,
      message: "Invalid JSON request body."
    });
  }

  if (
    error.type === "entity.too.large"
  ) {
    return res.status(413).json({
      success: false,
      message: "Request body is too large."
    });
  }

  if (
    error.code === "LIMIT_FILE_SIZE"
  ) {
    return res.status(413).json({
      success: false,
      message: "Resume must be 5 MB or less."
    });
  }

  if (
    typeof error.code === "string" &&
    error.code.startsWith("LIMIT_")
  ) {
    return res.status(400).json({
      success: false,
      message:
        "Upload one file using the field name 'resume'."
    });
  }

  if (status === 403) {
    return res.status(403).json({
      success: false,
      message: "Request origin is not allowed."
    });
  }

  if (
    Number.isInteger(status) &&
    status >= 400 &&
    status < 500
  ) {
    return res.status(status).json({
      success: false,
      message:
        error.message || "Invalid request."
    });
  }

  console.error(
    "Unhandled API error:",
    error.name || "Error"
  );

  return res.status(500).json({
    success: false,
    message:
      "An unexpected server error occurred."
  });
});

export default app;
