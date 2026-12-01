
import test from "node:test";
import assert from "node:assert/strict";

import {
  auditInternshipRecord
} from "../services/internshipQualityAudit.js";

const NOW = new Date(
  "2026-11-23T12:00:00.000Z"
);

const base = {
  title: "Software Engineering Intern",

  location: "Bengaluru, India",

  workMode: "onsite",

  applicationUrl:
    "https://jobs.lever.co/example/123/apply",

  description:
    "Build and test reliable APIs and software services with the engineering team.",

  lastSyncedAt:
    new Date("2026-11-22T12:00:00.000Z"),

  firstPublishedAt:
    new Date("2026-11-15T12:00:00.000Z")
};

const inspect = (
  changes = {}
) => {
  return auditInternshipRecord(
    {
      ...base,
      ...changes
    },
    {
      now: NOW
    }
  );
};

test(
  "recent complete India internship has no audit flags",
  () => {
    assert.deepEqual(
      inspect(),
      []
    );
  }
);

test(
  "People Operations and recruitment titles are flagged",
  () => {
    assert.ok(
      inspect({
        title: "People Operations Intern"
      }).includes(
        "NON_TECHNICAL_TITLE_REVIEW"
      )
    );

    assert.ok(
      inspect({
        title: "Talent Acquisition Intern - IT Recruitment"
      }).includes(
        "NON_TECHNICAL_TITLE_REVIEW"
      )
    );
  }
);

test(
  "security engineering internship is not mislabeled HR",
  () => {
    assert.ok(
      !inspect({
        title: "Security Engineer Intern"
      }).includes(
        "NON_TECHNICAL_TITLE_REVIEW"
      )
    );
  }
);

test(
  "remote-US posting needs manual India eligibility verification",
  () => {
    const flags = inspect({
      location: "Remote - United States",
      workMode: "remote"
    });

    assert.ok(
      flags.includes(
        "REMOTE_INDIA_ELIGIBILITY_UNVERIFIED"
      )
    );

    assert.ok(
      flags.includes(
        "FOREIGN_LOCATION_HINT"
      )
    );
  }
);

test(
  "outdated sync is flagged, not declared expired",
  () => {
    const flags = inspect({
      lastSyncedAt:
        new Date("2026-10-01T12:00:00.000Z")
    });

    assert.ok(
      flags.includes(
        "SYNC_OVERDUE_REVIEW"
      )
    );

    assert.ok(
      !flags.includes("EXPIRED")
    );
  }
);

test(
  "old publication date calls for review, not deactivation",
  () => {
    const flags = inspect({
      firstPublishedAt:
        new Date("2025-01-01T00:00:00.000Z")
    });

    assert.ok(
      flags.includes(
        "OLD_PUBLICATION_DATE_REVIEW"
      )
    );

    assert.ok(
      !flags.includes("EXPIRED")
    );
  }
);

test(
  "missing publication date is reported as unknown",
  () => {
    assert.ok(
      inspect({
        firstPublishedAt: null
      }).includes(
        "PUBLISHED_DATE_UNKNOWN"
      )
    );
  }
);

test(
  "insecure URLs and weak descriptions are flagged",
  () => {
    const flags = inspect({
      applicationUrl:
        "http://example.com",

      description: ""
    });

    assert.ok(
      flags.includes(
        "APPLICATION_URL_INVALID"
      )
    );

    assert.ok(
      flags.includes(
        "DESCRIPTION_TOO_SHORT"
      )
    );
  }
);

test(
  "missing location and sync timestamp are identified",
  () => {
    const flags = inspect({
      location: "Not specified",
      lastSyncedAt: null
    });

    assert.ok(
      flags.includes(
        "LOCATION_UNKNOWN"
      )
    );

    assert.ok(
      flags.includes(
        "LAST_SYNC_UNKNOWN"
      )
    );
  }
);
