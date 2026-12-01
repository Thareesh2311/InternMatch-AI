
import {
  classifyTechnicalInternship
} from "./technicalRelevance.js";

const INTERNSHIP_MARKER =
  /\b(?:intern(?:ship)?|trainee|apprentice|co[\s-]?op|student researcher)\b/i;

const PROVIDERS = new Set([
  "greenhouse",
  "lever",
  "ashby"
]);

const text = (value) =>
  typeof value === "string"
    ? value.trim()
    : "";

const extractId = (source, posting) => {
  if (
    posting?.id !== undefined &&
    posting?.id !== null &&
    String(posting.id).trim()
  ) {
    return String(posting.id).trim();
  }

  if (source !== "ashby") {
    return null;
  }

  try {
    const url = new URL(posting?.jobUrl);

    if (
      url.protocol !== "https:" ||
      url.hostname !== "jobs.ashbyhq.com"
    ) {
      return null;
    }

    return (
      url.pathname
        .split("/")
        .filter(Boolean)
        .at(-1) || null
    );
  } catch {
    return null;
  }
};

export function evaluateImportCandidate(
  source,
  posting
) {
  if (!PROVIDERS.has(source)) {
    throw new Error(
      `Unsupported provider: ${source}`
    );
  }

  const title = text(
    source === "lever"
      ? posting?.text
      : posting?.title
  );

  const externalId = extractId(
    source,
    posting
  );

  const metadata =
    source === "lever"
      ? text(
          posting?.categories?.commitment
        )
      : source === "ashby"
        ? text(
            posting?.employmentType
          )
        : "";

  const common = {
    externalId,
    title
  };

  // Greenhouse jobs with an explicitly null
  // internal job ID are not imported.
  if (
    source === "greenhouse" &&
    posting?.internal_job_id === null
  ) {
    return {
      ...common,
      decision: "SKIP",
      reason: "GREENHOUSE_NOT_PUBLIC_JOB"
    };
  }

  // Never import explicitly unlisted
  // Ashby postings as normal discoveries.
  if (
    source === "ashby" &&
    posting?.isListed === false
  ) {
    return {
      ...common,
      decision: "SKIP",
      reason: "ASHBY_NOT_LISTED"
    };
  }

  if (!title) {
    return {
      ...common,
      decision: "REVIEW",
      reason: "TITLE_MISSING"
    };
  }

  // Check title and provider employment metadata.
  // An Intern commitment alone is insufficient
  // to prove the role is technical.
  if (
    !INTERNSHIP_MARKER.test(
      `${title} ${metadata}`
    )
  ) {
    return {
      ...common,
      decision: "SKIP",
      reason:
        "NOT_AN_INTERNSHIP_CANDIDATE"
    };
  }

  const classification =
    classifyTechnicalInternship(title);

  if (
    classification.category ===
    "nontechnical"
  ) {
    return {
      ...common,
      decision: "SKIP",
      reason: classification.reason
    };
  }

  if (
    classification.category !==
    "technical"
  ) {
    return {
      ...common,
      decision: "REVIEW",
      reason: classification.reason
    };
  }

  if (!externalId) {
    return {
      ...common,
      decision: "REVIEW",
      reason: "POSTING_ID_MISSING"
    };
  }

  return {
    ...common,
    decision: "IMPORT",
    reason:
      "TECHNICAL_INTERNSHIP_TITLE"
  };
}

export function partitionImportCandidates(
  source,
  postings
) {
  if (!Array.isArray(postings)) {
    throw new TypeError(
      "Provider postings must be an array."
    );
  }

  const decisions = postings.map(
    (posting) =>
      evaluateImportCandidate(
        source,
        posting
      )
  );

  return {
    decisions,

    approved: decisions.filter(
      (row) =>
        row.decision === "IMPORT"
    ),

    skipped: decisions.filter(
      (row) =>
        row.decision === "SKIP"
    ),

    review: decisions.filter(
      (row) =>
        row.decision === "REVIEW"
    )
  };
}
