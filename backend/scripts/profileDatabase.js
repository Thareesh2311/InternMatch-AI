
import "dotenv/config";
import mongoose from "mongoose";
import { performance } from "node:perf_hooks";

import Resume from "../models/Resume.js";
import Internship from "../models/Internship.js";

import {
  extractSkills,
  calculateResumeMatch
} from "../services/resumeMatcher.js";

const TECHNICAL_ROLE =
  /\b(?:ai|ml|machine[\s-]+learning|deep[\s-]+learning|artificial[\s-]+intelligence|data|analyst|analytics|engineering|engineer|developer|software|python|research|robotics?|hardware|devops|cloud|back[\s-]?end|front[\s-]?end|full[\s-]?stack|automation|quality[\s-]+assurance|qa|qae|sdet|test(?:ing)?|nlp|llm|cyber|technology|information[\s-]+technology|web|it)\b/i;

const INDIA_LOCATION =
  /\b(?:india|bengaluru|bangalore|hyderabad|chennai|pune|mumbai|delhi|noida|gurugram|gurgaon|kolkata|kochi|ahmedabad)\b/i;

const getStages = (plan) => {
  const stages = new Set();
  const visited = new WeakSet();

  const visit = (value) => {
    if (!value || typeof value !== "object") return;
    if (visited.has(value)) return;

    visited.add(value);

    if (typeof value.stage === "string") {
      stages.add(value.stage);
    }

    for (const child of Object.values(value)) {
      if (typeof child === "object") {
        visit(child);
      }
    }
  };

  visit(plan.queryPlanner?.winningPlan);
  visit(plan.executionStats?.executionStages);

  return [...stages];
};

const profileQuery = async (name, query) => {
  const start = performance.now();

  const plan = await query.explain("executionStats");

  const roundTripMs = performance.now() - start;
  const stats = plan.executionStats || {};

  return {
    query: name,
    returned: stats.nReturned ?? "n/a",
    docsExamined:
      stats.totalDocsExamined ?? "n/a",
    keysExamined:
      stats.totalKeysExamined ?? "n/a",
    dbMs:
      stats.executionTimeMillis ?? "n/a",
    roundTripMs: Number(
      roundTripMs.toFixed(1)
    ),
    stages:
      getStages(plan).join(", ") || "unknown"
  };
};

const showIndexes = async (model) => {
  const indexes =
    await model.collection.indexes();

  console.log(`\n${model.modelName} indexes:`);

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
      serverSelectionTimeoutMS: 10000,
      autoIndex: false,
      autoCreate: false
    }
  );

  console.log(
    "\n=== INTERNMATCH AI DATABASE BASELINE ==="
  );

  console.log(
    "Database:",
    mongoose.connection.name
  );

  console.log(
    "This diagnostic does not modify records or indexes."
  );

  await showIndexes(Resume);
  await showIndexes(Internship);

  const rows = [];

  const sample = await Resume.findOne({})
    .select("user")
    .lean();

  if (sample?.user) {
    rows.push(
      await profileQuery(
        "Latest resume lookup",
        Resume.findOne({
          user: sample.user
        })
          .sort({ createdAt: -1 })
          .select(
            "_id createdAt parsingStatus"
          )
      )
    );
  } else {
    console.log(
      "No resume records: resume lookup skipped."
    );
  }

  rows.push(
    await profileQuery(
      "Internship browsing",
      Internship.find({
        isActive: true
      })
        .sort({
          firstPublishedAt: -1,
          firstSeenAt: -1
        })
        .limit(10)
        .select("-description")
    )
  );

  const recommendationFilter = {
    isActive: true,
    title: TECHNICAL_ROLE,
    location: INDIA_LOCATION
  };

  rows.push(
    await profileQuery(
      "Recommendation candidate fetch",
      Internship.find(
        recommendationFilter
      )
        .sort({
          firstSeenAt: -1
        })
        .limit(2001)
    )
  );

  console.log(
    "\nQuery execution statistics:"
  );

  console.table(rows);

  const candidates = await Internship.find(
    recommendationFilter
  )
    .sort({ firstSeenAt: -1 })
    .limit(2000)
    .select("title description")
    .lean();

  const scenarios = [
    [
      "Data Science",
      "Python Machine Learning Pandas NumPy SQL Statistics"
    ],
    [
      "Java Backend",
      "Java Spring Boot SQL REST APIs Git"
    ],
    [
      "Full Stack",
      "JavaScript React Node.js Express MongoDB Git"
    ]
  ];

  const cpuResults = [];

  for (const [
    scenario,
    sampleText
  ] of scenarios) {
    const skills = extractSkills(
      sampleText
    );

    const start = performance.now();

    const ranked = candidates
      .map((job) =>
        calculateResumeMatch(
          skills,
          job
        )
      )
      .filter(
        (result) =>
          result.matchedSkills.length > 0
      )
      .sort(
        (a, b) =>
          b.relevanceScore -
          a.relevanceScore
      );

    cpuResults.push({
      syntheticProfile: scenario,
      candidates: candidates.length,
      matched: ranked.length,
      matchingMs: Number(
        (
          performance.now() - start
        ).toFixed(2)
      )
    });
  }

  console.log(
    "\nMatching CPU baseline (synthetic skill profiles):"
  );

  console.table(cpuResults);

  console.log(
    "\nNo resume text, user IDs, or credentials were printed."
  );

  console.log(
    "Small datasets may produce near-zero database timings."
  );
}

try {
  await main();
} catch (error) {
  console.error(
    "Performance audit failed:",
    error.message
  );

  process.exitCode = 1;
} finally {
  await mongoose
    .disconnect()
    .catch(() => {});
}
