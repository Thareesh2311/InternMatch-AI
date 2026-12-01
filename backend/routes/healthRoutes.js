import express from "express";
import mongoose from "mongoose";

const router = express.Router();

router.get("/", (req, res) => {
  const databaseConnected =
    mongoose.connection.readyState === 1;

  res.status(databaseConnected ? 200 : 503).json({
    success: databaseConnected,
    message: databaseConnected
      ? "InternMatch AI backend is running successfully"
      : "Backend is running, but MongoDB is not connected",
    server: "Online",
    database: databaseConnected ? "Connected" : "Disconnected",
    timestamp: new Date().toISOString()
  });
});

export default router;