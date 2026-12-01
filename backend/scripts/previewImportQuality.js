
import "dotenv/config";
import mongoose from "mongoose";

import connectDB from "../config/db.js";
import Internship from "../models/Internship.js";

import {
  validateBoardToken
} from "../services/importSafety.js";

import {
  partitionImportCandidates
} from "../services/importQualityGate.js";

const argv = process.argv.slice(2);

const validSource = new Set([
  "greenhouse",
  "lever",
  "ashby"
]);

if (
  argv.length !== 4 ||
  argv[0] !== "--source" ||
  argv[2] !== "--board" ||
  !validSource.has(argv[1])
) {
  console.error(
    "Usage: node scripts/previewImportQuality.js --source lever --board paytm"
  );

  process.exit(1);
}

const source = argv[1];
const board = validateBoardToken(argv[3]);

const sleep = (ms) =>
  new Promise((resolve) =>
    setTimeout(resolve, ms)
  );

async function fetchJson(url) {
  for (
    let attempt = 1;
    attempt <= 2;
    attempt++
  ) {
    try {
      const response = await fetch(url, {
        headers: {
          Accept: "application/json"
        },

        redirect: "error",

        signal:
          AbortSignal.timeout(45000)
      });

      if (!response.ok) {
        if (
          attempt === 1 &&
          [429, 500, 502, 503, 504].includes(
            response.status
          )
        ) {
          await sleep(1500);
          continue;
        }

        throw new Error(
          `Provider returned HTTP ${response.status}`
        );
      }

      return response.json();
    } catch (error) {
      const temporary =
        error.name === "TimeoutError" ||
        error.name === "AbortError" ||
        error instanceof TypeError;

      if (
        attempt === 2 ||
        !temporary
      ) {
        throw error;
      }

      await sleep(1500);
    }
  }
}

function idOf(sourceName, job) {
  if (
    job?.id != null &&
    String(job.id).trim()
  ) {
    return String(job.id).trim();
  }

  if (
    sourceName !== "ashby"
  ) {
    return null;
  }

  try {
    const url = new URL(
      job?.jobUrl
    );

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
}

function validateFeedRows(
  sourceName,
  jobs
) {
  if (
    !Array.isArray(jobs) ||
    jobs.length === 0
  ) {
    throw new Error(
      "Empty or invalid feed. Preview cancelled."
    );
  }

  const seen = new Set();

  for (const job of jobs) {
    const id = idOf(
      sourceName,
      job
    );

    const title =
      sourceName === "lever"
        ? job?.text
        : job?.title;

    if (
      !id ||
      typeof title !== "string" ||
      !title.trim()
    ) {
      throw new Error(
        "Incomplete posting data. Preview cancelled."
      );
    }

    if (seen.has(id)) {
      throw new Error(
        "Duplicate posting ID. Preview cancelled."
      );
    }

    seen.add(id);
  }
}

async function getBoardPostings() {
  const token =
    encodeURIComponent(board);

  if (
    source === "greenhouse"
  ) {
    const root =
      `https://boards-api.greenhouse.io/v1/boards/${token}`;

    const [
      metadata,
      response
    ] = await Promise.all([
      fetchJson(root),

      fetchJson(
        `${root}/jobs?content=true`
      )
    ]);

    if (
      !metadata?.name ||
      !Array.isArray(
        response?.jobs
      )
    ) {
      throw new Error(
        "Invalid Greenhouse response."
      );
    }

    if (
      typeof response.meta?.total === "number" &&
      response.jobs.length <
        response.meta.total
    ) {
      throw new Error(
        "Incomplete Greenhouse feed."
      );
    }

    validateFeedRows(
      "greenhouse",
      response.jobs
    );

    return response.jobs;
  }

  if (
    source === "ashby"
  ) {
    const response =
      await fetchJson(
        `https://api.ashbyhq.com/posting-api/job-board/${token}`
      );

    validateFeedRows(
      "ashby",
      response?.jobs
    );

    return response.jobs;
  }

  const postings = [];

  const pageSize = 100;

  let finished = false;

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

    const batch =
      await fetchJson(
        `https://api.lever.co/v0/postings/${token}?${params}`
      );

    if (
      !Array.isArray(batch)
    ) {
      throw new Error(
        "Invalid Lever page."
      );
    }

    postings.push(...batch);

    if (
      batch.length < pageSize
    ) {
      finished = true;
      break;
    }
  }

  if (!finished) {
    throw new Error(
      "Incomplete Lever pagination."
    );
  }

  validateFeedRows(
    "lever",
    postings
  );

  return postings;
}

async function main() {
  // Fetch and validate the complete
  // provider feed before comparing IDs.
  const postings =
    await getBoardPostings();

  const plan =
    partitionImportCandidates(
      source,
      postings
    );

  await connectDB();

  try {
    if (
      mongoose.connection.name !== "test"
    ) {
      throw new Error(
        "Database mismatch. Expected test."
      );
    }

    const existing =
      await Internship.find({
        source,
        sourceBoard: board,
        isActive: true
      })
        .select(
          "externalId title"
        )
        .lean();

    const activeById =
      new Set(
        existing.map(
          (job) =>
            String(job.externalId)
        )
      );

    const approvedIds =
      new Set(
        plan.approved.map(
          (job) =>
            job.externalId
        )
      );

    const newApproved =
      plan.approved.filter(
        (job) =>
          !activeById.has(
            job.externalId
          )
      );

    const existingNotApproved =
      existing.filter(
        (job) =>
          !approvedIds.has(
            String(job.externalId)
          )
      );

    console.log(
      "\n=== INTERNMATCH AI IMPORT QUALITY PREVIEW ==="
    );

    console.log(
      `Board: ${source}/${board}`
    );

    console.log(
      "READ-ONLY: public feed GET and MongoDB find only."
    );

    console.table([
      {
        providerJobs: postings.length,
        approve: plan.approved.length,
        skip: plan.skipped.length,
        review: plan.review.length,
        newApproved:
          newApproved.length,
        existingActive:
          existing.length,
        existingNotApproved:
          existingNotApproved.length,
        retirementsPlanned: 0
      }
    ]);

    console.log(
      "\nInternship-like postings requiring a decision:"
    );

    console.table(
      plan.decisions
        .filter(
          (entry) =>
            entry.reason !==
            "NOT_AN_INTERNSHIP_CANDIDATE"
        )
        .map(
          ({
            externalId,
            title,
            decision,
            reason
          }) => ({
            externalId,

            title:
              title.slice(0, 70),

            decision,
            reason
          })
        )
    );

    if (
      existingNotApproved.length
    ) {
      console.log(
        "\nExisting active records not approved by quality gate (NOT deactivated):"
      );

      console.table(
        existingNotApproved.map(
          (job) => ({
            externalId: job.externalId,
            title: job.title
          })
        )
      );
    }

    console.log(
      "\nNo MongoDB writes."
    );

    console.log(
      "DO NOT use filtered IDs as board-retirement IDs."
    );

    console.log(
      "Fam must remain on the approved-posting importer."
    );
  } finally {
    await mongoose.disconnect();
  }
}

main().catch((error) => {
  console.error(
    "Quality preview failed:",
    error.message
  );

  process.exitCode = 1;
});
