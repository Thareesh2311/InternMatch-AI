
import "dotenv/config";
import mongoose from "mongoose";

import Internship from "../models/Internship.js";

import {
  compareStoredToProvider,
  normalizeProviderFeed
} from "../services/providerRevalidation.js";

const MAX_ACTIVE = 5000;
const LIMIT = 100;
const MAX_PAGES = 20;

const TEMPORARY_HTTP = new Set([
  429, 500, 502, 503, 504
]);

const TOKEN = /^[A-Za-z0-9_-]+$/;

const delay = (ms) =>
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

        signal:
          AbortSignal.timeout(45000)
      });

      if (!response.ok) {
        if (
          attempt < 2 &&
          TEMPORARY_HTTP.has(
            response.status
          )
        ) {
          await delay(1500);
          continue;
        }

        throw new Error(
          `Provider HTTP ${response.status}`
        );
      }

      return await response.json();
    } catch (error) {
      const retryable =
        error?.name === "TimeoutError" ||
        error?.name === "AbortError" ||
        error instanceof TypeError;

      if (
        !retryable ||
        attempt === 2
      ) {
        throw error;
      }

      await delay(1500);
    }
  }

  throw new Error(
    "Provider fetch failed."
  );
}

async function readBoard(source, board) {
  if (!TOKEN.test(board)) {
    throw new Error(
      "Invalid stored source board token."
    );
  }

  const token =
    encodeURIComponent(board);

  if (source === "greenhouse") {
    const root =
      `https://boards-api.greenhouse.io/v1/boards/${token}`;

    const [info, feed] =
      await Promise.all([
        fetchJson(root),

        fetchJson(
          `${root}/jobs?content=true`
        )
      ]);

    if (
      typeof info?.name !== "string" ||
      !info.name.trim()
    ) {
      throw new Error(
        "Greenhouse board metadata invalid."
      );
    }

    return feed;
  }

  if (source === "ashby") {
    return fetchJson(
      `https://api.ashbyhq.com/posting-api/job-board/${token}`
    );
  }

  if (source === "lever") {
    const jobs = [];

    for (
      let page = 0;
      page < MAX_PAGES;
      page++
    ) {
      const params =
        new URLSearchParams({
          mode: "json",
          skip: String(
            page * LIMIT
          ),
          limit: String(LIMIT)
        });

      const batch = await fetchJson(
        `https://api.lever.co/v0/postings/${token}?${params}`
      );

      if (!Array.isArray(batch)) {
        throw new Error(
          "Invalid Lever page."
        );
      }

      jobs.push(...batch);

      if (batch.length < LIMIT) {
        return jobs;
      }
    }

    throw new Error(
      "Lever pagination incomplete; cannot verify absences."
    );
  }

  throw new Error(
    `Unsupported provider: ${source}`
  );
}

async function main() {
  if (!process.env.MONGODB_URI) {
    throw new Error(
      "MONGODB_URI is missing."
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

  try {
    if (
      mongoose.connection.name !== "test"
    ) {
      throw new Error(
        "Database mismatch: expected 'test'."
      );
    }

    const count =
      await Internship.countDocuments({
        isActive: true
      });

    if (count > MAX_ACTIVE) {
      throw new Error(
        `More than ${MAX_ACTIVE} active records; audit cancelled.`
      );
    }

    const records =
      await Internship.find({
        isActive: true
      })
        .select(
          "source sourceBoard externalId company title applicationUrl"
        )
        .lean();

    const groups = new Map();

    for (const record of records) {
      const key =
        `${record.source}/${record.sourceBoard}`;

      if (!groups.has(key)) {
        groups.set(key, {
          source: record.source,
          board: record.sourceBoard,
          records: []
        });
      }

      groups
        .get(key)
        .records.push(record);
    }

    console.log(
      "\n=== INTERNMATCH AI PROVIDER REVALIDATION ==="
    );

    console.log(
      `Database: test; active: ${count}; boards: ${groups.size}`
    );

    console.log(
      "READ-ONLY: provider GET requests and MongoDB reads only.\n"
    );

    const report = [];
    let failedBoards = 0;

    for (
      const [key, group]
      of [...groups].sort(
        ([a], [b]) =>
          a.localeCompare(b)
      )
    ) {
      console.log(
        `Checking ${key} (${group.records.length} active records)...`
      );

      try {
        const feed = await readBoard(
          group.source,
          group.board
        );

        const byId =
          normalizeProviderFeed(
            group.source,
            feed
          );

        report.push(
          ...compareStoredToProvider(
            group.source,
            group.records,
            byId
          )
        );
      } catch (error) {
        failedBoards++;

        report.push(
          ...group.records.map(
            (record) => ({
              source: group.source,
              board: group.board,
              company: String(
                record.company || ""
              ),
              title: String(
                record.title || ""
              ).slice(0, 65),
              externalId: String(
                record.externalId || ""
              ),
              status:
                "BOARD_VERIFICATION_FAILED",
              details: String(
                error.message
              ).slice(0, 120)
            })
          )
        );
      }
    }

    const counts = new Map();

    for (const record of report) {
      counts.set(
        record.status,
        (
          counts.get(
            record.status
          ) || 0
        ) + 1
      );
    }

    console.log(
      "\nProvider verification status counts:"
    );

    console.table(
      [...counts].map(
        ([status, count]) => ({
          status,
          count
        })
      )
    );

    console.log(
      "\nRecords needing review (no automatic changes):"
    );

    const flagged = report.filter(
      (row) =>
        row.status !== "LISTED_MATCH"
    );

    console.table(
      flagged.map(
        ({
          source,
          board,
          company,
          title,
          status,
          details
        }) => ({
          source,
          board,
          company,
          title,
          status,
          details
        })
      )
    );

    console.log(
      `\nVerified records: ${report.length}/${count}`
    );

    console.log(
      `Review records: ${flagged.length}; boards with errors: ${failedBoards}`
    );

    console.log(
      "Absence from a complete board feed is NOT proof of permanent closure."
    );

    console.log(
      "No database records or indexes were changed."
    );

    if (failedBoards > 0) {
      process.exitCode = 1;
    }
  } finally {
    await mongoose.disconnect();
  }
}

main().catch((error) => {
  console.error(
    "Provider revalidation failed:",
    error.message
  );

  process.exitCode = 1;
});
