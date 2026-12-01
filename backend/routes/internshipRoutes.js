
import express from "express";
import mongoose from "mongoose";

import Internship from "../models/Internship.js";
import authMiddleware from "../middleware/authMiddleware.js";

import {
  withTechnicalInternshipFilter
} from "../services/technicalRelevance.js";

const router = express.Router();

router.use(authMiddleware);

const escapeRegex = (value) =>
  value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// GET /api/internships
router.get("/", async (req, res) => {
  try {
    const page = Math.min(
      10000,
      Math.max(1, Number.parseInt(req.query.page, 10) || 1)
    );

    const limit = Math.min(
      30,
      Math.max(1, Number.parseInt(req.query.limit, 10) || 10)
    );

    const search =
      typeof req.query.search === "string"
        ? req.query.search.trim().slice(0, 80)
        : "";

    const location =
      typeof req.query.location === "string"
        ? req.query.location.trim().slice(0, 80)
        : "";

    const workMode =
      typeof req.query.workMode === "string"
        ? req.query.workMode
        : "";

    
const filter =
  process.env.TECHNICAL_DISCOVERY_FILTER_ENABLED === "true"
    ? withTechnicalInternshipFilter({
        isActive: true
      })
    : { isActive: true };


    if (search) {
      const regex = new RegExp(escapeRegex(search), "i");

      filter.$or = [
        { title: regex },
        { company: regex },
        { description: regex }
      ];
    }

    if (location) {
      filter.location = new RegExp(
        escapeRegex(location),
        "i"
      );
    }

    if (["remote", "hybrid", "onsite"].includes(workMode)) {
      filter.workMode = workMode;
    }

    const days = Number.parseInt(req.query.days, 10);

    if ([7, 14, 30].includes(days)) {
      const cutoff = new Date(
        Date.now() - days * 24 * 60 * 60 * 1000
      );

      filter.firstPublishedAt = { $gte: cutoff };
    }

    const [internships, total] = await Promise.all([
      Internship.find(filter)
        .select("-description")
        .sort({
          firstPublishedAt: -1,
          firstSeenAt: -1
        })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),

      Internship.countDocuments(filter)
    ]);

    return res.status(200).json({
      success: true,
      internships,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit)
      }
    });
  } catch (error) {
    console.error("Internship list error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Unable to retrieve internships."
    });
  }
});

// GET /api/internships/:id
router.get("/:id", async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid internship ID."
      });
    }

    const internship = await Internship.findOne({
      _id: req.params.id,
      isActive: true
    }).lean();

    if (!internship) {
      return res.status(404).json({
        success: false,
        message: "Internship not found."
      });
    }

    return res.status(200).json({
      success: true,
      internship
    });
  } catch (error) {
    console.error("Internship details error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Unable to retrieve internship details."
    });
  }
});

export default router;
