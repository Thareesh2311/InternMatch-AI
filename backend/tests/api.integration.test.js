
import test, {
  before,
  after,
  beforeEach
} from "node:test";

import assert from "node:assert/strict";
import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import request from "supertest";

import {
  MongoMemoryServer
} from "mongodb-memory-server-core";

import User from "../models/User.js";
import Resume from "../models/Resume.js";
import Internship from "../models/Internship.js";
import SavedInternship from "../models/SavedInternship.js";
import Application from "../models/Application.js";

const SECRET =
  "batch-05-test-secret-not-for-production-use-only";

const PASSWORD = "StrongTest123";

process.env.NODE_ENV = "test";
process.env.JWT_SECRET = SECRET;
process.env.CLIENT_URL = "http://localhost:5173";
process.env.TRUST_PROXY_HOPS = "0";

const { default: app } = await import(
  "../app.js"
);

let mongo;
let passwordHash;

before(async () => {
  passwordHash = await bcrypt.hash(
    PASSWORD,
    4
  );

  mongo = await MongoMemoryServer.create();

  await mongoose.connect(
    mongo.getUri("internmatch_test"),
    {
      serverSelectionTimeoutMS: 10000
    }
  );

  await Promise.all([
    User.init(),
    Resume.init(),
    Internship.init(),
    SavedInternship.init(),
    Application.init()
  ]);
});

after(async () => {
  await mongoose.disconnect();

  if (mongo) {
    await mongo.stop();
  }
});

beforeEach(async () => {
  await Promise.all([
    User.deleteMany({}),
    Resume.deleteMany({}),
    Internship.deleteMany({}),
    SavedInternship.deleteMany({}),
    Application.deleteMany({})
  ]);
});

async function makeUser(name, email) {
  const user = await User.create({
    name,
    email,
    password: passwordHash
  });

  const token = jwt.sign(
    {
      id: String(user._id)
    },
    SECRET,
    {
      algorithm: "HS256",
      expiresIn: "15m"
    }
  );

  return {
    user,
    token
  };
}

async function makeInternship() {
  return Internship.create({
    source: "greenhouse",
    sourceBoard: "batch05-fixtures",
    externalId: "batch05-job-1",
    title: "Software Engineering Intern",
    company: "Fixture Example Company",
    location: "Hyderabad, India",
    workMode: "onsite",
    applicationUrl:
      "https://example.invalid/test-internship",
    description:
      "JavaScript and Python internship fixture",
    isActive: true,
    firstPublishedAt: new Date()
  });
}

const bearer = (token) => ({
  Authorization: `Bearer ${token}`
});

test(
  "health endpoint, security headers and no-store policy",
  async () => {
    const response = await request(app)
      .get("/api/health");

    assert.equal(response.status, 200);
    assert.equal(
      response.body.success,
      true
    );

    assert.equal(
      response.headers["x-content-type-options"],
      "nosniff"
    );

    assert.equal(
      response.headers["cache-control"],
      "no-store"
    );

    assert.equal(
      response.headers["x-powered-by"],
      undefined
    );
  }
);

test(
  "protected routes reject missing and invalid JWTs",
  async () => {
    const missing = await request(app)
      .get("/api/auth/me");

    assert.equal(missing.status, 401);

    const forged = jwt.sign(
      {
        id: new mongoose.Types.ObjectId()
          .toString()
      },
      SECRET,
      {
        algorithm: "HS384",
        expiresIn: "15m"
      }
    );

    const invalidAlgorithm =
      await request(app)
        .get("/api/auth/me")
        .set(bearer(forged));

    assert.equal(
      invalidAlgorithm.status,
      401
    );
  }
);

