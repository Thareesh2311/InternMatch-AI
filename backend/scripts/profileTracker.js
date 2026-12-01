
import "dotenv/config";
import mongoose from "mongoose";
import { performance } from "node:perf_hooks";

import Application from "../models/Application.js";
import SavedInternship from "../models/SavedInternship.js";
import Internship from "../models/Internship.js";

const getExecutionStats = (plan) => {
  if (plan.executionStats) {
    return plan.executionStats;
  }

  const cursorStage = plan.stages?.find(
    (stage) => stage.$cursor?.executionStats
  );

  return cursorStage?.$cursor?.executionStats || {};
};

const getStages = (plan) => {
  const stages = new Set();
  const visited = new WeakSet();

  const walk = (value) => {
    if (
      !value ||
      typeof value !== "object" ||
      visited.has(value)
    ) {
      return;
    }

    visited.add(value);

    if (typeof value.stage === "string") {
      stages.add(value.stage);
    }

    if (Array.isArray(value)) {
      for (const item of value) {
        walk(item);
      }
      return;
    }

    for (const [key, child] of Object.entries(value)) {
      if (
        key.startsWith("$") &&
        !key.startsWith("$$")
      ) {
        stages.add(key);
      }

      if (typeof child === "object") {
        walk(child);
      }
    }
  };

  walk(plan.queryPlanner?.winningPlan || plan);

  return [...stages].join(", ") || "n/a";
};

const audit = async (label, task) => {
  const start = performance.now();

  const plan = await task();
  const stats = getExecutionStats(plan);

  return {
    query: label,
    returned: stats.nReturned ?? "n/a",
    docsExamined:
      stats.totalDocsExamined ?? "n/a",
    keysExamined:
      stats.totalKeysExamined ?? "n/a",
    mongoMs:
      stats.executionTimeMillis ?? "n/a",
    roundTripMs: Number(
      (performance.now() - start).toFixed(1)
    ),
    stages: getStages(plan)
  };
};

const showIndexes = async (model) => {
  const indexes = await model.collection.indexes();

  console.log(
    `\n${model.modelName} indexes:`
  );

  console.table(
    indexes.map((index) => ({
      name: index.name,
      keys: JSON.stringify(index.key),
      unique: Boolean(index.unique)
    }))
  );
};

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

  console.log(
    "\n=== INTERNMATCH AI TRACKER BASELINE ==="
  );

  console.log(
    "Database:",
    mongoose.connection.name
  );

  console.log(
    "Read-only: no records or indexes will be modified."
  );

  await showIndexes(Application);
  await showIndexes(SavedInternship);

  const sampleApplication =
    await Application.findOne({})
      .select("user")
      .lean();

  const sampleSaved =
    await SavedInternship.findOne({})
      .select("user")
      .lean();

  const rows = [];

  if (sampleApplication) {
    const user = sampleApplication.user;

    rows.push(
      await audit(
        "Application history",
        () =>
          Application.find({ user })
            .sort({
              appliedAt: -1,
              _id: -1
            })
            .limit(10)
            .select("-__v")
            .maxTimeMS(10000)
            .explain("executionStats")
      )
    );

    rows.push(
      await audit(
        "Application status filter",
        () =>
          Application.find({
            user,
            status: "Applied"
          })
            .sort({
              appliedAt: -1,
              _id: -1
            })
            .limit(10)
            .select("-__v")
            .maxTimeMS(10000)
            .explain("executionStats")
      )
    );

    rows.push(
      await audit(
        "Application statistics",
        () =>
          Application.aggregate([
            {
              $match: { user }
            },
            {
              $group: {
                _id: "$status",
                count: { $sum: 1 }
              }
            }
          ])
            .option({
              maxTimeMS: 10000
            })
            .explain("executionStats")
      )
    );
  } else {
    console.log(
      "\nNo application records: application queries skipped."
    );
  }

  if (sampleSaved) {
    const user = sampleSaved.user;

    rows.push(
      await audit(
        "Saved IDs lookup (find equivalent)",
        () =>
          SavedInternship.find({ user })
            .select("internship")
            .maxTimeMS(10000)
            .explain("executionStats")
      )
    );

    const pipeline = [
      {
        $match: { user }
      },
      {
        $lookup: {
          from: Internship.collection.name,
          localField: "internship",
          foreignField: "_id",
          as: "job"
        }
      },
      {
        $unwind: "$job"
      },
      {
        $sort: {
          savedAt: -1,
          _id: -1
        }
      },
      {
        $facet: {
          rows: [
            { $skip: 0 },
            { $limit: 10 }
          ],
          meta: [
            { $count: "total" }
          ]
        }
      }
    ];

    rows.push(
      await audit(
        "Saved list + pagination",
        () =>
          SavedInternship.aggregate(
            pipeline
          )
            .option({
              maxTimeMS: 10000
            })
            .explain("executionStats")
      )
    );
  } else {
    console.log(
      "\nNo saved internships: saved queries skipped."
    );
  }

  console.log(
    "\nQuery execution statistics:"
  );

  console.table(rows);

  console.log(
    "\nNo usernames, user IDs, notes, or application details were printed."
  );

  console.log(
    "No database writes or index changes were performed."
  );
}

try {
  await main();
} catch (error) {
  console.error(
    "Tracker audit failed:",
    error.message
  );

  process.exitCode = 1;
} finally {
  await mongoose
    .disconnect()
    .catch(() => {});
}
