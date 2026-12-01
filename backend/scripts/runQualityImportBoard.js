
import "dotenv/config";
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

import {
  QUALITY_APPLY_CONFIRMATION
} from "../services/importQualityPersistence.js";

function parseArguments(args) {
  const options = {
    source: null,
    board: null,
    company: null,
    apply: false
  };

  let confirmation = null;

  for (
    let i = 0;
    i < args.length;
    i++
  ) {
    const arg = args[i];

    if (
      [
        "--source",
        "--board",
        "--company"
      ].includes(arg)
    ) {
      const name = arg.slice(2);
      const value = args[++i];

      if (
        !value ||
        value.startsWith("--") ||
        options[name] !== null
      ) {
        throw new Error(
          `Missing/duplicate value for ${arg}`
        );
      }

      options[name] = value;
    } else if (
      arg === "--apply" &&
      !options.apply
    ) {
      options.apply = true;
    } else if (
      arg.startsWith("--confirm=") &&
      confirmation === null
    ) {
      confirmation =
        arg.slice("--confirm=".length);
    } else {
      throw new Error(
        `Unsupported argument: ${arg}`
      );
    }
  }

  if (
    ![
      "greenhouse",
      "lever",
      "ashby"
    ].includes(options.source)
  ) {
    throw new Error(
      "Use --source greenhouse|lever|ashby"
    );
  }

  if (
    !options.board ||
    !/^[A-Za-z0-9_-]+$/.test(
      options.board
    )
  ) {
    throw new Error(
      "Supply a valid --board token."
    );
  }

  if (
    options.source === "greenhouse" &&
    options.company
  ) {
    throw new Error(
      "Greenhouse company comes from board metadata; omit --company."
    );
  }

  if (
    options.source !== "greenhouse" &&
    !options.company?.trim()
  ) {
    throw new Error(
      "Lever and Ashby require --company."
    );
  }

  // Preserve the selective Fam workflow.
  if (
    options.source === "lever" &&
    options.board.toLowerCase() === "fampay"
  ) {
    throw new Error(
      "Use the existing exact-approved Fam importer instead."
    );
  }

  if (
    options.apply &&
    confirmation !== QUALITY_APPLY_CONFIRMATION
  ) {
    throw new Error(
      `Apply requires --confirm=${QUALITY_APPLY_CONFIRMATION}`
    );
  }

  if (
    !options.apply &&
    confirmation !== null
  ) {
    throw new Error(
      "--confirm requires --apply."
    );
  }

  return options;
}

async function main() {
  const args =
    parseArguments(
      process.argv.slice(2)
    );

  // Only this Node process uses this setting.
  // The .env file is not modified.
  process.env.TECHNICAL_IMPORT_FILTER_ENABLED =
    "true";

  await connectDB();

  try {
    if (
      mongoose.connection.name !== "test"
    ) {
      throw new Error(
        "Database mismatch: expected test."
      );
    }

    const before = {
      total:
        await Internship.countDocuments({}),

      active:
        await Internship.countDocuments({
          isActive: true
        }),

      inactive:
        await Internship.countDocuments({
          isActive: false
        })
    };

    const syncOptions = args.apply
      ? {
          qualityApplyConfirmation:
            QUALITY_APPLY_CONFIRMATION
        }
      : {};

    console.log(
      "\n=== IMPORT QUALITY / INSERT-ONLY ==="
    );

    console.log(
      `Board: ${args.source}/${args.board}`
    );

    console.log(
      `Mode: ${
        args.apply
          ? "CONFIRMED INSERT-ONLY"
          : "READ-ONLY PREVIEW"
      }`
    );

    let result;

    if (args.source === "greenhouse") {
      result =
        await syncGreenhouseBoard(
          args.board,
          syncOptions
        );
    } else if (
      args.source === "lever"
    ) {
      result = await syncLever(
        args.company,
        args.board,
        syncOptions
      );
    } else {
      result = await syncAshby(
        args.company,
        args.board,
        syncOptions
      );
    }

    if (!result.quality) {
      throw new Error(
        "Importer did not enter quality mode."
      );
    }

    console.table([
      {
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

        retirements:
          result.quality.retirements,

        existingUpdated:
          result.quality.existingRecordsUpdated
      }
    ]);

    const after = {
      total:
        await Internship.countDocuments({}),

      active:
        await Internship.countDocuments({
          isActive: true
        }),

      inactive:
        await Internship.countDocuments({
          isActive: false
        })
    };

    console.table([
      {
        when: "before",
        ...before
      },

      {
        when: "after",
        ...after
      }
    ]);

    if (
      !args.apply &&
      JSON.stringify(before) !==
        JSON.stringify(after)
    ) {
      console.warn(
        "Counts changed during preview; investigate concurrent writers."
      );

      process.exitCode = 1;
    }

    if (
      after.inactive !== before.inactive
    ) {
      console.warn(
        "Inactive count changed; investigate concurrent jobs."
      );

      process.exitCode = 1;
    }

    if (
      result.quality.retirements !== 0 ||
      result.quality.existingRecordsUpdated !== 0
    ) {
      throw new Error(
        "Quality-mode safety invariant failed."
      );
    }

    console.log(
      "Quality mode: no existing-row updates, " +
      "reactivations, retirements or deletions."
    );
  } finally {
    await mongoose.disconnect();
  }
}

main().catch((error) => {
  console.error(
    "Quality import failed:",
    error.message
  );

  process.exitCode = 1;
});
