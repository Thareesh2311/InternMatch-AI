
import { convert } from "html-to-text";

import Internship from "../models/Internship.js";

import {
  selectTechnicalImportCandidates,
  persistQualityNewOnly
} from "./importQualityPersistence.js";

import {
  requireCompleteRows,
  requireNonEmptyFeed,
  uniqueByExternalId,
  validateBoardToken
} from "./importSafety.js";

import {
  prepareBoardSyncRetirements
} from "./boardSyncGuard.js";

const INTERN_TITLE =
  /\b(intern(ship)?|trainee|apprentice|co[\s-]?op|student researcher)\b/i;

const fetchJson = async (url) => {
  const response = await fetch(url, {
    headers: {
      Accept: "application/json"
    },
    signal: AbortSignal.timeout(15000)
  });

  if (!response.ok) {
    throw new Error(
      `Greenhouse API returned HTTP ${response.status}`
    );
  }

  return response.json();
};

const parseDate = (value) => {
  if (!value) return null;

  const date = new Date(value);

  return Number.isNaN(date.getTime())
    ? null
    : date;
};

const getWorkMode = (location) => {
  if (/\bhybrid\b/i.test(location)) {
    return "hybrid";
  }

  if (/\bremote\b/i.test(location)) {
    return "remote";
  }

  if (
    /\b(on[- ]?site|in[- ]?office)\b/i.test(
      location
    )
  ) {
    return "onsite";
  }

  return "unspecified";
};

const normalizeJob = (
  job,
  boardToken,
  company,
  syncTime
) => {
  if (
    !job.id ||
    !job.title ||
    !INTERN_TITLE.test(job.title)
  ) {
    return null;
  }

  if (job.internal_job_id === null) {
    return null;
  }

  let applicationUrl;

  try {
    const url = new URL(job.absolute_url);

    if (url.protocol !== "https:") {
      return null;
    }

    applicationUrl = url.toString();
  } catch {
    return null;
  }

  const location = String(
    job.location?.name || "Not specified"
  ).trim();

  const description = convert(
    job.content || "",
    {
      wordwrap: false
    }
  ).slice(0, 50000);

  return {
    source: "greenhouse",
    sourceBoard: boardToken,
    externalId: String(job.id),
    title: String(job.title).trim(),
    company,
    location,
    workMode: getWorkMode(location),
    description,
    applicationUrl,

    stipend: null,
    stipendCurrency: null,

    firstPublishedAt: parseDate(
      job.first_published
    ),

    sourceUpdatedAt: parseDate(
      job.updated_at
    ),

    lastSyncedAt: syncTime,
    isActive: true
  };
};

export const syncGreenhouseBoard = async (
  boardToken,
  options = {}
) => {
  validateBoardToken(boardToken);

  if (
    !options ||
    typeof options !== "object" ||
    Array.isArray(options)
  ) {
    throw new TypeError(
      "Invalid Greenhouse sync options."
    );
  }

  const qualityMode =
    process.env.TECHNICAL_IMPORT_FILTER_ENABLED ===
    "true";

  if (
    !qualityMode &&
    options.qualityApplyConfirmation != null
  ) {
    throw new Error(
      "Quality confirmation requires technical import mode."
    );
  }

  const baseUrl =
    `https://boards-api.greenhouse.io/v1/boards/${boardToken}`;

  const [board, response] = await Promise.all([
    fetchJson(baseUrl),
    fetchJson(
      `${baseUrl}/jobs?content=true`
    )
  ]);

  if (
    typeof board?.name !== "string" ||
    !board.name.trim() ||
    !Array.isArray(response?.jobs)
  ) {
    throw new Error(
      "Unexpected Greenhouse API response."
    );
  }

  if (
    typeof response.meta?.total === "number" &&
    response.jobs.length < response.meta.total
  ) {
    throw new Error(
      "Incomplete job feed. Sync cancelled."
    );
  }

  requireNonEmptyFeed(
    response.jobs,
    "Greenhouse"
  );

  requireCompleteRows(
    response.jobs,
    "Greenhouse",
    (job) =>
      job &&
      job.id &&
      typeof job.title === "string" &&
      job.title.trim()
  );

  const syncTime = new Date();

  // ------------------------------------------
  // QUALITY MODE: PREVIEW / INSERT NEW ONLY
  // ------------------------------------------

  if (qualityMode) {
    const plan =
      selectTechnicalImportCandidates(
        "greenhouse",
        response.jobs
      );

    const normalized =
      plan.approvedPostings.map(
        (job) =>
          normalizeJob(
            job,
            boardToken,
            board.name.trim(),
            syncTime
          )
      );

    if (
      normalized.some(
        (job) => job === null
      )
    ) {
      throw new Error(
        "Approved Greenhouse job failed normalization."
      );
    }

    const quality =
      await persistQualityNewOnly({
        source: "greenhouse",
        board: boardToken,
        internships: normalized,

        applyConfirmation:
          options.qualityApplyConfirmation ??
          null
      });

    return {
      source: "greenhouse",
      board: boardToken,
      company: board.name,
      totalJobs: response.jobs.length,
      matchingInternships: normalized.length,
      syncedAt: syncTime,

      quality: {
        ...quality,
        skipped: plan.skipped.length,
        review: plan.review.length
      }
    };
  }

  // ------------------------------------------
  // LEGACY FULL-BOARD SYNC
  // Original retirement guard retained.
  // ------------------------------------------

  const eligible = response.jobs.filter(
    (job) =>
      job.internal_job_id !== null &&
      INTERN_TITLE.test(job.title)
  );

  const normalized = eligible.map(
    (job) =>
      normalizeJob(
        job,
        boardToken,
        board.name.trim(),
        syncTime
      )
  );

  if (
    normalized.some(
      (job) => job === null
    )
  ) {
    throw new Error(
      "Greenhouse internship has no valid posting URL. Sync cancelled."
    );
  }

  const internships =
    uniqueByExternalId(normalized);

  const idsToDeactivate =
    await prepareBoardSyncRetirements({
      source: "greenhouse",
      board: boardToken,

      incomingIds: internships.map(
        (job) => job.externalId
      )
    });

  const operations = internships.map(
    (internship) => ({
      updateOne: {
        filter: {
          source: internship.source,
          sourceBoard: internship.sourceBoard,
          externalId: internship.externalId
        },

        update: {
          $set: internship,

          $setOnInsert: {
            firstSeenAt: syncTime
          }
        },

        upsert: true
      }
    })
  );

  if (operations.length > 0) {
    await Internship.bulkWrite(operations);
  }

  if (idsToDeactivate.length > 0) {
    await Internship.updateMany(
      {
        source: "greenhouse",
        sourceBoard: boardToken,
        isActive: true,

        externalId: {
          $in: idsToDeactivate
        }
      },

      {
        $set: {
          isActive: false,
          lastSyncedAt: syncTime
        }
      }
    );
  }

  return {
    board: boardToken,
    company: board.name,
    totalJobs: response.jobs.length,
    matchingInternships: internships.length,
    syncedAt: syncTime
  };
};
