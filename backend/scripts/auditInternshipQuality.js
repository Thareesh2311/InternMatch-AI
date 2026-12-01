
import "dotenv/config";
import mongoose from "mongoose";

import connectDB from "../config/db.js";

import Internship from "../models/Internship.js";

import {
  auditInternshipRecord
} from "../services/internshipQualityAudit.js";

const MAX_ACTIVE_RECORDS = 5000;

const main = async () => {
  await connectDB();

  try {
    // Verify the intended database.
    if (
      mongoose.connection.name !== "test"
    ) {
      throw new Error(
        "Expected database 'test'; audit cancelled."
      );
    }

    // Count active and inactive internships.
    const [
      activeCount,
      inactiveCount
    ] = await Promise.all([
      Internship.countDocuments({
        isActive: true
      }),

      Internship.countDocuments({
        isActive: false
      })
    ]);

    if (
      activeCount > MAX_ACTIVE_RECORDS
    ) {
      throw new Error(
        `Audit limited to ${MAX_ACTIVE_RECORDS} active records; ` +
        "use a paginated audit for larger datasets."
      );
    }

    // Fetch only required fields.
    const jobs = await Internship.find({
      isActive: true
    })
      .select(
        "source sourceBoard externalId company title location " +
        "workMode applicationUrl description stipend " +
        "firstPublishedAt lastSyncedAt"
      )
      .lean();

    const now = new Date();

    const issues = new Map();
    const boards = new Map();
    const reviewRows = [];

    let knownPublished = 0;
    let knownStipend = 0;

    for (const job of jobs) {
      const flags = auditInternshipRecord(
        job,
        { now }
      );

      const boardKey =
        `${job.source}/${job.sourceBoard}`;

      const board = boards.get(boardKey) || {
        board: boardKey,
        active: 0,
        withFlags: 0
      };

      board.active += 1;

      if (flags.length) {
        board.withFlags += 1;
      }

      boards.set(
        boardKey,
        board
      );

      // Publication date availability.
      if (job.firstPublishedAt) {
        knownPublished += 1;
      }

      // Stipend availability.
      if (
        typeof job.stipend === "number" &&
        job.stipend > 0
      ) {
        knownStipend += 1;
      }

      // Count quality issues.
      for (const flag of flags) {
        issues.set(
          flag,
          (issues.get(flag) || 0) + 1
        );
      }

      // Add flagged records to review table.
      if (flags.length) {
        reviewRows.push({
          company: job.company,

          title: String(
            job.title || ""
          ).slice(0, 65),

          board: boardKey,

          issues: flags.join(", ")
        });
      }
    }

    console.log(
      "\n=== INTERNMATCH AI QUALITY AUDIT (READ-ONLY) ==="
    );

    console.log(
      `Database: ${mongoose.connection.name}`
    );

    // SECTION A: Inventory overview.
    console.table([
      {
        activeRecords: activeCount,
        inactiveRecords: inactiveCount,
        examinedActive: jobs.length,

        activeWithPublishedDate:
          knownPublished,

        activeWithKnownStipend:
          knownStipend,

        activeWithAuditFlags:
          reviewRows.length
      }
    ]);

    // SECTION B: Source-board breakdown.
    console.log(
      "\nActive records by source board:"
    );

    console.table(
      [...boards.values()].sort(
        (a, b) =>
          a.board.localeCompare(b.board)
      )
    );

    // SECTION C: Quality issue counts.
    console.log(
      "\nFlag counts (may overlap for the same job):"
    );

    console.table(
      [...issues.entries()]
        .map(([flag, count]) => ({
          flag,
          count
        }))
        .sort(
          (a, b) =>
            b.count - a.count
        )
    );

    // SECTION D: Records requiring review.
    console.log(
      "\nRecords requiring manual review (first 40):"
    );

    console.table(
      reviewRows.slice(0, 40)
    );

    if (
      reviewRows.length > 40
    ) {
      console.log(
        `${reviewRows.length - 40} more flagged records not printed.`
      );
    }

    console.log(
      "\nNo database writes or provider requests were made."
    );

    console.log(
      "Flags do not prove a listing is closed, expired, or India-ineligible."
    );

    console.log(
      "Meraki Labs' previously blocked feed requires separate provider revalidation."
    );

  } finally {
    await mongoose.disconnect();
  }
};

main().catch((error) => {
  console.error(
    "Quality audit failed:",
    error.message
  );

  process.exitCode = 1;
});
