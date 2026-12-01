
import test from "node:test";
import assert from "node:assert/strict";

import {
  compareStoredToProvider,
  normalizeProviderFeed
} from "../services/providerRevalidation.js";

const saved = (
  externalId,
  overrides = {}
) => ({
  sourceBoard: "example",
  externalId,
  company: "Example",
  title: "Backend Intern",
  applicationUrl:
    `https://example.org/${externalId}`,
  ...overrides
});

const gh = (
  id,
  overrides = {}
) => ({
  id,
  title: "Backend Intern",
  internal_job_id: 120,
  absolute_url:
    `https://example.org/${id}`,
  ...overrides
});

const result = (
  source,
  records,
  feed
) =>
  compareStoredToProvider(
    source,
    records,
    normalizeProviderFeed(
      source,
      feed
    )
  );

test(
  "listed Greenhouse record matches stable ID and URL",
  () => {
    assert.equal(
      result(
        "greenhouse",
        [saved("1")],
        {
          jobs: [
            gh("1")
          ]
        }
      )[0].status,

      "LISTED_MATCH"
    );
  }
);

test(
  "missing record in complete feed needs review, not deletion",
  () => {
    assert.equal(
      result(
        "greenhouse",
        [saved("old")],
        {
          jobs: [
            gh("other")
          ]
        }
      )[0].status,

      "ABSENT_FROM_COMPLETE_FEED"
    );
  }
);

test(
  "changed title is surfaced",
  () => {
    const rows = result(
      "greenhouse",
      [saved("1")],
      {
        jobs: [
          gh(
            "1",
            {
              title:
                "Backend Engineer"
            }
          )
        ]
      }
    );

    assert.equal(
      rows[0].status,
      "LISTED_DETAILS_CHANGED"
    );

    assert.equal(
      rows[0].details,
      "title"
    );
  }
);

test(
  "invalid full-board feeds cannot prove absence",
  () => {
    assert.throws(
      () =>
        normalizeProviderFeed(
          "greenhouse",
          { jobs: [] }
        ),
      /Empty/
    );

    assert.throws(
      () =>
        normalizeProviderFeed(
          "greenhouse",
          {
            jobs: [
              gh("1")
            ],
            meta: {
              total: 2
            }
          }
        ),
      /Incomplete/
    );
  }
);

test(
  "duplicate posting IDs stop comparison",
  () => {
    assert.throws(
      () =>
        normalizeProviderFeed(
          "greenhouse",
          {
            jobs: [
              gh("1"),
              gh("1")
            ]
          }
        ),
      /duplicate/
    );
  }
);

test(
  "Lever posting uses text and apply URL",
  () => {
    const rows = result(
      "lever",
      [saved("a")],
      [
        {
          id: "a",
          text: "Backend Intern",
          applyUrl:
            "https://example.org/a"
        }
      ]
    );

    assert.equal(
      rows[0].status,
      "LISTED_MATCH"
    );
  }
);

test(
  "Ashby unlisted posting is flagged",
  () => {
    const rows = result(
      "ashby",
      [saved("a")],
      {
        jobs: [
          {
            id: "a",
            title: "Backend Intern",
            isListed: false,
            jobUrl:
              "https://jobs.ashbyhq.com/example/a",
            applyUrl:
              "https://example.org/a"
          }
        ]
      }
    );

    assert.equal(
      rows[0].status,
      "NOT_PUBLICLY_LISTED"
    );
  }
);

test(
  "Ashby URL-derived ID follows existing importer fallback",
  () => {
    const rows = result(
      "ashby",
      [saved("posting-1")],
      {
        jobs: [
          {
            title: "Backend Intern",
            isListed: true,
            jobUrl:
              "https://jobs.ashbyhq.com/example/posting-1",
            applyUrl:
              "https://example.org/posting-1"
          }
        ]
      }
    );

    assert.equal(
      rows[0].status,
      "LISTED_MATCH"
    );
  }
);

test(
  "Ashby missing listing status is flagged as uncertain",
  () => {
    const rows = result(
      "ashby",
      [saved("a")],
      {
        jobs: [
          {
            id: "a",
            title: "Backend Intern",
            jobUrl:
              "https://jobs.ashbyhq.com/example/a",
            applyUrl:
              "https://example.org/a"
          }
        ]
      }
    );

    assert.equal(
      rows[0].status,
      "LISTING_STATUS_UNVERIFIED"
    );
  }
);

test(
  "provider URL missing does not imply listing absent",
  () => {
    const rows = result(
      "lever",
      [saved("a")],
      [
        {
          id: "a",
          text: "Backend Intern",
          applyUrl:
            "http://example.org/a"
        }
      ]
    );

    assert.equal(
      rows[0].status,
      "LIVE_URL_UNVERIFIED"
    );
  }
);
