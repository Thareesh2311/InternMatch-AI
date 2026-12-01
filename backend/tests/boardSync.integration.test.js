
import test, {
  before,
  after,
  beforeEach,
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

let mongoServer;
let originalFetch;

const respond = (data, status = 200) => ({
  ok: status >= 200 && status < 300,
  status,
  json: async () => data
});

const mockFetch = (handler) => {
  globalThis.fetch = async (url) =>
    handler(String(url));
};

const seedInternship = async (
  source,
  sourceBoard,
  externalId
) => {
  return Internship.create({
    source,
    sourceBoard,
    externalId,
    company: "Test Company",
    title: "Software Engineering Intern",
    location: "Bengaluru, India",
    description: "JavaScript React",
    applicationUrl:
      `https://example.org/jobs/${externalId}`,
    isActive: true
  });
};

const getBoardRecords = async (
  source,
  sourceBoard
) => {
  return Internship.find({
    source,
    sourceBoard
  })
    .sort({
      externalId: 1
    })
    .lean();
};

const greenhouseJob = (
  id,
  title = "Software Engineering Intern"
) => ({
  id,
  internal_job_id: 100,
  title,
  location: {
    name: "Bengaluru, India"
  },
  absolute_url:
    `https://example.org/jobs/${id}`,
  content:
    "<p>JavaScript, React, Python</p>"
});

before(async () => {
  originalFetch = globalThis.fetch;

  mongoServer =
    await MongoMemoryServer.create();

  await mongoose.connect(
    mongoServer.getUri(),
    {
      autoIndex: false,
      autoCreate: false
    }
  );
});

beforeEach(async () => {
  await Internship.deleteMany({});
});

afterEach(() => {
  globalThis.fetch = originalFetch;
});

after(async () => {
  globalThis.fetch = originalFetch;

  await mongoose
    .disconnect()
    .catch(() => {});

  if (mongoServer) {
    await mongoServer.stop();
  }
});

test(
  "Greenhouse zero-internship feed preserves existing records",
  async () => {
    await seedInternship(
      "greenhouse",
      "testgh",
      "existing"
    );

    const beforeRecords =
      await getBoardRecords(
        "greenhouse",
        "testgh"
      );

    mockFetch((url) => {
      if (
        url.endsWith(
          "/testgh/jobs?content=true"
        )
      ) {
        return respond({
          jobs: [
            greenhouseJob(
              "fulltime",
              "Senior Software Engineer"
            )
          ],
          meta: {
            total: 1
          }
        });
      }

      return respond({
        name: "Test Greenhouse"
      });
    });

    await assert.rejects(
      syncGreenhouseBoard("testgh"),
      /ZERO_INTERNSHIPS/
    );

    const afterRecords =
      await getBoardRecords(
        "greenhouse",
        "testgh"
      );

    assert.deepEqual(
      afterRecords,
      beforeRecords
    );
  }
);

test(
  "Greenhouse permits normal changes and deactivates only missing IDs",
  async () => {
    for (const id of ["a", "b", "c"]) {
      await seedInternship(
        "greenhouse",
        "testgh",
        id
      );
    }

    await seedInternship(
      "greenhouse",
      "otherboard",
      "unrelated"
    );

    const unrelatedBefore =
      await getBoardRecords(
        "greenhouse",
        "otherboard"
      );

    mockFetch((url) => {
      if (
        url.endsWith(
          "/testgh/jobs?content=true"
        )
      ) {
        return respond({
          jobs: [
            greenhouseJob("a"),
            greenhouseJob("c"),
            greenhouseJob("d")
          ],
          meta: {
            total: 3
          }
        });
      }

      return respond({
        name: "Test Greenhouse"
      });
    });

    const result =
      await syncGreenhouseBoard(
        "testgh"
      );

    assert.equal(
      result.matchingInternships,
      3
    );

    const records =
      await getBoardRecords(
        "greenhouse",
        "testgh"
      );

    const statuses = Object.fromEntries(
      records.map((record) => [
        record.externalId,
        record.isActive
      ])
    );

    assert.deepEqual(
      statuses,
      {
        a: true,
        b: false,
        c: true,
        d: true
      }
    );

    const unrelatedAfter =
      await getBoardRecords(
        "greenhouse",
        "otherboard"
      );

    assert.deepEqual(
      unrelatedAfter,
      unrelatedBefore
    );
  }
);

test(
  "Lever large disappearance is blocked without database changes",
  async () => {
    for (const id of ["a", "b", "c", "d"]) {
      await seedInternship(
        "lever",
        "testlever",
        id
      );
    }

    const beforeRecords =
      await getBoardRecords(
        "lever",
        "testlever"
      );

    mockFetch(() =>
      respond([
        {
          id: "a",
          text: "Backend Engineering Intern",
          categories: {
            commitment: "Intern",
            location: "India"
          },
          applyUrl:
            "https://jobs.lever.co/testlever/a/apply",
          descriptionPlain:
            "Java Spring Boot SQL"
        }
      ])
    );

    await assert.rejects(
      syncLever(
        "Test Company",
        "testlever"
      ),
      /LARGE_DISAPPEARANCE/
    );

    const afterRecords =
      await getBoardRecords(
        "lever",
        "testlever"
      );

    assert.deepEqual(
      afterRecords,
      beforeRecords
    );
  }
);

test(
  "Ashby zero-internship feed preserves existing records",
  async () => {
    await seedInternship(
      "ashby",
      "testashby",
      "previous"
    );

    const beforeRecords =
      await getBoardRecords(
        "ashby",
        "testashby"
      );

    mockFetch(() =>
      respond({
        jobs: [
          {
            id: "fulltime",
            title: "Senior Software Engineer",
            employmentType: "FullTime",
            isListed: true,
            location: "India",
            jobUrl:
              "https://jobs.ashbyhq.com/testashby/fulltime",
            applyUrl:
              "https://jobs.ashbyhq.com/testashby/fulltime/application"
          }
        ]
      })
    );

    await assert.rejects(
      syncAshby(
        "Test Company",
        "testashby"
      ),
      /ZERO_INTERNSHIPS/
    );

    const afterRecords =
      await getBoardRecords(
        "ashby",
        "testashby"
      );

    assert.deepEqual(
      afterRecords,
      beforeRecords
    );
  }
);

test(
  "Provider HTTP failure never deactivates existing records",
  async () => {
    await seedInternship(
      "greenhouse",
      "testgh",
      "existing"
    );

    const beforeRecords =
      await getBoardRecords(
        "greenhouse",
        "testgh"
      );

    mockFetch(() =>
      respond(
        { error: "Temporary provider failure" },
        502
      )
    );

    await assert.rejects(
      syncGreenhouseBoard("testgh"),
      /HTTP 502/
    );

    const afterRecords =
      await getBoardRecords(
        "greenhouse",
        "testgh"
      );

    assert.deepEqual(
      afterRecords,
      beforeRecords
    );
  }
);
