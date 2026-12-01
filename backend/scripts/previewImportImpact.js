
import "dotenv/config";
import mongoose from "mongoose";

import Internship from "../models/Internship.js";

import {
  previewJob
} from "../services/boardScout.js";

import {
  evaluateBoardRetirements
} from "../services/boardSyncGuard.js";

const VALID_TOKEN = /^[A-Za-z0-9_-]+$/;

const INTERN =
  /\b(?:intern(?:ship)?|trainee|apprentice|co[\s-]?op|student researcher)\b/i;

const targets = new Map();

function addTargets(source, csv, named = false) {
  for (const raw of String(csv || "").split(",")) {
    const entry = raw.trim();

    if (!entry) continue;

    const token = named
      ? entry.slice(entry.lastIndexOf("|") + 1).trim()
      : entry;

    if (
      !VALID_TOKEN.test(token) ||
      (named && !entry.includes("|"))
    ) {
      throw new Error(
        `Invalid ${source} board configuration.`
      );
    }

    targets.set(
      `${source}:${token.toLowerCase()}`,
      { source, board: token }
    );
  }
}

async function fetchJson(url, timeoutMs = 20000) {
  const response = await fetch(url, {
    headers: {
      Accept: "application/json"
    },
    signal: AbortSignal.timeout(timeoutMs)
  });

  if (!response.ok) {
    throw new Error(
      `Feed HTTP ${response.status}`
    );
  }

  return response.json();
}

async function getFeed({ source, board }) {
  const token = encodeURIComponent(board);

  if (source === "greenhouse") {
    const root =
      `https://boards-api.greenhouse.io/v1/boards/${token}`;

    const [boardInfo, response] =
      await Promise.all([
        fetchJson(root, 15000),
        fetchJson(
          `${root}/jobs?content=true`,
          15000
        )
      ]);

    if (
      !boardInfo?.name ||
      !Array.isArray(response.jobs)
    ) {
      throw new Error(
        "Malformed Greenhouse board response"
      );
    }

    if (
      typeof response.meta?.total === "number" &&
      response.jobs.length < response.meta.total
    ) {
      throw new Error(
        "Incomplete Greenhouse feed"
      );
    }

    return response.jobs;
  }

  if (source === "ashby") {
    const response = await fetchJson(
      `https://api.ashbyhq.com/posting-api/job-board/${token}`
    );

    if (!Array.isArray(response.jobs)) {
      throw new Error(
        "Malformed Ashby feed"
      );
    }

    return response.jobs;
  }

  if (source === "lever") {
    const collected = [];

    for (let page = 0; page < 20; page++) {
      const params = new URLSearchParams({
        mode: "json",
        skip: String(page * 100),
        limit: "100"
      });

      const batch = await fetchJson(
        `https://api.lever.co/v0/postings/${token}?${params}`
      );

      if (!Array.isArray(batch)) {
        throw new Error(
          "Malformed Lever feed"
        );
      }

      collected.push(...batch);

      if (batch.length < 100) {
        return collected;
      }
    }

    throw new Error(
      "Lever pagination exceeded importer limit"
    );
  }

  throw new Error("Unsupported provider");
}

function incomingJobsForImporter(source, jobs) {
  if (!Array.isArray(jobs) || jobs.length === 0) {
    throw new Error(
      "Empty feed; importer should not process this board"
    );
  }

  const listed =
    source === "ashby"
      ? jobs.filter((job) => job?.isListed !== false)
      : jobs;

  const isRowValid =
    source === "ashby"
      ? (j) =>
          Boolean(
            j &&
            typeof j.title === "string" &&
            j.title.trim()
          )
      : source === "lever"
        ? (j) =>
            Boolean(
              j?.id &&
              typeof j.text === "string" &&
              j.text.trim()
            )
        : (j) =>
            Boolean(
              j?.id &&
              typeof j.title === "string" &&
              j.title.trim()
            );

  if (listed.some((job) => !isRowValid(job))) {
    throw new Error(
      "Malformed job row; importer should reject this feed"
    );
  }

  const byId = new Map();

  for (const job of listed) {
    const eligible =
      source === "greenhouse"
        ? job.internal_job_id !== null &&
          INTERN.test(job.title)
        : source === "lever"
          ? INTERN.test(
              `${job.text} ${job.categories?.commitment || ""}`
            )
          : INTERN.test(
              `${job.title} ${job.employmentType || ""}`
            );

    if (!eligible) continue;

    const candidate = previewJob(source, job);

    if (!candidate) {
      throw new Error(
        "Internship candidate has invalid posting data"
      );
    }

    let id = job.id;

    if (source === "ashby" && !id) {
      const segments = new URL(job.jobUrl)
        .pathname.split("/")
        .filter(Boolean);

      id = segments.at(-1);
    }

    if (!id) {
      throw new Error(
        "Internship candidate has no external ID"
      );
    }

    byId.set(String(id), {
      externalId: String(id),
      ...candidate
    });
  }

  return [...byId.values()];
}

