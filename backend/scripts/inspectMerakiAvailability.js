
import "dotenv/config";
import mongoose from "mongoose";

import connectDB from "../config/db.js";
import Internship from "../models/Internship.js";

const SOURCE = "ashby";
const BOARD = "Meraki-Labs";
const TITLE = "AI Engineer Intern";

const BOARD_URL =
  "https://api.ashbyhq.com/posting-api/job-board/Meraki-Labs";

const REQUEST_TIMEOUT_MS = 30000;

const fetchWithTimeout = (url, options = {}) => {
  return fetch(url, {
    ...options,
    signal: AbortSignal.timeout(
      REQUEST_TIMEOUT_MS
    )
  });
};

const extractPostingId = (job) => {
  if (
    job?.id !== null &&
    job?.id !== undefined &&
    String(job.id).trim()
  ) {
    return String(job.id).trim();
  }

  if (!job?.jobUrl) {
    return null;
  }

  try {
    const url = new URL(job.jobUrl);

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

const inspectDirectPage = async (
  name,
  rawUrl
) => {
  try {
    const url = new URL(rawUrl);

    // Only request official Ashby pages.
    if (
      url.protocol !== "https:" ||
      url.hostname !== "jobs.ashbyhq.com" ||
      !url.pathname.toLowerCase().startsWith(
        `/${BOARD.toLowerCase()}/`
      )
    ) {
      return {
        check: name,
        status: "SKIPPED",
        details: "Not an approved Ashby URL"
      };
    }

    const response = await fetchWithTimeout(
      url.href,
      {
        method: "GET",
        redirect: "manual",
        headers: {
          Accept: "text/html"
        }
      }
    );

    // The HTTP result is evidence, not a
    // definitive application-open signal.
    const status = response.status;

    if (response.body) {
      await response.body.cancel();
    }

    return {
      check: name,
      status: `HTTP ${status}`,
      details:
        status === 404
          ? "Page not found"
          : status >= 300 && status < 400
            ? "Redirect; needs inspection"
            : status === 200
              ? "Page responded; form unverified"
              : "Manual review required"
    };
  } catch (error) {
    return {
      check: name,
      status: "INCONCLUSIVE",
      details: String(
        error.message
      ).slice(0, 120)
    };
  }
};

const inspectLiveBoard = async (
  externalId
) => {
  const response = await fetchWithTimeout(
    BOARD_URL,
    {
      headers: {
        Accept: "application/json"
      }
    }
  );

  if (!response.ok) {
    throw new Error(
      `Ashby board returned HTTP ${response.status}`
    );
  }

  const payload = await response.json();

  if (
    !Array.isArray(payload?.jobs) ||
    payload.jobs.length === 0
  ) {
    throw new Error(
      "Empty or malformed feed. Cannot confirm absence."
    );
  }

  const liveJobs = payload.jobs;

  const ids = liveJobs.map(
    extractPostingId
  );

  if (
    liveJobs.some(
      (job) =>
        !job ||
        typeof job.title !== "string" ||
        !job.title.trim()
    ) ||
    ids.some((id) => !id) ||
    new Set(ids).size !== ids.length
  ) {
    throw new Error(
      "Incomplete or duplicate Ashby feed. Results inconclusive."
    );
  }

  const found = liveJobs.find(
    (job) =>
      extractPostingId(job) === externalId
  );

  const sameTitle = liveJobs.filter(
    (job) =>
      job.title.trim().toLowerCase() ===
      TITLE.toLowerCase()
  );

  return {
    providerJobs: liveJobs.length,

    exactIdPresent: Boolean(found),

    exactIdListed:
      found
        ? found.isListed === false
          ? false
          : found.isListed === true
            ? true
            : "UNKNOWN"
        : "NOT_FOUND",

    sameTitleCount: sameTitle.length,

    sameTitleIds:
      sameTitle.map(extractPostingId)
  };
};

async function main() {
  await connectDB();

  try {
    if (
      mongoose.connection.name !== "test"
    ) {
      throw new Error(
        "Wrong database. Expected test."
      );
    }

    const matches = await Internship.find({
      source: SOURCE,
      sourceBoard: BOARD,
      title: TITLE,
      isActive: true
    })
      .select(
        "source sourceBoard externalId title " +
        "company location applicationUrl " +
        "firstSeenAt firstPublishedAt " +
        "lastSyncedAt isActive"
      )
      .lean();

    if (matches.length !== 1) {
      throw new Error(
        "Expected exactly one active Meraki record. " +
        "No conclusion will be made."
      );
    }

    const record = matches[0];

    const id = String(
      record.externalId
    ).trim();

    if (!id) {
      throw new Error(
        "Stored posting ID is missing."
      );
    }

    console.log(
      "\n=== MERAKI LABS TARGETED INSPECTION ==="
    );

    console.log(
      "Database: test"
    );

    console.log(
      "Mode: READ-ONLY"
    );

    console.table([
      {
        company: record.company,
        title: record.title,
        source: record.source,
        board: record.sourceBoard,
        postingId: id,
        location: record.location,
        active: record.isActive,
        firstSeenAt:
          record.firstSeenAt || null,
        lastSyncedAt:
          record.lastSyncedAt || null
      }
    ]);

    console.log(
      "\n=== OFFICIAL BOARD RECHECK ==="
    );

    try {
      const result =
        await inspectLiveBoard(id);

      console.table([
        {
          providerJobs: result.providerJobs,
          exactIdPresent:
            result.exactIdPresent,

          exactIdListed:
            result.exactIdListed,

          sameTitleCount:
            result.sameTitleCount,

          sameTitleIds:
            result.sameTitleIds.join(", ") || "-"
        }
      ]);
    } catch (error) {
      console.error(
        "Board verification inconclusive:",
        error.message
      );
    }

    console.log(
      "\n=== DIRECT POSTING CHECK ==="
    );

    const officialPage =
      `https://jobs.ashbyhq.com/${BOARD}/${encodeURIComponent(id)}`;

    const pageChecks = [
      await inspectDirectPage(
        "Official posting",
        officialPage
      )
    ];

    if (
      record.applicationUrl &&
      record.applicationUrl !== officialPage
    ) {
      pageChecks.push(
        await inspectDirectPage(
          "Stored application URL",
          record.applicationUrl
        )
      );
    }

    console.table(pageChecks);

    console.log(
      "\n=== CONCLUSION ==="
    );

    console.log(
      "Review these results before changing listing visibility."
    );

    console.log(
      "HTTP 200 does not confirm that applications are open."
    );

    console.log(
      "HTTP 404 does not by itself prove permanent closure."
    );

    console.log(
      "No MongoDB records were modified."
    );
  } finally {
    await mongoose.disconnect();
  }
}

main().catch((error) => {
  console.error(
    "Inspection failed:",
    error.message
  );

  process.exitCode = 1;
});
