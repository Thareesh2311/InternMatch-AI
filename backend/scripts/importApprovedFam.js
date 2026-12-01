
import "dotenv/config";
import mongoose from "mongoose";

import connectDB from "../config/db.js";
import Internship from "../models/Internship.js";

import {
  syncLever
} from "../services/moreCompaniesService.js";

const COMPANY = "Fam";
const BOARD = "fampay";

const APPROVED = Object.freeze({
  id: "bbbbbfd2-1855-4991-82d5-84ef57607c24",
  title: "Security Engineer Intern",
  team: "Engineering",
  location: "Bengaluru",
  commitment: "Full Time",
  workplaceType: "onsite",
  applicationUrl:
    "https://jobs.lever.co/fampay/bbbbbfd2-1855-4991-82d5-84ef57607c24/apply"
});

const OTHER_INTERNSHIP_ID =
  "213870db-ddfd-4519-9a57-54691d89cca5";

const args = process.argv.slice(2);

const apply =
  args.includes("--apply");

const confirmation =
  args.includes(
    "--confirm=IMPORT-FAM-SECURITY"
  );

const allowedArgs = new Set([
  "--apply",
  "--confirm=IMPORT-FAM-SECURITY"
]);

if (args.some((arg) => !allowedArgs.has(arg))) {
  console.error("Unknown command argument.");
  process.exit(1);
}

if (apply !== confirmation) {
  console.error(
    "Use --apply and --confirm=IMPORT-FAM-SECURITY together."
  );
  process.exit(1);
}

const approvedFilter = {
  source: "lever",
  sourceBoard: BOARD,
  externalId: APPROVED.id
};

const otherFilter = {
  source: "lever",
  sourceBoard: BOARD,
  externalId: OTHER_INTERNSHIP_ID
};

const main = async () => {
  await connectDB();

  try {
    if (mongoose.connection.name !== "test") {
      throw new Error(
        "Database mismatch. Expected Atlas database: test."
      );
    }

    const beforeApproved =
      await Internship.findOne(
        approvedFilter
      ).lean();

    const beforePeopleCount =
      await Internship.countDocuments(
        otherFilter
      );

    console.log(
      "\n=== FAM APPROVED-POSTING PREVIEW ==="
    );

    const preview = await syncLever(
      COMPANY,
      BOARD,
      {
        approvedPosting: APPROVED,
        previewOnly: true
      }
    );

    if (preview.selectedCount !== 1) {
      throw new Error(
        "Expected exactly one approved posting."
      );
    }

    console.table([
      {
        company: COMPANY,
        board: BOARD,
        selectedTitle: APPROVED.title,
        selectedId: APPROVED.id,
        feedJobs: preview.totalJobs,
        existingRecord:
          Boolean(beforeApproved),
        currentlyActive:
          beforeApproved?.isActive === true,
        unrelatedInternshipsSelected: 0
      }
    ]);

    if (!apply) {
      console.log(
        "\nPREVIEW COMPLETE: no MongoDB writes."
      );

      console.log(
        "The People Operations posting is excluded."
      );

      return;
    }

    console.log(
      "\n=== IMPORTING APPROVED FAM POSTING ==="
    );

    const result = await syncLever(
      COMPANY,
      BOARD,
      {
        approvedPosting: APPROVED
      }
    );

    if (
      result.imported !== 1 ||
      result.selectedCount !== 1
    ) {
      throw new Error(
        "Unexpected selective import result."
      );
    }

    const afterApproved =
      await Internship.findOne(
        approvedFilter
      ).lean();

    const afterPeopleCount =
      await Internship.countDocuments(
        otherFilter
      );

    if (
      !afterApproved ||
      afterApproved.isActive !== true ||
      afterApproved.title !== APPROVED.title ||
      afterApproved.applicationUrl !==
        APPROVED.applicationUrl
    ) {
      throw new Error(
        "Approved record failed post-import verification."
      );
    }

    if (
      afterPeopleCount !== beforePeopleCount
    ) {
      throw new Error(
        "Unrelated People Operations record changed unexpectedly."
      );
    }

    console.log(
      "\n=== POST-IMPORT VERIFICATION ==="
    );

    console.table([
      {
        board: BOARD,
        imported: result.imported,
        approvedRecordActive:
          afterApproved.isActive,
        peopleOperationsCountBefore:
          beforePeopleCount,
        peopleOperationsCountAfter:
          afterPeopleCount
      }
    ]);

    console.log(
      "Fam selective import verified."
    );
  } finally {
    await mongoose.disconnect();
  }
};

main().catch((error) => {
  console.error(
    "Fam import failed:",
    error.message
  );

  process.exitCode = 1;
});
