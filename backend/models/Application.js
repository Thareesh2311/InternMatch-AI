
import mongoose from "mongoose";

export const APPLICATION_STATUSES = [
  "Applied",
  "Shortlisted",
  "Interview",
  "Offered",
  "Rejected"
];

const applicationSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true
    },

    internship: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Internship",
      required: true
    },

    company: {
      type: String,
      required: true,
      trim: true
    },

    title: {
      type: String,
      required: true,
      trim: true
    },

    location: {
      type: String,
      default: "Not specified"
    },

    applicationUrl: {
      type: String,
      required: true
    },

    source: {
      type: String,
      required: true
    },

    status: {
      type: String,
      enum: APPLICATION_STATUSES,
      default: "Applied",
      required: true
    },

    appliedAt: {
      type: Date,
      default: Date.now
    },

    notes: {
      type: String,
      default: "",
      maxlength: 2000
    }
  },
  {
    timestamps: true
  }
);

applicationSchema.index(
  {
    user: 1,
    internship: 1
  },
  {
    unique: true
  }
);

applicationSchema.index({
  user: 1,
  appliedAt: -1
});

applicationSchema.index({
  user: 1,
  status: 1,
  appliedAt: -1
});

const Application = mongoose.model(
  "Application",
  applicationSchema
);

export default Application;