test(
  "registration, duplicate rejection, login and /me",
  async () => {
    const body = {
      name: "Test Account",
      email: "test.account@example.invalid",
      password: PASSWORD
    };

    const created = await request(app)
      .post("/api/auth/register")
      .send(body);

    assert.equal(created.status, 201);
    assert.equal(
      created.body.success,
      true
    );

    assert.equal(
      typeof created.body.token,
      "string"
    );

    assert.equal(
      created.body.user.email,
      body.email
    );

    assert.equal(
      created.body.user.password,
      undefined
    );

    const duplicate = await request(app)
      .post("/api/auth/register")
      .send(body);

    assert.equal(
      duplicate.status,
      409
    );

    const wrong = await request(app)
      .post("/api/auth/login")
      .send({
        email: body.email,
        password: "WrongPassword123"
      });

    assert.equal(wrong.status, 401);

    const correct = await request(app)
      .post("/api/auth/login")
      .send({
        email: body.email,
        password: body.password
      });

    assert.equal(
      correct.status,
      200
    );

    const me = await request(app)
      .get("/api/auth/me")
      .set(
        bearer(correct.body.token)
      );

    assert.equal(me.status, 200);

    assert.equal(
      me.body.user.email,
      body.email
    );
  }
);

test(
  "authentication rejects operator objects and oversized JSON",
  async () => {
    const injected = await request(app)
      .post("/api/auth/login")
      .send({
        email: {
          $ne: null
        },
        password: "test"
      });

    assert.equal(
      injected.status,
      400
    );

    const tooLarge = await request(app)
      .post("/api/auth/login")
      .send({
        email: "a@example.invalid",
        password: "x".repeat(70000)
      });

    assert.equal(
      tooLarge.status,
      413
    );
  }
);

test(
  "saved internships persist, deduplicate and isolate two users",
  async () => {
    const alice = await makeUser(
      "Alice Tester",
      "alice@example.invalid"
    );

    const bob = await makeUser(
      "Bob Tester",
      "bob@example.invalid"
    );

    const job = await makeInternship();
    const internshipId = String(job._id);

    const noAuth = await request(app)
      .post("/api/saved-internships")
      .send({
        internshipId
      });

    assert.equal(noAuth.status, 401);

    const first = await request(app)
      .post("/api/saved-internships")
      .set(bearer(alice.token))
      .send({
        internshipId
      });

    assert.equal(first.status, 200);

    assert.equal(
      first.body.saved,
      true
    );

    const second = await request(app)
      .post("/api/saved-internships")
      .set(bearer(alice.token))
      .send({
        internshipId
      });

    assert.equal(
      second.status,
      200
    );

    assert.equal(
      await SavedInternship.countDocuments({
        user: alice.user._id
      }),
      1
    );

    const aliceIds = await request(app)
      .get("/api/saved-internships/ids")
      .set(bearer(alice.token));

    assert.deepEqual(
      aliceIds.body.ids,
      [internshipId]
    );

    const bobIds = await request(app)
      .get("/api/saved-internships/ids")
      .set(bearer(bob.token));

    assert.deepEqual(
      bobIds.body.ids,
      []
    );

    const bobDelete = await request(app)
      .delete(
        `/api/saved-internships/${internshipId}`
      )
      .set(bearer(bob.token));

    assert.equal(
      bobDelete.status,
      200
    );

    assert.equal(
      bobDelete.body.removed,
      false
    );

    assert.equal(
      await SavedInternship.countDocuments({
        user: alice.user._id
      }),
      1
    );

    const aliceList = await request(app)
      .get("/api/saved-internships")
      .set(bearer(alice.token));

    assert.equal(
      aliceList.status,
      200
    );

    assert.equal(
      aliceList.body.pagination.total,
      1
    );

    assert.equal(
      aliceList.body.internships[0].title,
      job.title
    );

    await Internship.updateOne(
      {
        _id: job._id
      },
      {
        $set: {
          isActive: false
        }
      }
    );

    const inactiveStillSaved =
      await request(app)
        .get("/api/saved-internships")
        .set(bearer(alice.token));

    assert.equal(
      inactiveStillSaved.body.pagination.total,
      1
    );

    assert.equal(
      inactiveStillSaved.body.internships[0].isActive,
      false
    );

    const remove = await request(app)
      .delete(
        `/api/saved-internships/${internshipId}`
      )
      .set(bearer(alice.token));

    assert.equal(
      remove.body.removed,
      true
    );
  }
);

