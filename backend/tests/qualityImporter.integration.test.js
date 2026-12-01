
import test, {
  before,
  beforeEach,
  after,
  afterEach
} from "node:test";

import assert from "node:assert/strict";
import mongoose from "mongoose";

import {
  MongoMemoryServer
} from "mongodb-memory-server-core";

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

let memoryServer;
let originalFetch;
let originalQualityFlag;

const storedJob = (
  id,
  title,
  source = "lever"
) => ({
  source,
  sourceBoard: "example",
  externalId: String(id),
  company: "Example",
  title,
  location: "Bengaluru, India",

  applicationUrl:
    `https://example.org/jobs/${id}`,

  isActive: true
});

const leverJob = (
  id,
  title,
  commitment = "Intern"
) => ({
  id,
  text: title,

  categories: {
    commitment,
    location: "Bengaluru, India"
  },

  workplaceType: "onsite",

  applyUrl:
    `https://jobs.lever.co/example/${id}/apply`,

  descriptionPlain:
    "Software design, testing, and Python APIs."
});

const greenhouseJob = (
  id,
  title
) => ({
  id,
  title,
  internal_job_id: id + 100,

  absolute_url:
    `https://boards.greenhouse.io/example/jobs/${id}`,

  location: {
    name: "Bengaluru, India"
  },

  content:
    "<p>Backend APIs, data systems, software development.</p>"
});

const ashbyJob = (
  id,
  title
) => ({
  id,
  title,
  isListed: true,
  employmentType: "Intern",

  jobUrl:
    `https://jobs.ashbyhq.com/example/${id}`,

  applyUrl:
    `https://jobs.ashbyhq.com/example/${id}/application`,

  location: "Bengaluru, India",

  descriptionPlain:
    "Write software using Python, React, and modern APIs."
});

const mockJson = (payload) => ({
  ok: true,
  status: 200,
  json: async () => payload
});

before(async () => {
  originalFetch =
    globalThis.fetch;

  originalQualityFlag =
    process.env.TECHNICAL_IMPORT_FILTER_ENABLED;

  memoryServer =
    await MongoMemoryServer.create();

  await mongoose.connect(
    memoryServer.getUri(),
    {
      autoIndex: false,
      autoCreate: false
    }
  );
});

beforeEach(async () => {
  process.env.TECHNICAL_IMPORT_FILTER_ENABLED =
    "true";

  await Internship.deleteMany({});
});

afterEach(() => {
  globalThis.fetch =
    originalFetch;
});

after(async () => {
  globalThis.fetch =
    originalFetch;

  if (
    originalQualityFlag === undefined
  ) {
    delete process.env
      .TECHNICAL_IMPORT_FILTER_ENABLED;
  } else {
    process.env.TECHNICAL_IMPORT_FILTER_ENABLED =
      originalQualityFlag;
  }

  await mongoose.disconnect()
    .catch(() => {});

  if (memoryServer) {
    await memoryServer.stop();
  }
});

test(
  "Greenhouse preview makes no database changes",
  async () => {
    const jobs = [
      greenhouseJob(
        1,
        "AI Researcher Intern"
      ),

      greenhouseJob(
        2,
        "HR Intern"
      )
    ];

    globalThis.fetch =
      async (url) =>
        mockJson(
          String(url).includes("/jobs?")
            ? { jobs }
            : { name: "Example" }
        );

    const result =
      await syncGreenhouseBoard(
        "example"
      );

    assert.equal(
      result.quality.approved,
      1
    );

    assert.equal(
      result.quality.wouldCreate,
      1
    );

    assert.equal(
      result.quality.inserted,
      0
    );

    assert.equal(
      await Internship.countDocuments({}),
      0
    );
  }
);

test(
  "Greenhouse inserts technical jobs and preserves existing HR rows",
  async () => {
    const hr =
      await Internship.create(
        storedJob(
          "old-hr",
          "HR Intern",
          "greenhouse"
        )
      );

    const before =
      hr.updatedAt.getTime();

    const jobs = [
      greenhouseJob(
        1,
        "AI Researcher Intern"
      ),

      greenhouseJob(
        2,
        "HR Intern"
      )
    ];

    globalThis.fetch =
      async (url) =>
        mockJson(
          String(url).includes("/jobs?")
            ? { jobs }
            : { name: "Example" }
        );

    const first =
      await syncGreenhouseBoard(
        "example",
        {
          qualityApplyConfirmation:
            QUALITY_APPLY_CONFIRMATION
        }
      );

    assert.equal(
      first.quality.inserted,
      1
    );

    assert.equal(
      await Internship.countDocuments({}),
      2
    );

    const unchanged =
      await Internship.findById(
        hr._id
      );

    assert.equal(
      unchanged.isActive,
      true
    );

    assert.equal(
      unchanged.updatedAt.getTime(),
      before
    );

    // Repeating the import must not insert
    // another copy of the same posting.
    const second =
      await syncGreenhouseBoard(
        "example",
        {
          qualityApplyConfirmation:
            QUALITY_APPLY_CONFIRMATION
        }
      );

    assert.equal(
      second.quality.inserted,
      0
    );

    assert.equal(
      await Internship.countDocuments({}),
      2
    );
  }
);

