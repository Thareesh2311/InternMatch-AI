
import mongoose from "mongoose";

const internshipSchema = new mongoose.Schema(
  {
    source: {
      type: String,
      required: true,
      enum: ["greenhouse", "lever", "ashby"]
    },

    sourceBoard: {
      type: String,
      required: true
    },

    externalId: {
      type: String,
      required: true
    },

    title: {
      type: String,
      required: true,
      trim: true
    },

    company: {
      type: String,
      required: true,
      trim: true
    },

    location: {
      type: String,
      default: "Not specified"
    },

    workMode: {
      type: String,
      enum: [
        "remote",
        "hybrid",
        "onsite",
        "unspecified"
      ],
      default: "unspecified"
    },

    description: {
      type: String,
      default: ""
    },

    applicationUrl: {
      type: String,
      required: true
    },

    stipend: {
      type: Number,
      default: null
    },

    stipendCurrency: {
      type: String,
      default: null
    },

    firstPublishedAt: {
      type: Date,
      default: null
    },

    sourceUpdatedAt: {
      type: Date,
      default: null
    },

    firstSeenAt: {
      type: Date,
      default: Date.now
    },

    lastSyncedAt: {
      type: Date,
      default: Date.now
    },

    isActive: {
      type: Boolean,
      default: true
    }
  },
  { timestamps: true }
);

internshipSchema.index(
  {
    source: 1,
    sourceBoard: 1,
    externalId: 1
  },
  { unique: true }
);

internshipSchema.index({
  isActive: 1,
  firstPublishedAt: -1
});

const Internship = mongoose.model(
  "Internship",
  internshipSchema
);

export default Internship;
