
import "dotenv/config";
import mongoose from "mongoose";

import Internship from "../models/Internship.js";

import {
  extractSkills
} from "../services/resumeMatcher.js";

const TECHNICAL_ROLE =
  /\b(?:ai|ml|data|analyst|analytics|engineering|engineer|developer|software|python|research|robotics|devops|cloud|backend|frontend|fullstack|full-stack|automation|qa|nlp|llm|cyber|technology)\b/i;

const INDIA_LOCATION =
  /\b(?:india|bengaluru|bangalore|hyderabad|chennai|pune|mumbai|delhi|noida|gurugram|gurgaon|kolkata|kochi|ahmedabad)\b/i;

async function diagnose() {
  if (!process.env.MONGODB_URI) {
    throw new Error(
      "MONGODB_URI is missing."
    );
  }

  await mongoose.connect(
    process.env.MONGODB_URI,
    {
      serverSelectionTimeoutMS: 10000
    }
  );

  const technicalFilter = {
    isActive: true,
    title: TECHNICAL_ROLE
  };

  const indiaFilter = {
    ...technicalFilter,
    location: INDIA_LOCATION
  };

  const [
    allInternships,
    activeInternships,
    technicalInternships,
    indiaTechnicalInternships,
    remoteWithoutIndiaLocation
  ] = await Promise.all([
    Internship.countDocuments({}),

    Internship.countDocuments({
      isActive: true
    }),

    Internship.countDocuments(
      technicalFilter
    ),

    Internship.countDocuments(
      indiaFilter
    ),

    Internship.countDocuments({
      isActive: true,
      workMode: "remote",
      location: {
        $not: INDIA_LOCATION
      }
    })
  ]);

  const candidates = await Internship.find(
    indiaFilter
  )
    .sort({
      firstSeenAt: -1
    })
    .limit(2000)
    .select("title description")
    .lean();

  const jobsWithDetectedSkills =
    candidates.filter((job) => {
      const text = [
        job.title || "",
        job.description || ""
      ].join(" ");

      return extractSkills(text).length > 0;
    }).length;

  console.log(
    "\n=== INTERNMATCH AI MATCHING DIAGNOSTIC ==="
  );

  console.table({
    totalStored: allInternships,
    activeListings: activeInternships,
    activeTechnicalTitles: technicalInternships,
    activeIndiaTechnicalTitles:
      indiaTechnicalInternships,
    candidatesExamined:
      candidates.length,
    candidatesWithRecognizedJobSkills:
      jobsWithDetectedSkills,
    activeRemoteListingsWithoutIndiaLocation:
      remoteWithoutIndiaLocation
  });

  console.log(
    "No database records were changed."
  );

  console.log(
    "Remote listings outside the India-location filter are not necessarily eligible for Indian applicants."
  );
}

try {
  await diagnose();
} catch (error) {
  console.error(
    "Diagnostic failed:",
    error.message
  );

  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
