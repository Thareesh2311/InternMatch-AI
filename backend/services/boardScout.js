
const INTERNSHIP_TITLE =
  /\b(?:intern(?:ship)?|trainee|apprentice|co[\s-]?op|student researcher)\b/i;

const TECHNICAL_TITLE =
  /\b(?:ai|ml|machine[\s-]+learning|deep[\s-]+learning|artificial[\s-]+intelligence|data|analyst|analytics|engineering|engineer|developer|software|python|research|robotics?|hardware|devops|cloud|back[\s-]?end|front[\s-]?end|full[\s-]?stack|automation|quality[\s-]+assurance|qa|qae|sdet|test(?:ing)?|nlp|llm|cyber|technology|information[\s-]+technology|web|it)\b/i;

const INDIA_LOCATION =
  /\b(?:india|bengaluru|bangalore|hyderabad|chennai|pune|mumbai|delhi|noida|gurugram|gurgaon|kolkata|kochi|ahmedabad)\b/i;

const httpsUrl = (value) => {
  try {
    const url = new URL(value);

    return url.protocol === "https:"
      ? url.href
      : null;
  } catch {
    return null;
  }
};

export const previewJob = (source, job) => {
  if (
    !job ||
    typeof job !== "object"
  ) {
    return null;
  }

  let title;
  let location;
  let postingUrl;
  let eligibilityText = "";

  if (source === "greenhouse") {
    if (job.internal_job_id === null) {
      return null;
    }

    title = job.title;
    location = job.location?.name;
    postingUrl = job.absolute_url;
  } else if (source === "lever") {
    title = job.text;
    location = job.categories?.location;

    postingUrl =
      job.applyUrl || job.hostedUrl;

    eligibilityText =
      job.categories?.commitment || "";
  } else if (source === "ashby") {
    if (job.isListed === false) {
      return null;
    }

    title = job.title;
    location = job.location;

    postingUrl =
      job.applyUrl || job.jobUrl;

    if (!httpsUrl(job.jobUrl)) {
      return null;
    }

    eligibilityText =
      job.employmentType || "";
  } else {
    return null;
  }

  if (
    typeof title !== "string" ||
    !title.trim()
  ) {
    return null;
  }

  const url = httpsUrl(postingUrl);

  if (!url) {
    return null;
  }

  if (
    !INTERNSHIP_TITLE.test(
      `${title} ${eligibilityText}`
    )
  ) {
    return null;
  }

  const locationText = String(
    location || "Not specified"
  ).trim();

  return {
    title: title.trim(),
    location: locationText,
    url,

    technicalTitle:
      TECHNICAL_TITLE.test(title),

    indiaLocationHint:
      INDIA_LOCATION.test(locationText),

    remoteLocationHint:
      /\bremote\b/i.test(locationText)
  };
};

export const summarizeBoard = (
  source,
  jobs
) => {
  if (!Array.isArray(jobs)) {
    throw new TypeError(
      "Provider jobs must be an array"
    );
  }

  const previews = jobs
    .map((job) => previewJob(source, job))
    .filter(Boolean);

  return {
    allJobs: jobs.length,

    internshipCandidates:
      previews.length,

    technicalTitles:
      previews.filter(
        (job) => job.technicalTitle
      ).length,

    technicalIndiaLocationHints:
      previews.filter(
        (job) =>
          job.technicalTitle &&
          job.indiaLocationHint
      ).length,

    technicalRemoteUnverified:
      previews.filter(
        (job) =>
          job.technicalTitle &&
          job.remoteLocationHint &&
          !job.indiaLocationHint
      ).length,

    examples: previews
      .filter(
        (job) => job.technicalTitle
      )
      .slice(0, 5)
  };
};
