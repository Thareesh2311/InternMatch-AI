
import "dotenv/config";
import mongoose from "mongoose";

import connectDB from "../config/db.js";
import Internship from "../models/Internship.js";

const SOURCE = "ashby";
const BOARD = "Meraki-Labs";

const ID =
  "93ff65d2-f0cd-4fd1-b76f-b2e350f2d6c8";

const TITLE = "AI Engineer Intern";

const CONFIRM = "HIDE-MERAKI-AI-INTERN";

const API =
  `https://api.ashbyhq.com/posting-api/job-board/${BOARD}`;

const args = process.argv.slice(2);

const apply =
  args.length === 2 &&
  args.includes("--apply") &&
  args.includes(`--confirm=${CONFIRM}`);

if (args.length !== 0 && !apply) {
  console.error(
    `Invalid arguments. Run without arguments to preview, ` +
    `or use --apply --confirm=${CONFIRM}`
  );

  process.exit(1);
}

// Match the ID extraction used by the
// existing Ashby importer.
const externalId = (job) => {
  if (
    job?.id != null &&
    String(job.id).trim()
  ) {
    return String(job.id).trim();
  }

  try {
    const url = new URL(job.jobUrl);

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

// Only inspect URLs belonging to the
// exact official Ashby posting.
const verifiedAshbyUrl = (value) => {
  const url = new URL(value);

  const path = url.pathname
    .split("/")
    .filter(Boolean)
    .map(decodeURIComponent);

  if (
    url.protocol !== "https:" ||
    url.hostname !== "jobs.ashbyhq.com" ||
    url.username ||
    url.password ||
    path[0]?.toLowerCase() !== BOARD.toLowerCase() ||
    path[1]?.toLowerCase() !== ID.toLowerCase()
  ) {
    throw new Error(
      "Stored application URL is not the approved " +
      "Ashby posting; stop for manual review."
    );
  }

  return url.href;
};

// Verify that the exact job is still
// absent from the public provider feed.
async function fetchFeed() {
  const response = await fetch(API, {
    headers: {
      Accept: "application/json"
    },
    redirect: "error",
    signal: AbortSignal.timeout(30000)
  });

  if (!response.ok) {
    throw new Error(
      `Ashby provider HTTP ${response.status}; ` +
      "cannot verify absence."
    );
  }

  const payload = await response.json();
  const jobs = payload?.jobs;

  if (
    !Array.isArray(jobs) ||
    jobs.length === 0
  ) {
    throw new Error(
      "Empty or malformed Ashby feed; " +
      "cannot verify absence."
    );
  }

  const ids = jobs.map(externalId);

  if (
    jobs.some(
      (job) =>
        !job ||
        typeof job.title !== "string" ||
        !job.title.trim()
    ) ||
    ids.some((id) => !id) ||
    new Set(ids).size !== ids.length
  ) {
    throw new Error(
      "Malformed or duplicate Ashby posting IDs; " +
      "cannot verify absence."
    );
  }

  if (ids.includes(ID)) {
    throw new Error(
      "Approved posting ID is back in the provider feed. " +
      "Do not hide."
    );
  }

  if (
    jobs.some(
      (job) =>
        job.title.trim().toLowerCase() ===
        TITLE.toLowerCase()
    )
  ) {
    throw new Error(
      "Same-title posting found with a different ID; " +
      "investigate before hiding."
    );
  }

  return jobs.length;
}

// Check direct posting availability.
// Redirects are not followed automatically.
async function urlStatus(url) {
  const response = await fetch(url, {
    method: "GET",
    headers: {
      Accept: "text/html"
    },
    redirect: "manual",
    signal: AbortSignal.timeout(30000)
  });

  if (response.body) {
    await response.body.cancel();
  }

  return response.status;
}

async function main() {
  await connectDB();

  try {
    if (
      mongoose.connection.name !== "test"
    ) {
      throw new Error(
        "Wrong database: expected test."
      );
    }

    const filter = {
      source: SOURCE,
      sourceBoard: BOARD,
      externalId: ID
    };

    const matches =
      await Internship.find(filter).lean();

    if (matches.length !== 1) {
      throw new Error(
        "Expected exactly one stored posting; " +
        "no update allowed."
      );
    }

    const record = matches[0];

    if (record.title !== TITLE) {
      throw new Error(
        "Stored title changed; no update allowed."
      );
    }

    if (record.isActive !== true) {
      throw new Error(
        "Posting is not active. Nothing to hide."
      );
    }

    const storedUrl =
      verifiedAshbyUrl(
        record.applicationUrl
      );

    const officialUrl =
      verifiedAshbyUrl(
        `https://jobs.ashbyhq.com/${BOARD}/${ID}`
      );

    // Revalidate immediately before any write.
    const providerJobs = await fetchFeed();

    const statuses = await Promise.all([
      urlStatus(officialUrl),
      urlStatus(storedUrl)
    ]);

    const directUnavailable =
      statuses.every(
        (status) =>
          status === 404 ||
          status === 410
      );

    const activeBefore =
      await Internship.countDocuments({
        isActive: true
      });

    console.log(
      "\n=== MERAKI TARGETED VISIBILITY PREVIEW ==="
    );

    console.table([
      {
        source: SOURCE,
        board: BOARD,
        title: TITLE,
        postingId: ID,
        activeBefore: record.isActive,
        providerJobs,
        exactIdPresent: false,
        sameTitlePresent: false,
        officialPageHTTP: statuses[0],
        storedUrlHTTP: statuses[1],
        mode: apply
          ? "CONFIRMED TARGETED WRITE"
          : "READ-ONLY PREVIEW"
      }
    ]);

    if (!directUnavailable) {
      throw new Error(
        "Both URLs must return HTTP 404 or 410. " +
        "No write performed."
      );
    }

    if (!apply) {
      console.log(
        "PREVIEW PASSED. No MongoDB updates made."
      );

      console.log(
        "Active inventory:",
        activeBefore
      );

      return;
    }

    // Update only this record.
    // Retain the original document and history.
    const result =
      await Internship.updateOne(
        {
          _id: record._id,
          ...filter,
          title: TITLE,
          applicationUrl:
            record.applicationUrl,
          isActive: true
        },
        {
          $set: {
            isActive: false
          }
        }
      );

    if (
      result.matchedCount !== 1 ||
      result.modifiedCount !== 1
    ) {
      throw new Error(
        "Targeted update did not modify " +
        "exactly one active record."
      );
    }

    // Verify the exact record after updating.
    const saved =
      await Internship.findById(
        record._id
      ).lean();

    if (
      !saved ||
      saved.isActive !== false
    ) {
      throw new Error(
        "Post-update verification failed; " +
        "inspect Atlas manually."
      );
    }

    const activeAfter =
      await Internship.countDocuments({
        isActive: true
      });

    console.log(
      "\n=== POST-UPDATE VERIFICATION ==="
    );

    console.table([
      {
        modifiedCount:
          result.modifiedCount,
        activeBefore,
        activeAfter,
        postingId: ID,
        isActive: saved.isActive
      }
    ]);

    console.log(
      "Targeted visibility change verified."
    );

    console.log(
      "Record retained; no deletion performed."
    );
  } finally {
    await mongoose.disconnect();
  }
}

main().catch((error) => {
  console.error(
    "Meraki visibility check failed:",
    error.message
  );

  process.exitCode = 1;
});
