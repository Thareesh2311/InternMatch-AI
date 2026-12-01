
import test from "node:test";
import assert from "node:assert/strict";

import {
  evaluateImportCandidate,
  partitionImportCandidates
} from "../services/importQualityGate.js";

const lever = (
  id,
  text,
  commitment = "Intern"
) => ({
  id,
  text,
  categories: {
    commitment
  }
});

const gh = (
  id,
  title,
  internal_job_id = 200
) => ({
  id,
  title,
  internal_job_id
});

const ashby = (
  id,
  title,
  employmentType = "Intern",
  isListed = true
) => ({
  id,
  title,
  employmentType,
  isListed
});

test(
  "Lever technical SDE is approved",
  () => {
    const job = lever(
      "h",
      "Associate Software Development Engineer (SDE) Intern"
    );

    assert.equal(
      evaluateImportCandidate(
        "lever",
        job
      ).decision,
      "IMPORT"
    );
  }
);

test(
  "Fam security intern approved even with Full Time commitment",
  () => {
    assert.equal(
      evaluateImportCandidate(
        "lever",
        lever(
          "f",
          "Security Engineer Intern",
          "Full Time"
        )
      ).decision,
      "IMPORT"
    );
  }
);

test(
  "Lever HR is skipped",
  () => {
    assert.equal(
      evaluateImportCandidate(
        "lever",
        lever(
          "p",
          "People Operations Intern"
        )
      ).decision,
      "SKIP"
    );
  }
);

test(
  "IT recruitment HR is not mistaken as technical",
  () => {
    assert.equal(
      evaluateImportCandidate(
        "lever",
        lever(
          "p",
          "Talent Acquisition Intern - IT Recruitment"
        )
      ).decision,
      "SKIP"
    );
  }
);

test(
  "engineering full-time job is not automatically approved",
  () => {
    assert.equal(
      evaluateImportCandidate(
        "lever",
        lever(
          "d",
          "AI Engineer (R-20123)",
          "Full Time"
        )
      ).decision,
      "SKIP"
    );
  }
);

test(
  "engineering job with Intern commitment but no intern in title is review",
  () => {
    assert.equal(
      evaluateImportCandidate(
        "lever",
        lever(
          "d",
          "AI Engineer (R-20123)",
          "Intern"
        )
      ).decision,
      "REVIEW"
    );
  }
);

test(
  "ambiguous Intern is review",
  () => {
    assert.equal(
      evaluateImportCandidate(
        "lever",
        lever(
          "d",
          "Intern"
        )
      ).decision,
      "REVIEW"
    );
  }
);

test(
  "Greenhouse AI researcher is approved",
  () => {
    assert.equal(
      evaluateImportCandidate(
        "greenhouse",
        gh(
          2,
          "AI Researcher Intern"
        )
      ).decision,
      "IMPORT"
    );
  }
);

test(
  "Greenhouse nonpublic job skipped",
  () => {
    assert.equal(
      evaluateImportCandidate(
        "greenhouse",
        gh(
          2,
          "AI Researcher Intern",
          null
        )
      ).decision,
      "SKIP"
    );
  }
);

test(
  "Ashby marketing internship skipped",
  () => {
    assert.equal(
      evaluateImportCandidate(
        "ashby",
        ashby(
          "a",
          "Marketing internship (brand & communication)"
        )
      ).decision,
      "SKIP"
    );
  }
);

test(
  "Ashby unlisted internship skipped",
  () => {
    assert.equal(
      evaluateImportCandidate(
        "ashby",
        ashby(
          "a",
          "Software Engineer Intern",
          "Intern",
          false
        )
      ).decision,
      "SKIP"
    );
  }
);

test(
  "Mixed data and marketing role goes to review",
  () => {
    assert.equal(
      evaluateImportCandidate(
        "lever",
        lever(
          "x",
          "Data Analyst Intern - Marketing"
        )
      ).decision,
      "REVIEW"
    );
  }
);

test(
  "Ashby supports official URL-derived posting ID",
  () => {
    const candidate = {
      title: "Software Engineer Intern",
      jobUrl:
        "https://jobs.ashbyhq.com/example/abc-123",
      employmentType: "Intern",
      isListed: true
    };

    assert.equal(
      evaluateImportCandidate(
        "ashby",
        candidate
      ).externalId,
      "abc-123"
    );
  }
);

test(
  "missing posting ID requires review",
  () => {
    assert.equal(
      evaluateImportCandidate(
        "lever",
        lever(
          null,
          "Software Engineer Intern"
        )
      ).decision,
      "REVIEW"
    );
  }
);

test(
  "partition keeps unknown and HR jobs out of approved subset",
  () => {
    const result =
      partitionImportCandidates(
        "lever",
        [
          lever(
            "t",
            "Security Engineer Intern"
          ),

          lever(
            "n",
            "People Operations Intern"
          ),

          lever(
            "u",
            "Intern"
          )
        ]
      );

    assert.deepEqual(
      [
        result.approved.length,
        result.skipped.length,
        result.review.length
      ],
      [1, 1, 1]
    );
  }
);

test(
  "invalid provider rejected",
  () => {
    assert.throws(
      () =>
        evaluateImportCandidate(
          "foo",
          {}
        ),
      /Unsupported provider/
    );
  }
);

test(
  "malformed postings array rejected",
  () => {
    assert.throws(
      () =>
        partitionImportCandidates(
          "lever",
          null
        ),
      /must be an array/
    );
  }
);
