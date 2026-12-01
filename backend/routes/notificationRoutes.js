
import express from "express";
import mongoose from "mongoose";

import Notification from "../models/Notification.js";

import authMiddleware from "../middleware/authMiddleware.js";

const router = express.Router();

router.use(authMiddleware);

// GET /api/notifications
router.get("/", async (req, res) => {
  try {
    const filter = {
      user: req.user._id
    };

    const [
      notifications,
      unreadCount
    ] = await Promise.all([
      Notification.find(filter)
        .sort({
          createdAt: -1,
          _id: -1
        })
        .limit(30)
        .select("-__v -eventKey")
        .lean(),

      Notification.countDocuments({
        ...filter,
        readAt: null
      })
    ]);

    return res.json({
      success: true,
      notifications,
      unreadCount
    });
  } catch (error) {
    console.error(
      "Notification list failed:",
      error.name
    );

    return res.status(500).json({
      success: false,
      message:
        "Unable to load notifications."
    });
  }
});

// PATCH /api/notifications/read-all
router.patch("/read-all", async (req, res) => {
  try {
    const result =
      await Notification.updateMany(
        {
          user: req.user._id,
          readAt: null
        },
        {
          $set: {
            readAt: new Date()
          }
        }
      );

    return res.json({
      success: true,
      updated: result.modifiedCount
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message:
        "Unable to mark notifications as read."
    });
  }
});

// PATCH /api/notifications/:id/read
router.patch("/:id/read", async (req, res) => {
  if (
    !mongoose.isValidObjectId(
      req.params.id
    )
  ) {
    return res.status(400).json({
      success: false,
      message: "Invalid notification ID."
    });
  }

  try {
    const notification =
      await Notification.findOneAndUpdate(
        {
          _id: req.params.id,
          user: req.user._id,
          readAt: null
        },
        {
          $set: {
            readAt: new Date()
          }
        },
        {
          returnDocument: "after"
        }
      ).lean();

    if (!notification) {
      const existing =
        await Notification.findOne({
          _id: req.params.id,
          user: req.user._id
        })
          .select("_id")
          .lean();

      if (!existing) {
        return res.status(404).json({
          success: false,
          message:
            "Notification not found."
        });
      }
    }

    return res.json({
      success: true
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message:
        "Unable to update notification."
    });
  }
});

export default router;
