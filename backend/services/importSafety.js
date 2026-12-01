
export const validateBoardToken = (token) => {
  if (
    typeof token !== "string" ||
    !/^[a-zA-Z0-9_-]+$/.test(token)
  ) {
    throw new Error(
      "Invalid company job-board token."
    );
  }

  return token;
};

export const requireNonEmptyFeed = (
  jobs,
  provider
) => {
  if (
    !Array.isArray(jobs) ||
    jobs.length === 0
  ) {
    throw new Error(
      `${provider} returned an empty or invalid job feed. Existing records were left unchanged.`
    );
  }

  return jobs;
};

export const requireCompleteRows = (
  jobs,
  provider,
  isValidRow
) => {
  if (jobs.some((job) => !isValidRow(job))) {
    throw new Error(
      `${provider} returned a malformed job record. Existing records were left unchanged.`
    );
  }
};

export const uniqueByExternalId = (jobs) => {
  const unique = new Map();

  for (const job of jobs) {
    if (
      !job ||
      !job.externalId ||
      !job.title ||
      !job.applicationUrl
    ) {
      throw new Error(
        "Incomplete normalized internship record. Sync cancelled."
      );
    }

    unique.set(String(job.externalId), job);
  }

  return [...unique.values()];
};

export const detectWorkMode = (
  value,
  isRemote = false
) => {
  const mode = String(value || "");

  if (/\bhybrid\b/i.test(mode)) {
    return "hybrid";
  }

  if (/\bremote\b/i.test(mode)) {
    return "remote";
  }

  if (
    /\b(on[\s-]?site|in[\s-]?office)\b/i.test(mode)
  ) {
    return "onsite";
  }

  if (isRemote) {
    return "remote";
  }

  return "unspecified";
};
