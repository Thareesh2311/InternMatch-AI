
import test from "node:test";
import assert from "node:assert/strict";

import {
  isObjectId,
  escapeRegex,
  parsePagination,
  parseSearch,
  isAllowedStatus
} from "../utils/trackerValidation.js";

test(
  "Only exact 24-character hexadecimal IDs are allowed",
  () => {
    assert.equal(
      isObjectId("507f1f77bcf86cd799439011"),
      true
    );

    assert.equal(
      isObjectId("507f1f77bcf86cd7994390112"),
      false
    );

    assert.equal(
      isObjectId({ $ne: null }),
      false
    );
  }
);

test(
  "Search terms escape regex operators",
  () => {
    assert.equal(
      escapeRegex("a.b+(c)"),
      "a\\.b\\+\\(c\\)"
    );
  }
);

test(
  "Pagination rejects invalid and oversized input",
  () => {
    assert.deepEqual(
      parsePagination({
        page: "2",
        limit: "10"
      }),
      {
        page: 2,
        limit: 10,
        skip: 10
      }
    );

    for (const args of [
      { page: "-1" },
      { page: "abc" },
      { limit: "31" },
      { limit: "1.5" }
    ]) {
      assert.equal(
        parsePagination(args),
        null
      );
    }
  }
);

test(
  "Search validation rejects objects and long strings",
  () => {
    assert.equal(
      parseSearch({ $ne: null }),
      null
    );

    assert.equal(
      parseSearch("x".repeat(81)),
      null
    );

    assert.equal(
      parseSearch("  Intern  "),
      "Intern"
    );
  }
);

test(
  "Only known manual application statuses are accepted",
  () => {
    assert.equal(
      isAllowedStatus("Applied"),
      true
    );

    assert.equal(
      isAllowedStatus("Hired"),
      false
    );

    assert.equal(
      isAllowedStatus({
        $ne: "Applied"
      }),
      false
    );
  }
);
