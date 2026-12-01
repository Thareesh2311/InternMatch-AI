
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
  syncLever
} from "../services/moreCompaniesService.js";

let memoryServer;
let originalFetch;

const APPROVED = {
  id: "bbbbbfd2-1855-4991-82d5-84ef57607c24",
  title: "Security Engineer Intern",
  team: "Engineering",
  location: "Bengaluru",
  commitment: "Full Time",
  workplaceType: "onsite",
  applicationUrl:
    "https://jobs.lever.co/fampay/bbbbbfd2-1855-4991-82d5-84ef57607c24/apply"
};

const securityJob = () => ({
  id: APPROVED.id,
  text: APPROVED.title,
  categories: {
    team: APPROVED.team,
    location: APPROVED.location,
    commitment: APPROVED.commitment
  },
  workplaceType: APPROVED.workplaceType,
  applyUrl: APPROVED.applicationUrl,
  descriptionPlain:
    "Application security, API security and code review"
});

const peopleJob = () => ({
  id: "213870db-ddfd-4519-9a57-54691d89cca5",
  text: "People Operations Intern",
  categories: {
    team: "People",
    location: "Bengaluru",
    commitment: "Intern"
  },
  workplaceType: "onsite",
  applyUrl:
    "https://jobs.lever.co/fampay/213870db-ddfd-4519-9a57-54691d89cca5/apply",
  descriptionPlain:
    "Human resources and people operations"
});

const mockJobs = (jobs) => {
  globalThis.fetch = async () => ({
    ok: true,
    status: 200,
    json: async () => jobs
  });
};

before(async () => {
  originalFetch = globalThis.fetch;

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
  await Internship.deleteMany({});
});

afterEach(() => {
  globalThis.fetch = originalFetch;
});

after(async () => {
  globalThis.fetch = originalFetch;

  await mongoose.disconnect();

  if (memoryServer) {
    await memoryServer.stop();
  }
});

test(
  "preview selects one posting without writing",
  async () => {
    mockJobs([
      securityJob(),
      peopleJob()
    ]);

    const result = await syncLever(
      "Fam",
      "fampay",
      {
        approvedPosting: APPROVED,
        previewOnly: true
      }
    );

    assert.equal(result.selectedCount, 1);
    assert.equal(result.imported, 0);

    assert.equal(
      await Internship.countDocuments({}),
      0
    );
  }
);

test(
  "selective import excludes People Operations and preserves old jobs",
  async () => {
    await Internship.create({
      source: "lever",
      sourceBoard: "fampay",
      externalId: "existing-unrelated",
      company: "Fam",
      title: "Previous Engineering Intern",
      location: "Bengaluru",
      description: "Engineering",
      applicationUrl:
        "https://example.org/previous",
      isActive: true
    });

    mockJobs([
      securityJob(),
      peopleJob()
    ]);

    const result = await syncLever(
      "Fam",
      "fampay",
      {
        approvedPosting: APPROVED
      }
    );

    assert.equal(result.imported, 1);

    const security =
      await Internship.findOne({
        source: "lever",
        sourceBoard: "fampay",
        externalId: APPROVED.id
      });

    const people =
      await Internship.findOne({
        source: "lever",
        sourceBoard: "fampay",
        externalId: peopleJob().id
      });

    const previous =
      await Internship.findOne({
        source: "lever",
        sourceBoard: "fampay",
        externalId: "existing-unrelated"
      });

    assert.equal(security.isActive, true);
    assert.equal(people, null);
    assert.equal(previous.isActive, true);
  }
);

test(
  "changed job title blocks import",
  async () => {
    mockJobs([
      {
        ...securityJob(),
        text: "Senior Security Engineer"
      },
      peopleJob()
    ]);

    await assert.rejects(
      syncLever(
        "Fam",
        "fampay",
        {
          approvedPosting: APPROVED
        }
      ),
      /posting changed: title/
    );

    assert.equal(
      await Internship.countDocuments({}),
      0
    );
  }
);

test(
  "missing approved ID blocks import",
  async () => {
    mockJobs([peopleJob()]);

    await assert.rejects(
      syncLever(
        "Fam",
        "fampay",
        {
          approvedPosting: APPROVED
        }
      ),
      /posting not found exactly once/
    );

    assert.equal(
      await Internship.countDocuments({}),
      0
    );
  }
);
