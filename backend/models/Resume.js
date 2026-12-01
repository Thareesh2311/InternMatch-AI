
import mongoose from "mongoose";

const resumeSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true
    },

    originalName: {
      type: String,
      required: true
    },

    fileName: {
      type: String,
      required: true,
      unique: true
    },

    mimeType: {
      type: String,
      required: true
    },

    size: {
      type: Number,
      required: true
    },

    uploadedAt: {
      type: Date,
      default: Date.now
    },

    extractedText: {
      type: String,
      default: ""
    },

    parsingStatus: {
      type: String,
      enum: ["pending", "completed", "failed"],
      default: "pending"
    },

    parsingError: {
      type: String,
      default: null
    },

    parsedAt: {
      type: Date,
      default: null
    },

    pageCount: {
      type: Number,
      default: null
    },

    textTruncated: {
      type: Boolean,
      default: false
    }
  },
  { timestamps: true }
);

const Resume = mongoose.model("Resume", resumeSchema);

export default Resume;