function compare(existing, incoming) {
  const previousById = new Map(
    existing.map((j) => [
      String(j.externalId),
      j
    ])
  );

  const current = new Set(
    incoming.map((j) => j.externalId)
  );

  const activeIds = existing
    .filter((j) => j.isActive)
    .map((j) => String(j.externalId));

  const guard = evaluateBoardRetirements(
    activeIds,
    [...current]
  );

  return {
    guard,

    proposedInserts: incoming.filter(
      (j) => !previousById.has(j.externalId)
    ).length,

    proposedReactivations: incoming.filter(
      (j) =>
        previousById.has(j.externalId) &&
        !previousById.get(j.externalId).isActive
    ).length,

    existingSeen: incoming.filter(
      (j) =>
        previousById.get(j.externalId)?.isActive
    ).length,

    proposedDeactivations:
      guard.missingIds.length,

    newlyFound: incoming
      .filter(
        (j) => !previousById.has(j.externalId)
      )
      .slice(0, 4)
  };
}

async function main() {
  if (!process.env.MONGODB_URI) {
    throw new Error(
      "MONGODB_URI is missing"
    );
  }

  addTargets(
    "greenhouse",
    process.env.GREENHOUSE_BOARD_TOKENS
  );

  addTargets(
    "lever",
    process.env.LEVER_COMPANIES,
    true
  );

  addTargets(
    "ashby",
    process.env.ASHBY_COMPANIES,
    true
  );

  const list = [...targets.values()];

  if (list.length === 0) {
    throw new Error(
      "No company boards configured"
    );
  }

  if (list.length > 60) {
    throw new Error(
      "Limit is 60 boards per preview"
    );
  }

  await mongoose.connect(
    process.env.MONGODB_URI,
    {
      autoIndex: false,
      autoCreate: false,
      serverSelectionTimeoutMS: 10000
    }
  );

  console.log(
    "\n=== INTERNMATCH AI READ-ONLY IMPORT PREVIEW ==="
  );

  console.log(
    `Database: ${mongoose.connection.name}; boards: ${list.length}`
  );

  console.log(
    "Only provider GET requests and MongoDB find queries."
  );

  const rows = [];
  const suggestions = [];

  for (const target of list) {
    try {
      const feed = await getFeed(target);

      const incoming = incomingJobsForImporter(
        target.source,
        feed
      );

      const existing = await Internship.find({
        source: target.source,
        sourceBoard: target.board
      })
        .select("externalId isActive")
        .lean();

      const result = compare(
        existing,
        incoming
      );

      const { guard } = result;

      rows.push({
        source: target.source,
        board: target.board,
        feedJobs: feed.length,
        incoming: incoming.length,
        new: result.proposedInserts,
        reactivate:
          result.proposedReactivations,
        existingSeen: result.existingSeen,
        retire: result.proposedDeactivations,
        status: guard.allowed
          ? "PREVIEW ONLY"
          : `BLOCKED: ${guard.reason}`
      });

      suggestions.push(
        ...result.newlyFound.map((job) => ({
          source: target.source,
          board: target.board,
          title: job.title,
          location: job.location,
          technical: job.technicalTitle,
          indiaHint: job.indiaLocationHint
        }))
      );
    } catch (error) {
      rows.push({
        source: target.source,
        board: target.board,
        status: `ERROR: ${error.message}`
      });
    }
  }

  console.table(rows);

  console.log(
    "\nSamples of newly detected candidates (not yet imported):"
  );

  console.table(
    suggestions.slice(0, 20)
  );

  console.log(
    "\nNo MongoDB documents or indexes were changed."
  );

  console.log(
    "Counts compare posting IDs, not field updates or verified India eligibility."
  );

  if (
    rows.some(
      (row) =>
        row.status.startsWith("ERROR:") ||
        row.status.startsWith("BLOCKED:")
    )
  ) {
    console.log(
      "One or more boards need review before live sync."
    );

    process.exitCode = 1;
  }
}

try {
  await main();
} catch (error) {
  console.error(
    "Preview failed:",
    error.message
  );

  process.exitCode = 1;
} finally {
  await mongoose
    .disconnect()
    .catch(() => {});
}