test(
  "saved IDs and application filters reject malformed input",
  async () => {
    const alice = await makeUser(
      "Alice Tester",
      "alice@example.invalid"
    );

    const invalidSave =
      await request(app)
        .post("/api/saved-internships")
        .set(bearer(alice.token))
        .send({
          internshipId: {
            $ne: null
          }
        });

    assert.equal(
      invalidSave.status,
      400
    );

    const invalidFilter =
      await request(app)
        .get(
          "/api/saved-internships?limit=999"
        )
        .set(bearer(alice.token));

    assert.equal(
      invalidFilter.status,
      400
    );

    const invalidStatus =
      await request(app)
        .get(
          "/api/applications?status=Hired"
        )
        .set(bearer(alice.token));

    assert.equal(
      invalidStatus.status,
      400
    );
  }
);

test(
  "application confirmation, uniqueness, status, notes and ownership",
  async () => {
    const alice = await makeUser(
      "Alice Tester",
      "alice@example.invalid"
    );

    const bob = await makeUser(
      "Bob Tester",
      "bob@example.invalid"
    );

    const job = await makeInternship();
    const internshipId = String(job._id);

    const noConfirmation =
      await request(app)
        .post("/api/applications")
        .set(bearer(alice.token))
        .send({
          internshipId
        });

    assert.equal(
      noConfirmation.status,
      400
    );

    const created = await request(app)
      .post("/api/applications")
      .set(bearer(alice.token))
      .send({
        internshipId,
        confirmApplied: true
      });

    assert.equal(
      created.status,
      201
    );

    assert.equal(
      created.body.application.status,
      "Applied"
    );

    const applicationId =
      created.body.application._id;

    const duplicate = await request(app)
      .post("/api/applications")
      .set(bearer(alice.token))
      .send({
        internshipId,
        confirmApplied: true
      });

    assert.equal(
      duplicate.status,
      409
    );

    const bobList = await request(app)
      .get("/api/applications")
      .set(bearer(bob.token));

    assert.equal(
      bobList.status,
      200
    );

    assert.equal(
      bobList.body.stats.total,
      0
    );

    assert.deepEqual(
      bobList.body.applications,
      []
    );

    const bobPatch = await request(app)
      .patch(
        `/api/applications/${applicationId}`
      )
      .set(bearer(bob.token))
      .send({
        status: "Offered",
        notes: "tampered"
      });

    assert.equal(
      bobPatch.status,
      404
    );

    const bobDelete =
      await request(app)
        .delete(
          `/api/applications/${applicationId}`
        )
        .set(bearer(bob.token));

    assert.equal(
      bobDelete.status,
      404
    );

    const invalidPatch =
      await request(app)
        .patch(
          `/api/applications/${applicationId}`
        )
        .set(bearer(alice.token))
        .send({
          user: bob.user._id
        });

    assert.equal(
      invalidPatch.status,
      400
    );

    const updated = await request(app)
      .patch(
        `/api/applications/${applicationId}`
      )
      .set(bearer(alice.token))
      .send({
        status: "Interview",
        notes: "Manual test note"
      });

    assert.equal(
      updated.status,
      200
    );

    assert.equal(
      updated.body.application.status,
      "Interview"
    );

    assert.equal(
      updated.body.application.notes,
      "Manual test note"
    );

    const aliceList = await request(app)
      .get(
        "/api/applications?status=Interview"
      )
      .set(bearer(alice.token));

    assert.equal(
      aliceList.status,
      200
    );

    assert.equal(
      aliceList.body.stats.total,
      1
    );

    assert.equal(
      aliceList.body.stats.Interview,
      1
    );

    assert.equal(
      aliceList.body.pagination.total,
      1
    );

    const deleted = await request(app)
      .delete(
        `/api/applications/${applicationId}`
      )
      .set(bearer(alice.token));

    assert.equal(
      deleted.status,
      200
    );

    assert.equal(
      await Application.countDocuments({
        user: alice.user._id
      }),
      0
    );
  }
);

