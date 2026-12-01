
import Internship from "../models/Internship.js";

export const evaluateBoardRetirements = (
  previousActiveIds = [],
  incomingIds = []
) => {
  if (
    !Array.isArray(previousActiveIds) ||
    !Array.isArray(incomingIds)
  ) {
    throw new TypeError(
      "Board IDs must be arrays."
    );
  }

  const previous = [
    ...new Set(previousActiveIds.map(String))
  ];

  const incoming = new Set(
    incomingIds.map(String)
  );

  const missingIds = previous.filter(
    (id) => !incoming.has(id)
  );

  const missingRatio = previous.length
    ? missingIds.length / previous.length
    : 0;

  // If an existing board suddenly has no internship
  // candidates, preserve all previously active jobs.
  if (
    previous.length > 0 &&
    incoming.size === 0
  ) {
    return {
      allowed: false,
      reason: "ZERO_INTERNSHIPS",
      missingIds,
      previousCount: previous.length,
      incomingCount: 0
    };
  }

  // Hold large changes for manual investigation.
  if (
    previous.length >= 3 &&
    missingIds.length >= 2 &&
    missingRatio > 0.6
  ) {
    return {
      allowed: false,
      reason: "LARGE_DISAPPEARANCE",
      missingIds,
      previousCount: previous.length,
      incomingCount: incoming.size
    };
  }

  return {
    allowed: true,
    reason: null,
    missingIds,
    previousCount: previous.length,
    incomingCount: incoming.size
  };
};

export const prepareBoardSyncRetirements = async ({
  source,
  board,
  incomingIds
}) => {
  const previous = await Internship.find({
    source,
    sourceBoard: board,
    isActive: true
  })
    .select("externalId")
    .lean();

  const assessment = evaluateBoardRetirements(
    previous.map((job) => job.externalId),
    incomingIds
  );

  if (!assessment.allowed) {
    throw new Error(
      `Sync blocked for ${source}/${board}: ` +
      `${assessment.reason}; ` +
      `${assessment.previousCount} previously active, ` +
      `${assessment.incomingCount} incoming internships. ` +
      "Existing records were preserved for review."
    );
  }

  return assessment.missingIds;
};
