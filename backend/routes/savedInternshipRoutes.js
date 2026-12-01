
import express from "express";
import mongoose from "mongoose";

import Internship from "../models/Internship.js";
import SavedInternship from "../models/SavedInternship.js";

import authMiddleware from "../middleware/authMiddleware.js";

import {
  recordNotificationSafely
} from "../services/notificationService.js";

import {
  escapeRegex,
  isObjectId,
  parsePagination,
  parseSearch
} from "../utils/trackerValidation.js";

import {
  buildSavedListPipeline
} from "../services/savedListPipeline.js";

const router = express.Router();

router.use(authMiddleware);


router.get("/ids", async (req, res) => {
  try {
    const ids = await SavedInternship.distinct(
      "internship",
      {
        user: req.user._id
      }
    );

    return res.status(200).json({
      success: true,
      ids: ids.map(String)
    });
  } catch (error) {
    console.error(
      "Saved IDs error:",
      error.message
    );

    return res.status(500).json({
      success: false,
      message:
        "Unable to load saved internships."
    });
  }
});

// ======================================================
// GET /api/saved-internships
// Filtered + paginated saved internships
// ======================================================

router.get("/", async (req, res) => {
  const paging = parsePagination(req.query);

  const search = parseSearch(
    req.query.search
  );

  const location = parseSearch(
    req.query.location
  );

  const workMode =
    req.query.workMode ?? "";

  const days =
    req.query.days ?? "";

  const sort =
    req.query.sort ?? "recent";

  if (
    !paging ||
    search === null ||
    location === null ||
    ![
      "",
      "remote",
      "hybrid",
      "onsite"
    ].includes(workMode) ||
    ![
      "",
      "7",
      "14",
      "30"
    ].includes(String(days)) ||
    ![
      "recent",
      "company"
    ].includes(sort)
  ) {
    return res.status(400).json({
      success: false,
      message:
        "Invalid saved-internship filters."
    });
  }

  try {
    const match = {};

    // Search by company or job title
    if (search) {
      const regex = new RegExp(
        escapeRegex(search),
        "i"
      );

      match.$or = [
        {
          "job.title": regex
        },
        {
          "job.company": regex
        }
      ];
    }

    // Location filtering
    if (location) {
      match["job.location"] =
        new RegExp(
          escapeRegex(location),
          "i"
        );
    }

    // Work mode filtering
    if (workMode) {
      match["job.workMode"] =
        workMode;
    }

    // Publication date filtering
    if (days) {
      match["job.firstPublishedAt"] = {
        $gte: new Date(
          Date.now() -
          Number(days) * 86400000
        )
      };
    }

    // Preserve existing optimized pipeline
    const pipeline =
      buildSavedListPipeline({
        userId: req.user._id,

        internshipCollection:
          Internship.collection.name,

        joinedFilter: match,

        sort,

        skip: paging.skip,

        limit: paging.limit
      });

    const [result] =
      await SavedInternship.aggregate(
        pipeline
      );

    const total =
      result?.meta?.[0]?.total ?? 0;

    return res.status(200).json({
      success: true,

      internships:
        result?.rows ?? [],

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
      "Saved list error:",
      error.message
    );

    return res.status(500).json({
      success: false,
      message:
        "Unable to load saved internships."
    });
  }
});

router.post("/", async (req, res) => {
  const internshipId =
    req.body?.internshipId;

  if (!isObjectId(internshipId)) {
    return res.status(400).json({
      success: false,
      message:
        "A valid internshipId is required."
    });
  }

  try {
    // Only active internships can be newly saved.
    const internship =
      await Internship.findOne({
        _id: internshipId,
        isActive: true
      })
        .select(
          "_id title company"
        )
        .lean();

    if (!internship) {
      return res.status(404).json({
        success: false,
        message:
          "Active internship not found."
      });
    }

    // Upsert ensures that one user cannot
    // save the same internship twice.
    const saveResult =
      await SavedInternship.updateOne(
        {
          user: req.user._id,

          internship:
            internship._id
        },

        {
          $setOnInsert: {
            user: req.user._id,

            internship:
              internship._id,

            savedAt: new Date()
          }
        },

        {
          upsert: true
        }
      );

    if (
      saveResult.upsertedCount === 1
    ) {
      await recordNotificationSafely({
        userId: req.user._id,

        // Unique event identity prevents
        // duplicate notifications.
        eventKey:
          `saved:${internship._id}`,

        type:
          "internship_saved",

        title:
          "Internship saved successfully",

        message:
          `${internship.title} at ${internship.company} was added to your saved internships.`,

        url:
          "/saved-internships"
      });
    }

    // Preserve existing response structure.
    return res.status(200).json({
      success: true,
      saved: true,
      internshipId
    });
  } catch (error) {
    // Concurrent requests may attempt
    // to save the same internship.
    if (error.code === 11000) {
      return res.status(200).json({
        success: true,
        saved: true,
        internshipId
      });
    }

    console.error(
      "Save internship error:",
      error.message
    );

    return res.status(500).json({
      success: false,
      message:
        "Unable to save internship."
    });
  }
});


router.delete(
  "/:internshipId",
  async (req, res) => {
    if (
      !isObjectId(
        req.params.internshipId
      )
    ) {
      return res.status(400).json({
        success: false,
        message:
          "Invalid internship ID."
      });
    }

    try {
      const internshipObjectId =
        new mongoose.Types.ObjectId(
          req.params.internshipId
        );

      const result =
        await SavedInternship.deleteOne({
          user: req.user._id,

          internship:
            internshipObjectId
        });

      return res.status(200).json({
        success: true,

        removed:
          result.deletedCount > 0
      });
    } catch (error) {
      console.error(
        "Unsave error:",
        error.message
      );

      return res.status(500).json({
        success: false,
        message:
          "Unable to remove saved internship."
      });
    }
  }
);

export default router;
