
import "dotenv/config";
import mongoose from "mongoose";

import Internship from "../models/Internship.js";
import { extractSkills } from "../services/resumeMatcher.js";

const TECHNICAL_ROLE =
  /\b(?:ai|ml|data|analyst|analytics|engineering|engineer|developer|software|python|research|robotics|devops|cloud|backend|frontend|fullstack|full-stack|automation|qa|nlp|llm|cyber|technology)\b/i;

const INDIA_LOCATION =
  /\b(?:india|bengaluru|bangalore|hyderabad|chennai|pune|mumbai|delhi|noida|gurugram|gurgaon|kolkata|kochi|ahmedabad)\b/i;

const configuredCount = (value) =>
  new Set(
    String(value || "")
      .split(",")
      .map((x) => x.trim())
      .filter(Boolean)
  ).size;

async function main() {
  if (!process.env.MONGODB_URI) {
    throw new Error("MONGODB_URI is not configured.");
  }

  await mongoose.connect(process.env.MONGODB_URI, {
    serverSelectionTimeoutMS: 10000
  });

  console.log("\nConfigured job boards (counts only):");

  console.table({
    greenhouse: configuredCount(
      process.env.GREENHOUSE_BOARD_TOKENS
    ),
    lever: configuredCount(
      process.env.LEVER_COMPANIES
    ),
    ashby: configuredCount(
      process.env.ASHBY_COMPANIES
    )
  });

  const MAX_ROWS = 10000;

  const listings = await Internship.find({})
    .select(
      "source sourceBoard company title description location isActive firstPublishedAt lastSyncedAt"
    )
    .limit(MAX_ROWS + 1)
    .lean();

  if (listings.length > MAX_ROWS) {
    throw new Error(
      `Diagnostic exceeds ${MAX_ROWS} records; aborting without changes.`
    );
  }

  const groups = new Map();
  const excludedTitles = [];
  const missingJobSkills = [];
  let undatedLever = 0;

  for (const job of listings) {
    const key = `${job.source}\u0000${job.sourceBoard}`;

    if (!groups.has(key)) {
      groups.set(key, {
        source: job.source,
        board: job.sourceBoard,
        company: job.company,
        stored: 0,
        active: 0,
        technical: 0,
        indiaTechnical: 0,
        withDetectedJobSkills: 0,
        lastSynced: "—"
      });
    }

    const group = groups.get(key);
    group.stored++;

    if (!job.isActive) continue;

    group.active++;

    if (job.lastSyncedAt) {
      const date = new Date(job.lastSyncedAt)
        .toISOString()
        .slice(0, 10);

      if (
        group.lastSynced === "—" ||
        date > group.lastSynced
      ) {
        group.lastSynced = date;
      }
    }

    if (
      job.source === "lever" &&
      !job.firstPublishedAt
    ) {
      undatedLever++;
    }

    if (!TECHNICAL_ROLE.test(job.title || "")) {
      if (excludedTitles.length < 8) {
        excludedTitles.push(
          `${job.company}: ${job.title}`
        );
      }
      continue;
    }

    group.technical++;

    if (!INDIA_LOCATION.test(job.location || "")) {
      continue;
    }

    group.indiaTechnical++;

    const detected = extractSkills(
      `${job.title || ""} ${job.description || ""}`
    );

    if (detected.length) {
      group.withDetectedJobSkills++;
    } else if (missingJobSkills.length < 8) {
      missingJobSkills.push(
        `${job.company}: ${job.title}`
      );
    }
  }

  console.log("\nBreakdown by source board:");

  console.table(
    [...groups.values()].sort(
      (a, b) => b.active - a.active
    )
  );

  console.log(
    "\nActive Lever listings without publish date:",
    undatedLever
  );

  console.log(
    "\nSample active titles excluded by technical-title filter:"
  );

  console.log(
    excludedTitles.length
      ? excludedTitles.join("\n")
      : "None sampled"
  );

  console.log(
    "\nSample India technical jobs with no recognized skills:"
  );

  console.log(
    missingJobSkills.length
      ? missingJobSkills.join("\n")
      : "None sampled"
  );

  console.log(
    "\nREAD-ONLY: No database changes were made."
  );
}

try {
  await main();
} catch (error) {
  console.error(
    "Coverage diagnostic failed:",
    error.message
  );
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
