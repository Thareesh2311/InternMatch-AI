
import test from "node:test";
import assert from "node:assert/strict";

import {
  validateLogin,
  validateRegistration
} from "../utils/authValidation.js";

import {
  validateResumeBuffer
} from "../utils/validateResumeFile.js";

const PDF = "application/pdf";

const DOCX =
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

test(
  "Registration validates correct data types",
  () => {
    const result = validateRegistration({
      name: "  Example User  ",
      email: " Example@Example.com ",
      password: "SafePass123"
    });

    assert.equal(
      result.value.name,
      "Example User"
    );

    assert.equal(
      result.value.email,
      "example@example.com"
    );
  }
);

test(
  "Registration rejects operator objects and weak passwords",
  () => {
    const base = {
      name: "Example",
      email: "a@example.com",
      password: "GoodPass123"
    };

    assert.ok(
      validateRegistration({
        ...base,
        email: { $ne: null }
      }).error
    );

    assert.ok(
      validateRegistration({
        ...base,
        password: "weakpass"
      }).error
    );

    assert.ok(
      validateRegistration({
        ...base,
        password: "A".repeat(73) + "b1"
      }).error
    );
  }
);

test(
  "Login rejects malformed credentials",
  () => {
    assert.ok(
      validateLogin(null).error
    );

    assert.ok(
      validateLogin({
        email: ["admin@example.com"],
        password: "example"
      }).error
    );

    assert.ok(
      validateLogin({
        email: "example@example.com",
        password: { $ne: "" }
      }).error
    );
  }
);

test(
  "PDF validation checks signature and MIME type",
  () => {
    assert.equal(
      validateResumeBuffer(
        Buffer.from("%PDF-1.7\n"),
        "resume.pdf",
        PDF
      ),
      true
    );

    assert.throws(() =>
      validateResumeBuffer(
        Buffer.from("not pdf"),
        "resume.pdf",
        PDF
      )
    );

    assert.throws(() =>
      validateResumeBuffer(
        Buffer.from("%PDF-1.7"),
        "resume.docx",
        DOCX
      )
    );

    assert.throws(() =>
      validateResumeBuffer(
        Buffer.from("%PDF-1.7"),
        "../resume.pdf",
        PDF
      )
    );
  }
);

test(
  "DOCX validation rejects a fake ZIP header",
  () => {
    assert.throws(() =>
      validateResumeBuffer(
        Buffer.from("PK\x03\x04fake"),
        "resume.docx",
        DOCX
      )
    );
  }
);