test(
  "Lever preserves inactive records without changing timestamps",
  async () => {
    const inactive =
      await Internship.create({
        ...storedJob(
          "inactive",
          "Software Engineer Intern"
        ),

        isActive: false
      });

    const before =
      inactive.updatedAt.getTime();

    globalThis.fetch =
      async () =>
        mockJson([
          leverJob(
            "new",
            "Security Engineer Intern",
            "Full Time"
          ),

          leverJob(
            "hr",
            "People Operations Intern"
          ),

          leverJob(
            "inactive",
            "Software Engineer Intern"
          )
        ]);

    const result =
      await syncLever(
        "Example",
        "example",
        {
          qualityApplyConfirmation:
            QUALITY_APPLY_CONFIRMATION
        }
      );

    assert.equal(
      result.quality.approved,
      2
    );

    assert.equal(
      result.quality.inserted,
      1
    );

    const stillInactive =
      await Internship.findById(
        inactive._id
      );

    assert.equal(
      stillInactive.isActive,
      false
    );

    assert.equal(
      stillInactive.updatedAt.getTime(),
      before
    );

    assert.equal(
      await Internship.countDocuments({
        externalId: "hr"
      }),
      0
    );
  }
);

test(
  "Ashby skips marketing and holds research for review",
  async () => {
    globalThis.fetch =
      async () =>
        mockJson({
          jobs: [
            ashbyJob(
              "t",
              "Software Engineer Intern"
            ),

            ashbyJob(
              "n",
              "Marketing Internship"
            ),

            ashbyJob(
              "r",
              "Product User Research, Intern"
            )
          ]
        });

    const result =
      await syncAshby(
        "Example",
        "example",
        {
          qualityApplyConfirmation:
            QUALITY_APPLY_CONFIRMATION
        }
      );

    assert.equal(
      result.quality.approved,
      1
    );

    assert.equal(
      result.quality.review,
      1
    );

    assert.equal(
      result.quality.inserted,
      1
    );

    assert.equal(
      await Internship.countDocuments({}),
      1
    );
  }
);

test(
  "Zero approved jobs never retires an existing board",
  async () => {
    await Internship.create(
      storedJob(
        "old",
        "Talent Acquisition Intern"
      )
    );

    globalThis.fetch =
      async () =>
        mockJson([
          leverJob(
            "hr",
            "People Operations Intern"
          )
        ]);

    const result =
      await syncLever(
        "Example",
        "example",
        {
          qualityApplyConfirmation:
            QUALITY_APPLY_CONFIRMATION
        }
      );

    assert.equal(
      result.quality.approved,
      0
    );

    assert.equal(
      result.quality.inserted,
      0
    );

    assert.equal(
      await Internship.countDocuments({
        isActive: true
      }),
      1
    );
  }
);

test(
  "Existing technical posting remains unchanged",
  async () => {
    const existing =
      await Internship.create(
        storedJob(
          "keep",
          "Security Engineer Intern"
        )
      );

    const before =
      existing.updatedAt.getTime();

    globalThis.fetch =
      async () =>
        mockJson([
          leverJob(
            "keep",
            "Security Engineer Intern"
          ),

          leverJob(
            "new",
            "AI Engineer Intern"
          )
        ]);

    const result =
      await syncLever(
        "Example",
        "example",
        {
          qualityApplyConfirmation:
            QUALITY_APPLY_CONFIRMATION
        }
      );

    assert.equal(
      result.quality.inserted,
      1
    );

    const same =
      await Internship.findById(
        existing._id
      );

    assert.equal(
      same.updatedAt.getTime(),
      before
    );

    assert.equal(
      same.applicationUrl,
      existing.applicationUrl
    );

    assert.equal(
      await Internship.countDocuments({}),
      2
    );
  }
);

test(
  "Ashby preview is read-only",
  async () => {
    globalThis.fetch =
      async () =>
        mockJson({
          jobs: [
            ashbyJob(
              "a",
              "Software Engineer Intern"
            ),

            ashbyJob(
              "b",
              "Marketing Internship"
            )
          ]
        });

    const result =
      await syncAshby(
        "Example",
        "example"
      );

    assert.equal(
      result.quality.approved,
      1
    );

    assert.equal(
      result.quality.inserted,
      0
    );

    assert.equal(
      await Internship.countDocuments({}),
      0
    );
  }
);

test(
  "Provider failure causes no quality import writes",
  async () => {
    const original =
      await Internship.create(
        storedJob(
          "legacy",
          "Security Engineer Intern"
        )
      );

    const before =
      original.updatedAt.getTime();

    globalThis.fetch =
      async () => ({
        ok: false,
        status: 404,
        json: async () => ({})
      });

    await assert.rejects(
      syncLever(
        "Example",
        "example",
        {
          qualityApplyConfirmation:
            QUALITY_APPLY_CONFIRMATION
        }
      ),
      /HTTP 404/
    );

    assert.equal(
      await Internship.countDocuments({}),
      1
    );

    const saved =
      await Internship.findById(
        original._id
      );

    assert.equal(
      saved.updatedAt.getTime(),
      before
    );
  }
);
