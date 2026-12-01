
import { convert } from "html-to-text";

import Internship from "../models/Internship.js";

import {
  detectWorkMode,
  requireCompleteRows,
  requireNonEmptyFeed,
  uniqueByExternalId,
  validateBoardToken
} from "./importSafety.js";

import {
  prepareBoardSyncRetirements
} from "./boardSyncGuard.js";

import {
  selectTechnicalImportCandidates,
  persistQualityNewOnly
} from "./importQualityPersistence.js";

const INTERNSHIP_PATTERN =
  /\b(?:intern(?:ship)?|trainee|apprentice|co[\s-]?op|student researcher)\b/i;

const parseDate = (value) => {
  if (!value) return null;

  const date = new Date(value);

  return Number.isNaN(date.getTime())
    ? null
    : date;
};

const safeUrl = (value) => {
  try {
    const url = new URL(value);

    return url.protocol === "https:"
      ? url.toString()
      : null;
  } catch {
    return null;
  }
};

// Preserve retry and timeout behavior.
const getJson = async (url) => {
  const maxAttempts = 2;

  for (
    let attempt = 1;
    attempt <= maxAttempts;
    attempt++
  ) {
    try {
      const response = await fetch(url, {
        headers: {
          Accept: "application/json"
        },

        signal:
          AbortSignal.timeout(45000)
      });

      if (!response.ok) {
        const retryable = [
          429,
          500,
          502,
          503,
          504
        ].includes(response.status);

        if (
          attempt < maxAttempts &&
          retryable
        ) {
          console.warn(
            `[import] Temporary HTTP ${response.status}. ` +
            `Retrying request (${attempt}/${maxAttempts})...`
          );

          await new Promise(
            (resolve) =>
              setTimeout(resolve, 1500)
          );

          continue;
        }

        throw new Error(
          `Provider returned HTTP ${response.status}`
        );
      }

      return await response.json();
    } catch (error) {
      const isTimeout =
        error.name === "TimeoutError" ||
        error.name === "AbortError";

      const isNetworkError =
        error instanceof TypeError;

      if (
        attempt === maxAttempts ||
        (!isTimeout && !isNetworkError)
      ) {
        throw error;
      }

      console.warn(
        `[import] Temporary network failure: ${error.message}. ` +
        `Retrying (${attempt}/${maxAttempts})...`
      );

      await new Promise(
        (resolve) =>
          setTimeout(resolve, 1500)
      );
    }
  }
};

// Exact-match approval for selective Lever
// imports, including Fam's Security Intern.
const validateApprovedLeverPosting = (
  jobs,
  approved
) => {
  const requiredFields = [
    "id",
    "title",
    "team",
    "location",
    "commitment",
    "workplaceType",
    "applicationUrl"
  ];

  for (const field of requiredFields) {
    if (
      typeof approved?.[field] !== "string" ||
      !approved[field].trim()
    ) {
      throw new Error(
        `Invalid approved Lever field: ${field}`
      );
    }
  }

  const matches = jobs.filter(
    (job) =>
      String(job?.id) === approved.id
  );

  if (matches.length !== 1) {
    throw new Error(
      "Approved Lever posting not found exactly once. " +
      "Selective import cancelled."
    );
  }

  const job = matches[0];

  const actual = {
    title: job.text,
    team: job.categories?.team,
    location: job.categories?.location,
    commitment:
      job.categories?.commitment,
    workplaceType: job.workplaceType
  };

  for (const field of [
    "title",
    "team",
    "location",
    "commitment",
    "workplaceType"
  ]) {
    if (actual[field] !== approved[field]) {
      throw new Error(
        `Approved Lever posting changed: ${field}. ` +
        "Selective import cancelled."
      );
    }
  }

  const actualUrl = safeUrl(
    job.applyUrl || job.hostedUrl
  );

  const approvedUrl = safeUrl(
    approved.applicationUrl
  );

  if (
    !actualUrl ||
    !approvedUrl ||
    actualUrl !== approvedUrl
  ) {
    throw new Error(
      "Approved Lever application URL changed."
    );
  }

  if (
    !INTERNSHIP_PATTERN.test(
      `${job.text} ${job.categories?.commitment || ""}`
    )
  ) {
    throw new Error(
      "Approved posting is no longer classified as an internship."
    );
  }

  return job;
};

