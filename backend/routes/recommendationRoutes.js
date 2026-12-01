
import express from "express";
import { performance } from "node:perf_hooks";

import Resume from "../models/Resume.js";
import Internship from "../models/Internship.js";
import authMiddleware from "../middleware/authMiddleware.js";

import {
  extractSkills
} from "../services/resumeMatcher.js";

import {
  rankRecommendationPage
} from "../services/recommendationRanking.js";

import {
  withTechnicalInternshipFilter
} from "../services/technicalRelevance.js";

const router = express.Router();

router.use(authMiddleware);

const escapeRegex = (value) =>
  value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const TECHNICAL_ROLE =
  /\b(?:ai|ml|machine[\s-]+learning|deep[\s-]+learning|artificial[\s-]+intelligence|data|analyst|analytics|engineering|engineer|developer|software|python|research|robotics?|hardware|devops|cloud|back[\s-]?end|front[\s-]?end|full[\s-]?stack|automation|quality[\s-]+assurance|qa|qae|sdet|test(?:ing)?|nlp|llm|cyber|technology|information[\s-]+technology|web|it)\b/i;

const INDIA_LOCATION =
  /\b(?:india|bengaluru|bangalore|hyderabad|chennai|pune|mumbai|delhi|noida|gurugram|gurgaon|kolkata|kochi|ahmedabad)\b/i;

const MAX_CANDIDATES = 2000;

const PERF_LOGS_ENABLED =
  process.env.RECOMMENDATION_PERF_LOGS === "true";

const roundMs = (start, end) =>
  Number((end - start).toFixed(2));

router.get("/internships", async (req, res) => {
  const startedAt = performance.now();

  try {
    const resume = await Resume.findOne({
      user: req.user._id
    })
      .sort({ createdAt: -1 })
      .select("parsingStatus extractedText")
      .lean();

    const resumeLookupDoneAt = performance.now();

    if (!resume) {
      return res.status(404).json({
        success: false,
        message:
          "Upload a resume to get recommendations."
      });
    }

    if (
      resume.parsingStatus !== "completed" ||
      !resume.extractedText?.trim()
    ) {
      return res.status(409).json({
        success: false,
        message:
          "Your latest resume has no extracted text. Upload a readable PDF or DOCX."
      });
    }

    const resumeSkills = extractSkills(
      resume.extractedText
    );

    if (resumeSkills.length === 0) {
      return res.status(422).json({
        success: false,
        message:
          "No supported technical skills were detected in the resume."
      });
    }

    const page = Math.max(
      1,
      Number.parseInt(req.query.page, 10) || 1
    );

    const limit = Math.min(
      30,
      Math.max(
        1,
        Number.parseInt(req.query.limit, 10) || 10
      )
    );


const filter =
  process.env.TECHNICAL_DISCOVERY_FILTER_ENABLED === "true"
    ? withTechnicalInternshipFilter({
        isActive: true
      })
    : {
        isActive: true,
        title: TECHNICAL_ROLE
      };


    if (req.query.indiaOnly !== "false") {
      filter.location = INDIA_LOCATION;
    }

    if (
      typeof req.query.location === "string" &&
      req.query.location.trim()
    ) {
      const location = req.query.location
        .trim()
        .slice(0, 80);

      filter.location = new RegExp(
        escapeRegex(location),
        "i"
      );
    }

    if (
      ["remote", "hybrid", "onsite"].includes(
        req.query.workMode
      )
    ) {
      filter.workMode = req.query.workMode;
    }

    if (
      typeof req.query.search === "string" &&
      req.query.search.trim()
    ) {
      const search = new RegExp(
        escapeRegex(
          req.query.search.trim().slice(0, 80)
        ),
        "i"
      );

      filter.$or = [
        { title: search },
        { company: search },
        { description: search }
      ];
    }

    const days = Number.parseInt(
      req.query.days,
      10
    );

    if ([7, 14, 30].includes(days)) {
      filter.firstPublishedAt = {
        $gte: new Date(
          Date.now() - days * 86400000
        )
      };
    }

    const candidateQueryStartedAt =
      performance.now();

    const candidates = await Internship.find(
      filter
    )
      .sort({ firstSeenAt: -1 })
      .limit(MAX_CANDIDATES + 1)
      .lean();

    const candidateQueryDoneAt =
      performance.now();

    const truncated =
      candidates.length > MAX_CANDIDATES;

    const {
      internships,
      total
    } = rankRecommendationPage(
      candidates.slice(0, MAX_CANDIDATES),
      resumeSkills,
      page,
      limit
    );

    const rankingDoneAt = performance.now();

    if (PERF_LOGS_ENABLED) {
      console.info(
        "[recommendations:performance]",
        {
          resumeLookupMs: roundMs(
            startedAt,
            resumeLookupDoneAt
          ),

          resumeSkillAndFilterMs: roundMs(
            resumeLookupDoneAt,
            candidateQueryStartedAt
          ),

          candidateQueryMs: roundMs(
            candidateQueryStartedAt,
            candidateQueryDoneAt
          ),

          rankingMs: roundMs(
            candidateQueryDoneAt,
            rankingDoneAt
          ),

          serverProcessingMs: roundMs(
            startedAt,
            rankingDoneAt
          ),

          candidatesScored: Math.min(
            candidates.length,
            MAX_CANDIDATES
          ),

          matchedCount: total,
          returnedCount: internships.length
        }
      );
    }

    return res.status(200).json({
      success: true,

      resumeId: resume._id,
      resumeSkills,

      rankingMethod:
        "weighted_keyword_overlap_v2",

      rankingLimited: truncated,

      internships,

      pagination: {
        page,
        limit,
        total,
        totalPages:
          Math.ceil(total / limit)
      }
    });
  } catch (error) {
    console.error(
      "Recommendation error:",
      error.message
    );

    return res.status(500).json({
      success: false,
      message:
        "Unable to generate recommendations."
    });
  }
});

export default router;
