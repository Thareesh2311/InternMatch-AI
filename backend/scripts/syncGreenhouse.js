
import "dotenv/config";
import mongoose from "mongoose";

import connectDB from "../config/db.js";
import { syncGreenhouseBoard } from "../services/greenhouseService.js";

const boardTokens = [
  ...new Set(
    (process.env.GREENHOUSE_BOARD_TOKENS || "")
      .split(",")
      .map((token) => token.trim())
      .filter(Boolean)
  )
];

const main = async () => {
  if (boardTokens.length === 0) {
    console.error(
      "Set GREENHOUSE_BOARD_TOKENS in backend/.env first."
    );
    process.exitCode = 1;
    return;
  }

  await connectDB();

  let failed = 0;

  for (const token of boardTokens) {
    try {
      const result = await syncGreenhouseBoard(token);

      console.log("--------------------------------");
      console.log(`Company: ${result.company}`);
      console.log(`Board: ${result.board}`);
      console.log(`Jobs found: ${result.totalJobs}`);
      console.log(
        `Internships imported: ${result.matchingInternships}`
      );
    } catch (error) {
      failed += 1;
      console.error(
        `Sync failed for ${token}: ${error.message}`
      );
    }
  }

  await mongoose.disconnect();

  if (failed > 0) {
    process.exitCode = 1;
  }

  console.log("Internship sync finished.");
};

main().catch(async (error) => {
  console.error("Sync error:", error.message);
  process.exitCode = 1;
  await mongoose.disconnect().catch(() => {});
});