// Legacy full-board save, with the existing
// retirement guard preserved.
const saveJobs = async (
  source,
  board,
  jobs,
  { skipRetirement = false } = {}
) => {
  const normalized =
    uniqueByExternalId(jobs);

  if (
    skipRetirement &&
    normalized.length !== 1
  ) {
    throw new Error(
      "Selective import requires exactly one approved posting."
    );
  }

  const idsToDeactivate = skipRetirement
    ? []

    : await prepareBoardSyncRetirements({
        source,
        board,

        incomingIds: normalized.map(
          (job) => job.externalId
        )
      });

  const now = new Date();

  const operations = normalized.map(
    (job) => ({
      updateOne: {
        filter: {
          source,
          sourceBoard: board,
          externalId: job.externalId
        },

        update: {
          $set: {
            ...job,
            source,
            sourceBoard: board,
            lastSyncedAt: now,
            isActive: true
          },

          $setOnInsert: {
            firstSeenAt: now
          }
        },

        upsert: true
      }
    })
  );

  if (operations.length > 0) {
    await Internship.bulkWrite(
      operations
    );
  }

  if (idsToDeactivate.length > 0) {
    await Internship.updateMany(
      {
        source,
        sourceBoard: board,
        isActive: true,

        externalId: {
          $in: idsToDeactivate
        }
      },

      {
        $set: {
          isActive: false,
          lastSyncedAt: now
        }
      }
    );
  }

  return normalized.length;
};

// Normal:
// syncLever(company, token)
//
// Exact approved:
// syncLever(company, token, {
//   approvedPosting,
//   previewOnly
// })
//
// Quality:
// Enable TECHNICAL_IMPORT_FILTER_ENABLED=true
// then preview or pass explicit confirmation.
export const syncLever = async (
  company,
  token,
  options = {}
) => {
  validateBoardToken(token);

  if (
    typeof company !== "string" ||
    !company.trim()
  ) {
    throw new Error(
      "Lever company name is required."
    );
  }

  if (
    !options ||
    typeof options !== "object" ||
    Array.isArray(options)
  ) {
    throw new TypeError(
      "Invalid Lever sync options."
    );
  }

  const approvedPosting =
    options.approvedPosting || null;

  const previewOnly =
    options.previewOnly === true;

  const qualityMode =
    process.env.TECHNICAL_IMPORT_FILTER_ENABLED ===
      "true" &&
    !approvedPosting;

  if (
    !qualityMode &&
    options.qualityApplyConfirmation != null
  ) {
    throw new Error(
      "Quality confirmation requires technical import mode."
    );
  }

  if (
    previewOnly &&
    !approvedPosting &&
    !qualityMode
  ) {
    throw new Error(
      "Selective preview requires an approved posting."
    );
  }

  const jobs = [];
  const pageSize = 100;
  let complete = false;

  for (
    let page = 0;
    page < 20;
    page++
  ) {
    const params =
      new URLSearchParams({
        mode: "json",
        skip: String(
          page * pageSize
        ),
        limit: String(pageSize)
      });

    const url =
      `https://api.lever.co/v0/postings/${encodeURIComponent(token)}?${params}`;

    const batch = await getJson(url);

    if (!Array.isArray(batch)) {
      throw new Error(
        "Invalid Lever response. Sync cancelled."
      );
    }

    jobs.push(...batch);

    if (batch.length < pageSize) {
      complete = true;
      break;
    }
  }

  if (!complete) {
    throw new Error(
      "Lever feed exceeds sync limit."
    );
  }

  requireNonEmptyFeed(
    jobs,
    "Lever"
  );

  requireCompleteRows(
    jobs,
    "Lever",
    (job) =>
      job &&
      job.id &&
      typeof job.text === "string" &&
      job.text.trim()
  );

  // ------------------------------------------
  // QUALITY CLASSIFICATION
  // ------------------------------------------

  const qualityPlan = qualityMode
    ? selectTechnicalImportCandidates(
        "lever",
        jobs
      )

    : null;

  const candidates = qualityPlan
    ? qualityPlan.approvedPostings

    : approvedPosting
      ? [
          validateApprovedLeverPosting(
            jobs,
            approvedPosting
          )
        ]

      : jobs.filter(
          (job) =>
            INTERNSHIP_PATTERN.test(
              `${job.text} ${job.categories?.commitment || ""}`
            )
        );

  // ------------------------------------------
  // NORMALIZATION
  // ------------------------------------------

  const normalized = candidates.map(
    (job) => {
      const applicationUrl = safeUrl(
        job.applyUrl ||
        job.hostedUrl
      );

      if (!applicationUrl) {
        return null;
      }

      const description = [
        job.descriptionPlain || "",

        ...(job.lists || []).map(
          (list) =>
            convert(
              list.content || "",
              {
                wordwrap: false
              }
            )
        ),

        job.additionalPlain || ""
      ]
        .join("\n")
        .slice(0, 50000);

      const location =
        job.categories?.location ||
        "Not specified";

      return {
        externalId: String(job.id),
        title: job.text.trim(),
        company: company.trim(),
        location,

        workMode: detectWorkMode(
          job.workplaceType ||
          location
        ),

        description,
        applicationUrl,

        stipend: null,
        stipendCurrency: null,
        firstPublishedAt: null,
        sourceUpdatedAt: null
      };
    }
  );

  if (
    normalized.some(
      (job) => job === null
    )
  ) {
    throw new Error(
      "Lever internship has no valid application URL. Sync cancelled."
    );
  }

  // ------------------------------------------
  // QUALITY MODE: NO RETIREMENTS
  // ------------------------------------------

  if (qualityPlan) {
    const quality =
      await persistQualityNewOnly({
        source: "lever",
        board: token,
        internships: normalized,

        applyConfirmation:
          options.qualityApplyConfirmation ??
          null
      });

    return {
      source: "lever",
      company,
      totalJobs: jobs.length,
      imported: quality.inserted,
      selectedCount: normalized.length,

      quality: {
        ...quality,
        skipped: qualityPlan.skipped.length,
        review: qualityPlan.review.length
      }
    };
  }

  // Preserve selective Lever preview.
  if (previewOnly) {
    return {
      source: "lever",
      company,
      totalJobs: jobs.length,
      selectedCount: normalized.length,
      imported: 0,
      previewOnly: true
    };
  }

  // Preserve legacy and exact-approved saving.
  const imported = await saveJobs(
    "lever",
    token,
    normalized,
    {
      skipRetirement: Boolean(
        approvedPosting
      )
    }
  );

  return {
    source: "lever",
    company,
    totalJobs: jobs.length,
    selectedCount: normalized.length,
    imported,
    previewOnly: false
  };
};

