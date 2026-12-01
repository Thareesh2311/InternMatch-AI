
import express from "express";

import Internship from "../models/Internship.js";
import Application from "../models/Application.js";
import authMiddleware from "../middleware/authMiddleware.js";

import {
  escapeRegex,
  isObjectId,
  parsePagination,
  parseSearch,
  isAllowedStatus
} from "../utils/trackerValidation.js";

const router = express.Router();

router.use(authMiddleware);

// GET /api/applications
router.get("/", async (req, res) => {
  const paging = parsePagination(req.query);
  const search = parseSearch(req.query.search);

  const status = req.query.status ?? "";
  const sort = req.query.sort ?? "newest";

  if (
    !paging ||
    search === null ||
    (status && !isAllowedStatus(status)) ||
    !["newest", "oldest"].includes(sort)
  ) {
    return res.status(400).json({
      success: false,
      message: "Invalid application filters."
    });
  }

  try {
    const filter = {
      user: req.user._id
    };

    if (search) {
      const regex = new RegExp(
        escapeRegex(search),
        "i"
      );

      filter.$or = [
        { title: regex },
        { company: regex }
      ];
    }

    if (status) {
      filter.status = status;
    }

    const [
      applications,
      total,
      statusGroups
    ] = await Promise.all([
      Application.find(filter)
        .sort({
          appliedAt:
            sort === "newest" ? -1 : 1,
          _id: -1
        })
        .skip(paging.skip)
        .limit(paging.limit)
        .select("-__v")
        .lean(),

      Application.countDocuments(filter),

      Application.aggregate([
        {
          $match: {
            user: req.user._id
          }
        },

        {
          $group: {
            _id: "$status",
            count: {
              $sum: 1
            }
          }
        }
      ])
    ]);

    const stats = {
      total: 0,
      Applied: 0,
      Shortlisted: 0,
      Interview: 0,
      Offered: 0,
      Rejected: 0
    };

    for (const group of statusGroups) {
      if (
        Object.hasOwn(stats, group._id)
      ) {
        stats[group._id] =
          group.count;

        stats.total +=
          group.count;
      }
    }

    return res.json({
      success: true,
      applications,
      stats,

      pagination: {
        page: paging.page,
        limit: paging.limit,
        total,
        totalPages: Math.ceil(
          total / paging.limit
        )
      }
    });
  } catch (error) {
    console.error(
      "Applications list error:",
      error.message
    );

    return res.status(500).json({
      success: false,
      message: "Unable to load applications."
    });
  }
});

// POST /api/applications
router.post("/", async (req, res) => {
  const {
    internshipId,
    confirmApplied
  } = req.body ?? {};

  if (
    !isObjectId(internshipId) ||
    confirmApplied !== true
  ) {
    return res.status(400).json({
      success: false,
      message:
        "A valid internshipId and explicit application confirmation are required."
    });
  }

  try {
    const internship =
      await Internship.findById(
        internshipId
      ).lean();

    if (!internship) {
      return res.status(404).json({
        success: false,
        message: "Internship not found."
      });
    }

    const application =
      await Application.create({
        user: req.user._id,

        internship: internship._id,

        company: internship.company,
        title: internship.title,
        location: internship.location,

        applicationUrl:
          internship.applicationUrl,

        source: internship.source,
        status: "Applied"
      });

    return res.status(201).json({
      success: true,
      application
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message:
          "This internship is already in your application tracker."
      });
    }

    console.error(
      "Application create error:",
      error.message
    );

    return res.status(500).json({
      success: false,
      message: "Unable to record application."
    });
  }
});

// PATCH /api/applications/:id
router.patch("/:id", async (req, res) => {
  if (!isObjectId(req.params.id)) {
    return res.status(400).json({
      success: false,
      message: "Invalid application ID."
    });
  }

  const body = req.body;

  if (
    !body ||
    typeof body !== "object" ||
    Array.isArray(body)
  ) {
    return res.status(400).json({
      success: false,
      message: "Invalid update data."
    });
  }

  const keys = Object.keys(body);

  if (
    keys.length === 0 ||
    keys.some(
      (key) =>
        !["status", "notes"].includes(key)
    )
  ) {
    return res.status(400).json({
      success: false,
      message:
        "Only status and notes can be updated."
    });
  }

  if (
    "status" in body &&
    !isAllowedStatus(body.status)
  ) {
    return res.status(400).json({
      success: false,
      message: "Invalid application status."
    });
  }

  if (
    "notes" in body &&
    (
      typeof body.notes !== "string" ||
      body.notes.length > 2000
    )
  ) {
    return res.status(400).json({
      success: false,
      message:
        "Notes must be at most 2000 characters."
    });
  }

  try {
    const update = {};

    if ("status" in body) {
      update.status = body.status;
    }

    if ("notes" in body) {
      update.notes =
        body.notes.trim();
    }

    const application =
      await Application.findOneAndUpdate(
        {
          _id: req.params.id,
          user: req.user._id
        },

        {
          $set: update
        },

        {
          returnDocument: "after",
          runValidators: true
        }
      ).lean();

    if (!application) {
      return res.status(404).json({
        success: false,
        message: "Application not found."
      });
    }

    return res.json({
      success: true,
      application
    });
  } catch (error) {
    console.error(
      "Application update error:",
      error.message
    );

    return res.status(500).json({
      success: false,
      message: "Unable to update application."
    });
  }
});

// DELETE /api/applications/:id
router.delete("/:id", async (req, res) => {
  if (!isObjectId(req.params.id)) {
    return res.status(400).json({
      success: false,
      message: "Invalid application ID."
    });
  }

  try {
    const result =
      await Application.deleteOne({
        _id: req.params.id,
        user: req.user._id
      });

    if (result.deletedCount === 0) {
      return res.status(404).json({
        success: false,
        message: "Application not found."
      });
    }

    return res.json({
      success: true
    });
  } catch (error) {
    console.error(
      "Application delete error:",
      error.message
    );

    return res.status(500).json({
      success: false,
      message: "Unable to delete application."
    });
  }
});

export default router;
