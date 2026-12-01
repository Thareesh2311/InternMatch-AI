
const SUPPORTED = new Set([
  "greenhouse",
  "lever",
  "ashby"
]);

const httpsUrl = (value) => {
  try {
    const parsed = new URL(value);

    return parsed.protocol === "https:"
      ? parsed.href
      : null;
  } catch {
    return null;
  }
};

const postingId = (source, job) => {
  if (
    job?.id !== null &&
    job?.id !== undefined &&
    String(job.id).trim()
  ) {
    return String(job.id).trim();
  }

  if (source !== "ashby") {
    return null;
  }

  const url = httpsUrl(job?.jobUrl);

  if (!url) {
    return null;
  }

  return (
    new URL(url)
      .pathname.split("/")
      .filter(Boolean)
      .at(-1) || null
  );
};

// Validate the provider feed before making
// any conclusions about absent postings.
export function normalizeProviderFeed(
  source,
  payload
) {
  if (!SUPPORTED.has(source)) {
    throw new Error(
      `Unsupported provider: ${source}`
    );
  }

  const jobs =
    source === "lever"
      ? payload
      : payload?.jobs;

  if (
    !Array.isArray(jobs) ||
    jobs.length === 0
  ) {
    throw new Error(
      "Empty or malformed provider feed; verification inconclusive."
    );
  }

  if (
    source === "greenhouse" &&
    typeof payload.meta?.total === "number" &&
    jobs.length < payload.meta.total
  ) {
    throw new Error(
      "Incomplete Greenhouse feed; verification inconclusive."
    );
  }

  const byId = new Map();

  for (const job of jobs) {
    const id = postingId(source, job);

    const title =
      source === "lever"
        ? job?.text
        : job?.title;

    if (
      !id ||
      typeof title !== "string" ||
      !title.trim()
    ) {
      throw new Error(
        "Provider feed contains a malformed posting."
      );
    }

    if (byId.has(id)) {
      throw new Error(
        "Provider feed contains a duplicate posting ID."
      );
    }

    const rawUrl =
      source === "greenhouse"
        ? job.absolute_url
        : source === "lever"
          ? job.applyUrl || job.hostedUrl
          : job.applyUrl || job.jobUrl;

    const listed =
      source === "ashby"
        ? job.isListed !== false
        : source === "greenhouse"
          ? job.internal_job_id !== null
          : true;

    byId.set(id, {
      title: title.trim(),

      applicationUrl:
        httpsUrl(rawUrl),

      listed,

      listingStateKnown:
        source !== "ashby" ||
        typeof job.isListed === "boolean"
    });
  }

  return byId;
}

// Compare saved active records against a
// successfully retrieved provider feed.
export function compareStoredToProvider(
  source,
  records,
  byId
) {
  if (
    !SUPPORTED.has(source) ||
    !Array.isArray(records) ||
    !(byId instanceof Map)
  ) {
    throw new TypeError(
      "Invalid provider comparison inputs."
    );
  }

  return records.map((record) => {
    const id =
      record.externalId == null
        ? ""
        : String(record.externalId);

    const live = byId.get(id);

    let status;
    let details = "";

    if (!id) {
      status = "STORED_ID_INVALID";
    } else if (!live) {
      status = "ABSENT_FROM_COMPLETE_FEED";
    } else if (!live.listed) {
      status = "NOT_PUBLICLY_LISTED";
    } else if (!live.listingStateKnown) {
      status = "LISTING_STATUS_UNVERIFIED";
    } else if (!live.applicationUrl) {
      status = "LIVE_URL_UNVERIFIED";
    } else {
      const changed = [];

      if (
        String(record.title || "").trim() !==
        live.title
      ) {
        changed.push("title");
      }

      if (
        httpsUrl(record.applicationUrl) !==
        live.applicationUrl
      ) {
        changed.push("applicationUrl");
      }

      status = changed.length
        ? "LISTED_DETAILS_CHANGED"
        : "LISTED_MATCH";

      details = changed.join(", ");
    }

    return {
      source,
      board: String(
        record.sourceBoard || ""
      ),
      company: String(
        record.company || ""
      ),
      title: String(
        record.title || ""
      ).slice(0, 65),
      externalId: id,
      status,
      details
    };
  });
}
