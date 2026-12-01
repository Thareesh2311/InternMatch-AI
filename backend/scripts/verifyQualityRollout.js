
import "dotenv/config";

import {
  createHash
} from "node:crypto";

import mongoose from "mongoose";

import connectDB from "../config/db.js";

import Internship from "../models/Internship.js";

import {
  syncGreenhouseBoard
} from "../services/greenhouseService.js";

import {
  syncLever,
  syncAshby
} from "../services/moreCompaniesService.js";

const BOARDS = [
  {
    label: "greenhouse/hackerrank",
    run: () =>
      syncGreenhouseBoard("hackerrank")
  },
  {
    label: "lever/hevodata",
    run: () =>
      syncLever(
        "Hevo Data",
        "hevodata"
      )
  },
  {
    label: "lever/paytm",
    run: () =>
      syncLever(
        "Paytm",
        "paytm"
      )
  },
  {
    label: "ashby/sarvam",
    run: () =>
      syncAshby(
        "Sarvam",
        "sarvam"
      )
  },
  {
    label: "lever/dnb",
    run: () =>
      syncLever(
        "Dun & Bradstreet",
        "dnb"
      )
  }
];

async function snapshot() {
  const documents =
    await Internship.find({})
      .sort({ _id: 1 })
      .lean();

  const digest =
    createHash("sha256");

  for (const document of documents) {
    digest.update(
      JSON.stringify(document)
    );

    digest.update("\n");
  }

  return {
    total: documents.length,

    active: documents.filter(
      (doc) =>
        doc.isActive === true
    ).length,

    inactive: documents.filter(
      (doc) =>
        doc.isActive === false
    ).length,

    fingerprint:
      digest.digest("hex")
  };
}

async function main() {
  const previousFlag =
    process.env.TECHNICAL_IMPORT_FILTER_ENABLED;

  try {
    // Reject all arguments, including --apply.
    if (process.argv.length !== 2) {
      throw new Error(
        "This audit accepts no arguments."
      );
    }

    await connectDB();

    if (
      mongoose.connection.name !== "test"
    ) {
      throw new Error(
        "Expected development database: test."
      );
    }

    // This affects this Node process only.
    // The .env file is not modified.
    process.env.TECHNICAL_IMPORT_FILTER_ENABLED =
      "true";

    const initial =
      await snapshot();

    console.log(
      "\n=== BATCH 0.7F.5C ROLLOUT AUDIT ==="
    );

    console.log(
      "Database: test"
    );

    console.log(
      "Mode: READ-ONLY PREVIEW"
    );

    console.log(
      "Writes authorized: NO"
    );

    console.log(
      `Before: ${initial.total} total / ` +
      `${initial.active} active / ` +
      `${initial.inactive} inactive`
    );

    const report = [];

    for (const board of BOARDS) {
      let result;
      let runError = null;

      try {
        result =
          await board.run();

        if (
          !result?.quality ||
          result.quality.mode !==
            "READ_ONLY_PREVIEW"
        ) {
          throw new Error(
            "Quality preview mode was not confirmed."
          );
        }

        if (
          result.quality.inserted !== 0 ||
          result.quality.retirements !== 0 ||
          result.quality.existingRecordsUpdated !== 0
        ) {
          throw new Error(
            "Write-related safety invariant failed."
          );
        }

        report.push({
          board: board.label,

          providerJobs:
            result.totalJobs,

          approved:
            result.quality.approved,

          skipped:
            result.quality.skipped,

          review:
            result.quality.review,

          wouldCreate:
            result.quality.wouldCreate,

          inserted:
            result.quality.inserted,

          status:
            "PREVIEW_PASS"
        });
      } catch (error) {
        runError = error;

        report.push({
          board: board.label,
          status:
            `FAILED: ${error.message}`
        });
      }

      // Confirm the full internship collection
      // is still identical after every board.
      const current =
        await snapshot();

      if (
        current.fingerprint !==
        initial.fingerprint
      ) {
        console.table(report);

        throw new Error(
          `Database contents changed while checking ${board.label}. ` +
          "Stop and investigate. A concurrent sync " +
          "could also be responsible."
        );
      }

      if (runError) {
        console.table(report);
        throw runError;
      }
    }

    console.table(report);

    const final =
      await snapshot();

    console.log(
      `After: ${final.total} total / ` +
      `${final.active} active / ` +
      `${final.inactive} inactive`
    );

    console.log(
      "Database fingerprint unchanged: PASS"
    );

    console.log(
      "All quality previews completed " +
      "without detected database changes."
    );

    console.log(
      "No apply action was attempted."
    );
  } finally {
    if (previousFlag === undefined) {
      delete process.env
        .TECHNICAL_IMPORT_FILTER_ENABLED;
    } else {
      process.env.TECHNICAL_IMPORT_FILTER_ENABLED =
        previousFlag;
    }

    await mongoose.disconnect()
      .catch(() => {});
  }
}

main().catch((error) => {
  console.error(
    "Rollout audit failed:",
    error.message
  );

  process.exitCode = 1;
});
