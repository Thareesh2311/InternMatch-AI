
import test from "node:test";
import assert from "node:assert/strict";

import {
  detectWorkMode,
  requireCompleteRows,
  requireNonEmptyFeed,
  uniqueByExternalId,
  validateBoardToken
} from "../services/importSafety.js";

test(
  "valid board identifiers are allowed",
  () => {
    assert.equal(
      validateBoardToken("Meraki-Labs"),
      "Meraki-Labs"
    );

    assert.equal(
      validateBoardToken("company_123"),
      "company_123"
    );
  }
);

test(
  "invalid board identifiers are blocked",
  () => {
    for (const token of [
      "",
      "../../etc",
      "a/b",
      "token?foo=bar",
      null
    ]) {
      assert.throws(
        () => validateBoardToken(token)
      );
    }
  }
);

test(
  "empty feeds are rejected before storage can be updated",
  () => {
    assert.throws(
      () => requireNonEmptyFeed([], "Lever"),
      /empty or invalid/
    );

    assert.throws(
      () => requireNonEmptyFeed({}, "Ashby"),
      /empty or invalid/
    );

    assert.equal(
      requireNonEmptyFeed(
        [{ id: "1" }],
        "Lever"
      ).length,
      1
    );
  }
);

test(
  "malformed rows are rejected before the sync proceeds",
  () => {
    const valid = (row) =>
      row &&
      row.id &&
      row.title;

    assert.throws(
      () =>
        requireCompleteRows(
          [
            {
              id: "1",
              title: "Intern"
            },
            {
              id: "2"
            }
          ],
          "Provider",
          valid
        ),
      /malformed/
    );

    assert.doesNotThrow(
      () =>
        requireCompleteRows(
          [
            {
              id: "1",
              title: "Intern"
            }
          ],
          "Provider",
          valid
        )
    );
  }
);

test(
  "repeated source IDs are deduplicated before upserts",
  () => {
    const job = {
      externalId: "101",
      title: "Software Intern",
      applicationUrl:
        "https://example.com/1"
    };

    const result =
      uniqueByExternalId([
        job,
        {
          ...job,
          title:
            "Software Engineering Intern"
        }
      ]);

    assert.equal(
      result.length,
      1
    );

    assert.equal(
      result[0].title,
      "Software Engineering Intern"
    );
  }
);

test(
  "incomplete normalized internship records are rejected",
  () => {
    assert.throws(
      () =>
        uniqueByExternalId([
          {
            externalId: "1",
            title: "Intern"
          }
        ]),
      /Incomplete/
    );
  }
);

test(
  "Ashby hybrid is not mislabeled remote",
  () => {
    assert.equal(
      detectWorkMode("Hybrid", true),
      "hybrid"
    );

    assert.equal(
      detectWorkMode("Remote", true),
      "remote"
    );

    assert.equal(
      detectWorkMode("On-site", false),
      "onsite"
    );

    assert.equal(
      detectWorkMode("", false),
      "unspecified"
    );
  }
);
