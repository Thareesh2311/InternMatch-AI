
import test from "node:test";
import assert from "node:assert/strict";

import {
  classifyTechnicalInternship,
  withTechnicalInternshipFilter
} from "../services/technicalRelevance.js";

const samples = [
  ["AI Researcher Intern", "technical"],
  ["Software Development Engineer Intern", "technical"],
  [
    "Associate Software Development Engineer (SDE) Intern",
    "technical"
  ],
  ["Security Engineer Intern", "technical"],
  [
    "Engineering Intern – Gen AI for FP&A Platform",
    "technical"
  ],
  [
    "Quality Assurance Engineering (QAE) - Intern",
    "technical"
  ],
  ["Data Analyst Intern", "technical"],
  ["Product Analyst Intern", "technical"],
  ["Quantitative Research Intern", "technical"],

  [
    "Talent Acquisition Intern - IT Recruitment",
    "nontechnical"
  ],
  ["Intern- HR Onboarding", "nontechnical"],
  ["People Operations Intern", "nontechnical"],
  [
    "Marketing internship (brand & communication)",
    "nontechnical"
  ],
  ["Trainer Intern", "nontechnical"],
  ["Inventory Management Intern", "nontechnical"],
  ["Operations Management Intern", "nontechnical"],
  [
    "IT Intern – Gadget & Tech Support Operations",
    "nontechnical"
  ],

  ["AI Engineer (R-20123)", "review"],
  ["Software Engineer (R-20124)", "review"],
  ["Apprentice (R-20025)", "review"],
  ["Intern (R-20146)", "review"],
  ["Research Intern", "review"],
  ["Data Analyst Intern - Marketing", "review"]
];

for (const [title, category] of samples) {
  test(
    `${title} is ${category}`,
    () => {
      assert.equal(
        classifyTechnicalInternship(title)
          .category,
        category
      );
    }
  );
}

test(
  "Mongo title query matches the pure classifier",
  () => {
    const query =
      withTechnicalInternshipFilter({
        isActive: true
      });

    assert.equal(
      query.isActive,
      true
    );

    const [
      internshipCondition,
      technicalCondition,
      exclusionCondition
    ] = query.$and;

    for (const [title] of samples) {
      const mongoMatch =
        internshipCondition.title.test(title) &&
        technicalCondition.title.test(title) &&
        !exclusionCondition.title.$not.test(title);

      const expected =
        classifyTechnicalInternship(title)
          .category === "technical";

      assert.equal(
        mongoMatch,
        expected,
        title
      );
    }
  }
);

test(
  "Mongo filter preserves existing constraints",
  () => {
    const query =
      withTechnicalInternshipFilter({
        isActive: true,

        $or: [
          { company: "Fam" },
          { company: "Hevo" }
        ],

        $and: [
          { workMode: "onsite" }
        ]
      });

    assert.equal(
      query.$and.length,
      4
    );

    assert.equal(
      query.$or.length,
      2
    );

    assert.equal(
      query.isActive,
      true
    );
  }
);
