
import "dotenv/config";

import connectDB from "./config/db.js";
import app from "./app.js";

const startServer = async () => {
  const production =
    process.env.NODE_ENV === "production";

  // Validate JWT configuration.
  if (!process.env.JWT_SECRET) {
    throw new Error(
      "JWT_SECRET is missing."
    );
  }

  if (
    production &&
    process.env.JWT_SECRET.length < 32
  ) {
    throw new Error(
      "JWT_SECRET must be at least 32 characters in production."
    );
  }

  // Validate frontend origin in production.
  if (
    production &&
    !process.env.CLIENT_URL?.trim()
  ) {
    throw new Error(
      "CLIENT_URL is required in production."
    );
  }

  // Validate server port.
  const port = Number(
    process.env.PORT || 5000
  );

  if (
    !Number.isSafeInteger(port) ||
    port < 1 ||
    port > 65535
  ) {
    throw new Error(
      "PORT must be a valid TCP port number."
    );
  }

  // Connect to MongoDB before accepting requests.
  await connectDB();

  // Start Express server.
  const server = app.listen(port, () => {
    console.log(
      "========================================"
    );

    console.log(
      "           INTERNMATCH AI"
    );

    console.log(
      "========================================"
    );

    console.log(
      `Server: http://localhost:${port}`
    );

    console.log(
      `Environment: ${
        process.env.NODE_ENV || "development"
      }`
    );

    console.log(
      "Database: Connected"
    );

    console.log(
      "Authentication: Enabled"
    );

    console.log(
      "Notification API: Registered in app.js"
    );

    console.log(
      "========================================"
    );
  });

  // Log unexpected server-level errors.
  server.on("error", (error) => {
    console.error(
      "HTTP server error:",
      error.message
    );

    process.exitCode = 1;
  });
};

startServer().catch((error) => {
  console.error(
    "Server startup failed:",
    error.message
  );

  process.exitCode = 1;
});