// ------------------------------------------
// ASHBY
// ------------------------------------------

export const syncAshby = async (
  company,
  token,
  options = {}
) => {
  validateBoardToken(token);

  if (
    typeof company !== "string" ||
    !company.trim()
  ) {
    throw new Error(
      "Ashby company name is required."
    );
  }

  if (
    !options ||
    typeof options !== "object" ||
    Array.isArray(options)
  ) {
    throw new TypeError(
      "Invalid Ashby sync options."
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

  const response = await getJson(
    `https://api.ashbyhq.com/posting-api/job-board/${encodeURIComponent(token)}`
  );

  const jobs = requireNonEmptyFeed(
    response.jobs,
    "Ashby"
  );

  const listedJobs = jobs.filter(
    (job) => job?.isListed !== false
  );

  requireCompleteRows(
    listedJobs,
    "Ashby",
    (job) =>
      job &&
      typeof job.title === "string" &&
      job.title.trim()
  );

  // ------------------------------------------
  // QUALITY CLASSIFICATION
  // ------------------------------------------

  const qualityPlan = qualityMode
    ? selectTechnicalImportCandidates(
        "ashby",
        jobs
      )

    : null;

  const candidates = qualityPlan
    ? qualityPlan.approvedPostings

    : listedJobs.filter(
        (job) =>
          INTERNSHIP_PATTERN.test(
            `${job.title} ${job.employmentType || ""}`
          )
      );

  // ------------------------------------------
  // NORMALIZATION
  // ------------------------------------------

  const normalized = candidates.map(
    (job) => {
      const applicationUrl = safeUrl(
        job.applyUrl ||
        job.jobUrl
      );

      const postingUrl = safeUrl(
        job.jobUrl
      );

      if (
        !applicationUrl ||
        !postingUrl
      ) {
        return null;
      }

      const parts = new URL(
        postingUrl
      )
        .pathname.split("/")
        .filter(Boolean);

      const externalId =
        job.id ||
        parts[parts.length - 1];

      if (!externalId) {
        return null;
      }

      return {
        externalId: String(
          externalId
        ),

        title: job.title.trim(),
        company: company.trim(),

        location:
          job.location ||
          "Not specified",

        workMode: detectWorkMode(
          job.workplaceType ||
          job.location,
          job.isRemote === true
        ),

        description: String(
          job.descriptionPlain ||
          convert(
            job.descriptionHtml || "",
            {
              wordwrap: false
            }
          )
        ).slice(0, 50000),

        applicationUrl,
        stipend: null,
        stipendCurrency: null,

        firstPublishedAt: parseDate(
          job.publishedAt
        ),

        sourceUpdatedAt: null
      };
    }
  );

  if (
    normalized.some(
      (job) => job === null
    )
  ) {
    throw new Error(
      "Ashby internship has no valid posting/application URL. Sync cancelled."
    );
  }

  // ------------------------------------------
  // QUALITY MODE: INSERT NEW ONLY
  // ------------------------------------------

  if (qualityPlan) {
    const quality =
      await persistQualityNewOnly({
        source: "ashby",
        board: token,
        internships: normalized,

        applyConfirmation:
          options.qualityApplyConfirmation ??
          null
      });

    return {
      source: "ashby",
      company,
      totalJobs: jobs.length,
      imported: quality.inserted,

      quality: {
        ...quality,
        skipped: qualityPlan.skipped.length,
        review: qualityPlan.review.length
      }
    };
  }

  // Legacy full-board sync unchanged.
  const imported = await saveJobs(
    "ashby",
    token,
    normalized
  );

  return {
    source: "ashby",
    company,
    totalJobs: jobs.length,
    imported
  };
};
