
const INDIA_RE =
  /\b(?:india|bengaluru|bangalore|hyderabad|chennai|pune|mumbai|delhi|noida|gurugram|gurgaon|kolkata|kochi|ahmedabad)\b/i;

const NON_TECHNICAL_RE =
  /\b(?:people\s+operations|talent\s+acquisition|human\s+resources|recruitment|recruiter|marketing|social\s+media|sales|community\s+manager|content\s+(?:writer|writing)|business\s+development)\b/i;

const FOREIGN_LOCATION_RE =
  /\b(?:united\s+states|usa|ireland|dublin|thailand|bangkok|singapore|canada|germany|london|united\s+kingdom)\b/i;

const DAY_MS = 24 * 60 * 60 * 1000;

const validDate = (value) => {
  if (!value) return null;

  const date =
    value instanceof Date
      ? value
      : new Date(value);

  return Number.isNaN(date.getTime())
    ? null
    : date;
};

const validHttpsUrl = (value) => {
  try {
    return new URL(value).protocol === "https:";
  } catch {
    return false;
  }
};

export function auditInternshipRecord(
  job,
  options = {}
) {
  const now = validDate(options.now) || new Date();

  const staleSyncDays =
    options.staleSyncDays ?? 14;

  const publishedReviewDays =
    options.publishedReviewDays ?? 180;

  const flags = [];

  const title = String(
    job.title || ""
  ).trim();

  const location = String(
    job.location || ""
  ).trim();

  const mode = String(
    job.workMode || ""
  ).toLowerCase();

  // Identify possible nontechnical internships.
  if (NON_TECHNICAL_RE.test(title)) {
    flags.push(
      "NON_TECHNICAL_TITLE_REVIEW"
    );
  }

  // Identify missing location information.
  if (
    !location ||
    /^not\s+specified$/i.test(location)
  ) {
    flags.push(
      "LOCATION_UNKNOWN"
    );
  }

  // Foreign location requires manual review.
  if (
    FOREIGN_LOCATION_RE.test(location) &&
    !INDIA_RE.test(location)
  ) {
    flags.push(
      "FOREIGN_LOCATION_HINT"
    );
  }

  // Remote does not automatically mean
  // candidates from India are eligible.
  if (
    mode === "remote" &&
    !INDIA_RE.test(location)
  ) {
    flags.push(
      "REMOTE_INDIA_ELIGIBILITY_UNVERIFIED"
    );
  }

  // Validate the application link.
  if (!validHttpsUrl(job.applicationUrl)) {
    flags.push(
      "APPLICATION_URL_INVALID"
    );
  }

  // Detect weak or missing descriptions.
  if (
    String(
      job.description || ""
    ).trim().length < 40
  ) {
    flags.push(
      "DESCRIPTION_TOO_SHORT"
    );
  }

  // Detect records that have not been
  // synchronized recently.
  const lastSynced = validDate(
    job.lastSyncedAt
  );

  if (!lastSynced) {
    flags.push(
      "LAST_SYNC_UNKNOWN"
    );
  } else if (
    (now - lastSynced) / DAY_MS >
    staleSyncDays
  ) {
    flags.push(
      "SYNC_OVERDUE_REVIEW"
    );
  }

  // An old publication date is a review signal,
  // NOT proof that the internship has expired.
  const published = validDate(
    job.firstPublishedAt
  );

  if (!published) {
    flags.push(
      "PUBLISHED_DATE_UNKNOWN"
    );
  } else if (
    (now - published) / DAY_MS >
    publishedReviewDays
  ) {
    flags.push(
      "OLD_PUBLICATION_DATE_REVIEW"
    );
  }

  return flags;
}
