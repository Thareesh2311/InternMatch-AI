
import "dotenv/config";
import mongoose from "mongoose";

import connectDB from "../config/db.js";

import {
  syncLever,
  syncAshby
} from "../services/moreCompaniesService.js";

const parseCompanies = (value) => {
  const entries = String(value || "")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);

  const byToken = new Map();

  for (const entry of entries) {
    const separator =
      entry.lastIndexOf("|");

    if (separator < 1) {
      throw new Error(
        `Invalid company configuration entry: ${entry}`
      );
    }

    const company = entry
      .slice(0, separator)
      .trim();

    const token = entry
      .slice(separator + 1)
      .trim();

    if (
      !company ||
      !/^[a-zA-Z0-9_-]+$/.test(token)
    ) {
      throw new Error(
        `Invalid company or board token in: ${entry}`
      );
    }

    if (
      byToken.has(token) &&
      byToken.get(token).company !== company
    ) {
      throw new Error(
        `Conflicting company names for board: ${token}`
      );
    }

    byToken.set(token, {
      company,
      token
    });
  }

  return [...byToken.values()];
};

const sources = [
  {
    name: "Lever",
    companies: parseCompanies(
      process.env.LEVER_COMPANIES
    ),
    sync: syncLever
  },

  {
    name: "Ashby",
    companies: parseCompanies(
      process.env.ASHBY_COMPANIES
    ),
    sync: syncAshby
  }
];

const main = async () => {
  if (
    sources.every(
      (source) =>
        source.companies.length === 0
    )
  ) {
    console.error(
      "No LEVER_COMPANIES or ASHBY_COMPANIES are configured."
    );

    process.exitCode = 1;
    return;
  }

  await connectDB();

  let failed = 0;

  for (const source of sources) {
    for (
      const { company, token }
      of source.companies
    ) {
      try {
        const result =
          await source.sync(
            company,
            token
          );

        console.log(
          `${source.name} | ${company} | ` +
          `${result.imported} internships imported`
        );
      } catch (error) {
        failed++;

        console.error(
          `${source.name} | ${company} | ` +
          `FAILED: ${error.message}`
        );
      }
    }
  }

  console.log(
    "Multi-company sync finished."
  );

  if (failed > 0) {
    process.exitCode = 1;
  }

  await mongoose.disconnect();
};

main().catch(async (error) => {
  console.error(error.message);

  process.exitCode = 1;

  await mongoose
    .disconnect()
    .catch(() => {});
});
