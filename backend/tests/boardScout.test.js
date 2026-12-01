
import test from "node:test";
import assert from "node:assert/strict";

import {
  previewJob,
  summarizeBoard
} from "../services/boardScout.js";

test(
  "India ML internship is recognized",
  () => {
    const job = previewJob(
      "greenhouse",
      {
        title: "Machine Learning Intern",
        location: {
          name: "Bengaluru, India"
        },
        absolute_url:
          "https://job-boards.greenhouse.io/company/jobs/1"
      }
    );

    assert.equal(
      job.technicalTitle,
      true
    );

    assert.equal(
      job.indiaLocationHint,
      true
    );
  }
);

test(
  "Full-time engineer is not an internship",
  () => {
    const result = previewJob(
      "greenhouse",
      {
        title: "Senior Java Engineer",
        absolute_url:
          "https://example.org/1"
      }
    );

    assert.equal(result, null);
  }
);

test(
  "HR intern is not labeled technical",
  () => {
    const job = previewJob(
      "greenhouse",
      {
        title: "HR Intern",
        location: {
          name: "India"
        },
        absolute_url:
          "https://example.org/1"
      }
    );

    assert.equal(
      job.technicalTitle,
      false
    );
  }
);

test(
  "Remote US is not assumed India eligible",
  () => {
    const job = previewJob(
      "greenhouse",
      {
        title: "AI Intern",
        location: {
          name: "Remote - US"
        },
        absolute_url:
          "https://example.org/1"
      }
    );

    assert.equal(
      job.indiaLocationHint,
      false
    );

    assert.equal(
      job.remoteLocationHint,
      true
    );
  }
);

test(
  "Lever internship commitment is recognized",
  () => {
    const job = previewJob(
      "lever",
      {
        text: "Backend Engineer",
        categories: {
          commitment: "Intern",
          location: "Pune, India"
        },
        applyUrl:
          "https://jobs.lever.co/company/123/apply"
      }
    );

    assert.equal(
      job.technicalTitle,
      true
    );
  }
);

test(
  "Unlisted Ashby jobs are excluded",
  () => {
    const job = previewJob(
      "ashby",
      {
        title: "Software Engineering Intern",
        isListed: false,
        jobUrl:
          "https://jobs.ashbyhq.com/company/id",
        applyUrl:
          "https://jobs.ashbyhq.com/company/id/application"
      }
    );

    assert.equal(job, null);
  }
);

test(
  "Non-HTTPS URLs are rejected",
  () => {
    const job = previewJob(
      "greenhouse",
      {
        title: "Python Intern",
        absolute_url:
          "http://example.org/job"
      }
    );

    assert.equal(job, null);
  }
);

test(
  "Board summary excludes full-time roles",
  () => {
    const summary = summarizeBoard(
      "greenhouse",
      [
        {
          title: "Python Intern",
          location: {
            name: "India"
          },
          absolute_url:
            "https://example.org/1"
        },
        {
          title: "Senior Backend Engineer",
          location: {
            name: "India"
          },
          absolute_url:
            "https://example.org/2"
        }
      ]
    );

    assert.equal(
      summary.allJobs,
      2
    );

    assert.equal(
      summary.internshipCandidates,
      1
    );

    assert.equal(
      summary.technicalIndiaLocationHints,
      1
    );
  }
);
