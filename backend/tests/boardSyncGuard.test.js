
import test from "node:test";
import assert from "node:assert/strict";

import {
  evaluateBoardRetirements as evaluate
} from "../services/boardSyncGuard.js";

test(
  "empty first-time board is safe",
  () => {
    const result = evaluate([], []);

    assert.equal(result.allowed, true);
    assert.deepEqual(result.missingIds, []);
  }
);

test(
  "zero incoming internships protects active records",
  () => {
    const result = evaluate(["A"], []);

    assert.equal(result.allowed, false);
    assert.equal(
      result.reason,
      "ZERO_INTERNSHIPS"
    );
  }
);

test(
  "normal board changes are allowed",
  () => {
    const result = evaluate(
      ["A", "B", "C"],
      ["A", "B", "D"]
    );

    assert.equal(result.allowed, true);

    assert.deepEqual(
      result.missingIds,
      ["C"]
    );
  }
);

test(
  "large sudden disappearance is blocked",
  () => {
    const result = evaluate(
      ["A", "B", "C", "D"],
      ["A"]
    );

    assert.equal(result.allowed, false);

    assert.equal(
      result.reason,
      "LARGE_DISAPPEARANCE"
    );
  }
);

test(
  "duplicate IDs do not distort comparisons",
  () => {
    const result = evaluate(
      ["A", "A", "B"],
      ["A", "A"]
    );

    assert.equal(
      result.previousCount,
      2
    );

    assert.deepEqual(
      result.missingIds,
      ["B"]
    );
  }
);

test(
  "invalid input is rejected",
  () => {
    assert.throws(
      () => evaluate(null, []),
      TypeError
    );
  }
);