test(
  "resume metadata and extracted text are private to their owner",
  async () => {
    const alice = await makeUser(
      "Alice Tester",
      "alice@example.invalid"
    );

    const bob = await makeUser(
      "Bob Tester",
      "bob@example.invalid"
    );

    const resume = await Resume.create({
      user: alice.user._id,
      originalName: "fictional-fixture.pdf",
      fileName:
        "a0b1c2d3-e4f5-6789-a0b1-c2d3e4f56789.pdf",
      mimeType: "application/pdf",
      size: 1234,
      extractedText:
        "JavaScript Python SQL",
      parsingStatus: "completed",
      parsedAt: new Date(),
      pageCount: 1
    });

    const own = await request(app)
      .get("/api/resume/me")
      .set(bearer(alice.token));

    assert.equal(own.status, 200);

    assert.equal(
      own.body.resume.originalName,
      "fictional-fixture.pdf"
    );

    assert.equal(
      own.body.resume.extractedText,
      undefined
    );

    const otherMetadata =
      await request(app)
        .get("/api/resume/me")
        .set(bearer(bob.token));

    assert.equal(
      otherMetadata.status,
      200
    );

    assert.equal(
      otherMetadata.body.resume,
      null
    );

    const aliceText =
      await request(app)
        .get(
          `/api/resume/${resume.id}/text`
        )
        .set(bearer(alice.token));

    assert.equal(
      aliceText.status,
      200
    );

    assert.equal(
      aliceText.body.extractedText,
      "JavaScript Python SQL"
    );

    const bobText = await request(app)
      .get(
        `/api/resume/${resume.id}/text`
      )
      .set(bearer(bob.token));

    assert.equal(
      bobText.status,
      404
    );

    const bobDownload =
      await request(app)
        .get(
          `/api/resume/${resume.id}/download`
        )
        .set(bearer(bob.token));

    assert.equal(
      bobDownload.status,
      404
    );
  }
);

test(
  "fake PDF upload is rejected before creating a resume record",
  async () => {
    const alice = await makeUser(
      "Alice Tester",
      "alice@example.invalid"
    );

    const response = await request(app)
      .post("/api/resume/upload")
      .set(bearer(alice.token))
      .attach(
        "resume",
        Buffer.from("This is not a PDF."),
        {
          filename: "resume.pdf",
          contentType:
            "application/pdf"
        }
      );

    assert.equal(
      response.status,
      400
    );

    assert.equal(
      await Resume.countDocuments({
        user: alice.user._id
      }),
      0
    );
  }
);

test(
  "approved CORS origin is accepted and unknown origin rejected",
  async () => {
    const allowed = await request(app)
      .get("/api/health")
      .set(
        "Origin",
        "http://localhost:5173"
      );

    assert.equal(
      allowed.status,
      200
    );

    assert.equal(
      allowed.headers[
        "access-control-allow-origin"
      ],
      "http://localhost:5173"
    );

    const denied = await request(app)
      .get("/api/health")
      .set(
        "Origin",
        "https://malicious.example.invalid"
      );

    assert.equal(
      denied.status,
      403
    );
  }
);

// Keep this test last: it intentionally
// consumes the in-memory login rate limit.
test(
  "repeated login attempts eventually receive HTTP 429",
  async () => {
    const statuses = [];

    for (let i = 0; i < 12; i++) {
      const result = await request(app)
        .post("/api/auth/login")
        .send({
          email: "nobody@example.invalid",
          password: "Incorrect123"
        });

      statuses.push(
        result.status
      );
    }

    assert.ok(
      statuses.includes(429)
    );
  }
);
