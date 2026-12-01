
import Internship from "../models/Internship.js";

import {
  uniqueByExternalId,
  validateBoardToken
} from "./importSafety.js";

import {
  partitionImportCandidates
} from "./importQualityGate.js";

import {
  classifyTechnicalInternship
} from "./technicalRelevance.js";

export const QUALITY_APPLY_CONFIRMATION =
  "APPLY-QUALITY-NEW-ONLY";

export function selectTechnicalImportCandidates(
  source,
  postings
) {
  const plan = partitionImportCandidates(
    source,
    postings
  );

  return {
    ...plan,

    approvedPostings: postings.filter(
      (_posting, index) =>
        plan.decisions[index].decision === "IMPORT"
    )
  };
}

export async function persistQualityNewOnly({
  source,
  board,
  internships,
  applyConfirmation = null
}) {
  if (
    !["greenhouse", "lever", "ashby"].includes(
      source
    )
  ) {
    throw new Error("Unsupported provider.");
  }

  validateBoardToken(board);

  if (!Array.isArray(internships)) {
    throw new TypeError(
      "Internships must be an array."
    );
  }

  if (
    applyConfirmation !== null &&
    applyConfirmation !== QUALITY_APPLY_CONFIRMATION
  ) {
    throw new Error(
      "Invalid quality-import confirmation."
    );
  }

  const normalized =
    uniqueByExternalId(internships);

  if (
    normalized.length !== internships.length
  ) {
    throw new Error(
      "Duplicate approved posting ID; import cancelled."
    );
  }

  // Validate every job before any insert.
  for (const job of normalized) {
    if (
      classifyTechnicalInternship(job).category !==
      "technical"
    ) {
      throw new Error(
        `Nontechnical/uncertain job reached persistence: ${job.title}`
      );
    }

    let url;

    try {
      url = new URL(job.applicationUrl);
    } catch {
      throw new Error(
        "Approved posting has invalid HTTPS application URL."
      );
    }

    if (url.protocol !== "https:") {
      throw new Error(
        "Approved posting has invalid HTTPS application URL."
      );
    }
  }

  const ids = normalized.map(
    (job) => String(job.externalId)
  );

  // Includes both active and inactive jobs.
  const existing = ids.length
    ? await Internship.find({
        source,
        sourceBoard: board,
        externalId: {
          $in: ids
        }
      })
        .select("externalId isActive")
        .lean()
    : [];

  const knownIds = new Set(
    existing.map(
      (job) => String(job.externalId)
    )
  );

  const toCreate = normalized.filter(
    (job) =>
      !knownIds.has(String(job.externalId))
  );

  const apply =
    applyConfirmation === QUALITY_APPLY_CONFIRMATION;

  let inserted = 0;

  if (apply && toCreate.length > 0) {
    const now = new Date();

    const operations = toCreate.map(
      (job) => ({
        updateOne: {
          filter: {
            source,
            sourceBoard: board,
            externalId: String(job.externalId)
          },

          // Runs only when the job does not exist.
          update: {
            $setOnInsert: {
              ...job,

              source,
              sourceBoard: board,
              externalId: String(job.externalId),

              firstSeenAt: now,
              lastSyncedAt: now,
              isActive: true,

              createdAt: now,
              updatedAt: now
            }
          },

          upsert: true,
          timestamps: false
        }
      })
    );

    const result =
      await Internship.bulkWrite(operations, {
        ordered: true,
        timestamps: false
      });

    inserted = result.upsertedCount ?? 0;

    if ((result.modifiedCount ?? 0) !== 0) {
      throw new Error(
        "Invariant failed: existing records were modified."
      );
    }
  }

  return {
    mode: apply
      ? "APPLY_NEW_ONLY"
      : "READ_ONLY_PREVIEW",

    approved: normalized.length,
    wouldCreate: toCreate.length,
    alreadyStored: existing.length,

    inactiveAlreadyStored: existing.filter(
      (job) => job.isActive === false
    ).length,

    inserted,
    retirements: 0,
    existingRecordsUpdated: 0
  };
}
