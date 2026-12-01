
import "dotenv/config";
import mongoose from "mongoose";

import Resume from "../models/Resume.js";
import Internship from "../models/Internship.js";

const indexDefinitions = [
  {
    label: "Latest user resume",
    model: Resume,
    name: "idx_resume_user_createdAt_desc",
    keys: {
      user: 1,
      createdAt: -1
    }
  },
  {
    label: "Internship browsing",
    model: Internship,
    name: "idx_internship_active_published_seen",
    keys: {
      isActive: 1,
      firstPublishedAt: -1,
      firstSeenAt: -1
    }
  },
  {
    label: "Recommendation candidate ordering",
    model: Internship,
    name: "idx_internship_active_firstSeen",
    keys: {
      isActive: 1,
      firstSeenAt: -1
    }
  }
];

const args = process.argv.slice(2);
const apply = args.includes("--apply");

const dbArg = args.find(
  (value) => value.startsWith("--db=")
);

const expectedDb = dbArg
  ?.slice("--db=".length)
  .trim();

const sameKeys = (left, right) =>
  JSON.stringify(left) === JSON.stringify(right);

async function main() {
  if (!process.env.MONGODB_URI) {
    throw new Error(
      "MONGODB_URI is missing from the backend environment."
    );
  }

  if (apply && !expectedDb) {
    throw new Error(
      "To apply indexes, specify --apply --db=<database-name>."
    );
  }

  if (
    apply &&
    process.env.NODE_ENV === "production"
  ) {
    throw new Error(
      "Production index builds need a separately reviewed rollout. No changes made."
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

  const actualDb = mongoose.connection.name;

  console.log(
    "\n=== INTERNMATCH AI INDEX MIGRATION ==="
  );

  console.log(
    "Connected database:",
    actualDb
  );

  console.log(
    "Mode:",
    apply ? "APPLY" : "PREVIEW (read-only)"
  );

  if (
    expectedDb &&
    actualDb !== expectedDb
  ) {
    throw new Error(
      `Database mismatch: expected '${expectedDb}', connected to '${actualDb}'. No changes made.`
    );
  }

  const results = [];

  for (const def of indexDefinitions) {
    const existing =
      await def.model.collection.indexes();

    const sameName = existing.find(
      (item) => item.name === def.name
    );

    if (
      sameName &&
      !sameKeys(sameName.key, def.keys)
    ) {
      throw new Error(
        `Index name '${def.name}' already has different keys. No index was dropped.`
      );
    }

    const matching = existing.find(
      (item) =>
        sameKeys(item.key, def.keys)
    );

    if (matching) {
      results.push({
        purpose: def.label,
        index: matching.name,
        status: "EXISTS"
      });

      continue;
    }

    if (!apply) {
      results.push({
        purpose: def.label,
        index: def.name,
        status: "WOULD CREATE"
      });

      continue;
    }

    await def.model.collection.createIndex(
      def.keys,
      {
        name: def.name
      }
    );

    results.push({
      purpose: def.label,
      index: def.name,
      status: "CREATED"
    });
  }

  console.table(results);

  console.log(
    apply
      ? "Only indexes were created; no documents or indexes were deleted."
      : "Preview complete; no database changes were made."
  );
}

try {
  await main();
} catch (error) {
  console.error(
    "Index migration failed:",
    error.message
  );

  process.exitCode = 1;
} finally {
  await mongoose
    .disconnect()
    .catch(() => {});
}
