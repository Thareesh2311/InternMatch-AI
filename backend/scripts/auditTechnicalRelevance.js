
import "dotenv/config";
import mongoose from "mongoose";

import connectDB from "../config/db.js";
import Internship from "../models/Internship.js";

import {
  classifyTechnicalInternship,
  withTechnicalInternshipFilter
} from "../services/technicalRelevance.js";

async function main() {
  await connectDB();

  try {
    if (
      mongoose.connection.name !== "test"
    ) {
      throw new Error(
        "Wrong database; expected test."
      );
    }

    const count =
      await Internship.countDocuments({
        isActive: true
      });

    if (count > 5000) {
      throw new Error(
        "Too many active records; " +
        "use a paginated preview."
      );
    }

    const jobs = await Internship.find({
      isActive: true
    })
      .select(
        "_id company source sourceBoard externalId title"
      )
      .sort({
        company: 1,
        title: 1
      })
      .lean();

    const categorized = jobs.map(
      (job) => ({
        ...job,
        ...classifyTechnicalInternship(job)
      })
    );

    const counts = {
      technical: 0,
      nontechnical: 0,
      review: 0
    };

    for (const job of categorized) {
      counts[job.category]++;
    }

    // Run the actual MongoDB technical query.
    const mongoMatches =
      await Internship.find(
        withTechnicalInternshipFilter({
          isActive: true
        })
      )
        .select("_id")
        .lean();

    // Independently compare the records
    // selected by JavaScript and MongoDB.
    const expectedIds = new Set(
      categorized
        .filter(
          (job) =>
            job.category === "technical"
        )
        .map(
          (job) =>
            String(job._id)
        )
    );

    const actualIds = new Set(
      mongoMatches.map(
        (job) =>
          String(job._id)
      )
    );

    const differs =
      expectedIds.size !== actualIds.size ||
      [...expectedIds].some(
        (id) =>
          !actualIds.has(id)
      );

    if (differs) {
      throw new Error(
        "Classifier/MongoDB query disagree. " +
        "Do not enable the filter."
      );
    }

    console.log(
      "\n=== BATCH 0.7F.4 TECHNICAL RELEVANCE PREVIEW ==="
    );

    console.log(
      "Database: test; mode: READ-ONLY"
    );

    console.table([
      {
        active: count,
        technical: counts.technical,
        nontechnical: counts.nontechnical,
        review: counts.review,
        queryAgreement: "PASS"
      }
    ]);

    console.log(
      "\nRecords requiring review or excluded " +
      "from technical discovery:"
    );

    console.table(
      categorized
        .filter(
          (job) =>
            job.category !== "technical"
        )
        .map(
          (job) => ({
            company: job.company,
            title: job.title,
            board:
              `${job.source}/${job.sourceBoard}`,
            category: job.category,
            reason: job.reason
          })
        )
    );

    console.log(
      "\nNo records changed."
    );

    console.log(
      "Technical matching is not enabled " +
      "by this script."
    );
  } finally {
    await mongoose.disconnect();
  }
}

main().catch((error) => {
  console.error(
    "Audit failed:",
    error.message
  );

  process.exitCode = 1;
});
