
import test from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server-core";

import Internship from "../models/Internship.js";
import SavedInternship from "../models/SavedInternship.js";

import {
  buildSavedListPipeline
} from "../services/savedListPipeline.js";

const legacyPipeline = ({
  userId,
  internshipCollection,
  joinedFilter = {},
  sort = "recent",
  skip = 0,
  limit = 10
}) => [
  {
    $match: { user: userId }
  },
  {
    $lookup: {
      from: internshipCollection,
      localField: "internship",
      foreignField: "_id",
      as: "job"
    }
  },
  {
    $unwind: "$job"
  },
  ...(
    Object.keys(joinedFilter).length
      ? [{ $match: joinedFilter }]
      : []
  ),
  {
    $sort:
      sort === "company"
        ? {
            "job.company": 1,
            savedAt: -1
          }
        : {
            savedAt: -1,
            _id: -1
          }
  },
  {
    $facet: {
      rows: [
        { $skip: skip },
        { $limit: limit },
        {
          $replaceRoot: {
            newRoot: {
              $mergeObjects: [
                "$job",
                { savedAt: "$savedAt" }
              ]
            }
          }
        },
        {
          $project: {
            description: 0,
            __v: 0
          }
        }
      ],
      meta: [
        { $count: "total" }
      ]
    }
  }
];

test(
  "optimized saved list preserves existing behavior",
  async () => {
    const server =
      await MongoMemoryServer.create();

    try {
      await mongoose.connect(
        server.getUri(),
        {
          autoIndex: false,
          autoCreate: false
        }
      );

      const userA =
        new mongoose.Types.ObjectId();

      const userB =
        new mongoose.Types.ObjectId();

      const recent = new Date(
        Date.now() - 86400000
      );

      const old = new Date(
        Date.now() - 50 * 86400000
      );

      const records = [
        ["1", "Zeta", "Java Intern",
          "Hyderabad, India", "onsite", recent],
        ["2", "Alpha", "ML Intern",
          "Remote - India", "remote", recent],
        ["3", "Beta", "Frontend Intern",
          "Bengaluru, India", "hybrid", old],
        ["4", "Alpha", "Backend Intern",
          "Remote - India", "remote", recent]
      ];

      const jobs = await Internship.insertMany(
        records.map(([
          externalId,
          company,
          title,
          location,
          workMode,
          firstPublishedAt
        ]) => ({
          source: "greenhouse",
          sourceBoard: "stage4test",
          externalId,
          company,
          title,
          location,
          workMode,
          firstPublishedAt,
          applicationUrl:
            `https://example.com/job/${externalId}`,
          description: "Test fixture"
        }))
      );

      const savedDate = (n) =>
        new Date(
          Date.UTC(2026, 10, 1, 0, 0, n)
        );

      await SavedInternship.insertMany([
        {
          user: userA,
          internship: jobs[0]._id,
          savedAt: savedDate(1)
        },
        {
          user: userA,
          internship: jobs[1]._id,
          savedAt: savedDate(2)
        },
        {
          user: userA,
          internship: jobs[2]._id,
          savedAt: savedDate(3)
        },
        {
          user: userA,
          internship: jobs[3]._id,
          savedAt: savedDate(4)
        },
        {
          user: userA,
          internship:
            new mongoose.Types.ObjectId(),
          savedAt: savedDate(5)
        },
        {
          user: userB,
          internship: jobs[2]._id,
          savedAt: savedDate(6)
        }
      ]);

      const scenarios = [
        {
          userId: userA,
          sort: "recent",
          skip: 0,
          limit: 2
        },
        {
          userId: userA,
          sort: "recent",
          skip: 2,
          limit: 2
        },
        {
          userId: userA,
          sort: "company"
        },
        {
          userId: userA,
          sort: "company",
          skip: 1,
          limit: 2
        },
        {
          userId: userA,
          joinedFilter: {
            "job.workMode": "remote"
          }
        },
        {
          userId: userA,
          joinedFilter: {
            "job.title": /intern/i
          }
        },
        {
          userId: userA,
          joinedFilter: {
            "job.location": /Hyderabad/i
          }
        },
        {
          userId: userA,
          joinedFilter: {
            "job.firstPublishedAt": {
              $gte: new Date(
                Date.now() - 7 * 86400000
              )
            }
          }
        },
        {
          userId: userB,
          sort: "recent"
        }
      ];

      for (const scenario of scenarios) {
        const input = {
          internshipCollection:
            Internship.collection.name,
          skip: 0,
          limit: 10,
          ...scenario
        };

        const original =
          await SavedInternship.aggregate(
            legacyPipeline(input)
          );

        const optimized =
          await SavedInternship.aggregate(
            buildSavedListPipeline(input)
          );

        assert.deepEqual(
          optimized,
          original,
          "Optimized result differs from the original"
        );
      }

      const [result] =
        await SavedInternship.aggregate(
          buildSavedListPipeline({
            userId: userA,
            internshipCollection:
              Internship.collection.name,
            limit: 10
          })
        );

      assert.equal(
        result.meta[0].total,
        4,
        "Missing internship references must remain excluded"
      );
    } finally {
      await mongoose
        .disconnect()
        .catch(() => {});

      await server.stop();
    }
  }
);
