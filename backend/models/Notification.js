
import mongoose from "mongoose";

const notificationSchema =
  new mongoose.Schema(
    {
      user: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true,
        index: true
      },

      eventKey: {
        type: String,
        required: true,
        maxlength: 120
      },

      type: {
        type: String,
        required: true,
        enum: [
          "resume_ready",
          "resume_failed",
          "internship_saved",
          "application_recorded"
        ]
      },

      title: {
        type: String,
        required: true,
        maxlength: 120
      },

      message: {
        type: String,
        required: true,
        maxlength: 300
      },

      url: {
        type: String,
        required: true
      },

      readAt: {
        type: Date,
        default: null
      }
    },
    { timestamps: true }
  );

notificationSchema.index(
  { user: 1, eventKey: 1 },
  { unique: true }
);

notificationSchema.index({
  user: 1,
  createdAt: -1
});

export default mongoose.models.Notification ||
  mongoose.model(
    "Notification",
    notificationSchema
  );
