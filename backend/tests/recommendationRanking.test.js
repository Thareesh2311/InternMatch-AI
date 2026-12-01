
import test from "node:test";
import assert from "node:assert/strict";

import {
  rankRecommendationPage
} from "../services/recommendationRanking.js";

import {
  calculateResumeMatch
} from "../services/resumeMatcher.js";

const jobs = [
  {
    _id: "1",
    title: "Machine Learning Intern",
    company: "Example A",
    description:
      "Python Pandas Machine Learning Statistics",
    location: "India"
  },
  {
    _id: "2",
    title: "Java Developer Intern",
    company: "Example B",
    description:
      "Java Spring Boot SQL Git",
    location: "India"
  },
  {
    _id: "3",
    title: "Full Stack Developer Intern",
    company: "Example C",
    description:
      "JavaScript React Node.js MongoDB Git",
    location: "India"
  },
  {
    _id: "4",
    title: "Operations Internship",
    company: "Example D",
    description:
      "Travel booking and office administration",
    location: "India"
  },
  {
    _id: "5",
    title: "ML Apprentice",
    company: "Example E",
    description:
      "Machine Learning Python Pandas",
    location: "India"
  },
  {
    _id: "6",
    title: "Git Intern",
    company: "Example F",
    description: "Git",
    location: "India"
  },
  {
    _id: "7",
    title: "Git Intern",
    company: "Example G",
    description: "Git",
    location: "India"
  }
];

const originalRanking = (
  candidates,
  resumeSkills,
  page,
  limit
) => {
  const ranked = candidates
    .map((internship) => ({
      ...internship,
      ...calculateResumeMatch(
        resumeSkills,
        internship
      )
    }))
    .filter(
      (item) =>
        item.matchedSkills.length > 0
    )
    .sort((a, b) => {
      const scoreDiff =
        b.relevanceScore -
        a.relevanceScore;

      if (scoreDiff) {
        return scoreDiff;
      }

      return (
        b.matchedSkills.length -
        a.matchedSkills.length
      );
    });

  const start = (page - 1) * limit;

  return {
    total: ranked.length,

    internships: ranked
      .slice(start, start + limit)
      .map(
        ({ description, ...item }) => item
      )
  };
};

test(
  "optimized ranking preserves original scores, order and pagination",
  () => {
    const profiles = [
      [
        "Python",
        "Machine Learning",
        "Pandas",
        "Statistics"
      ],
      [
        "Java",
        "Spring Boot",
        "SQL",
        "Git"
      ],
      [
        "JavaScript",
        "React",
        "Node.js",
        "MongoDB",
        "Git"
      ],
      ["Git"],
      ["Unknown"]
    ];

    for (const skills of profiles) {
      for (const page of [1, 2, 3]) {
        const expected = originalRanking(
          jobs,
          skills,
          page,
          2
        );

        const actual = rankRecommendationPage(
          jobs,
          skills,
          page,
          2
        );

        assert.deepEqual(
          actual,
          expected
        );
      }
    }
  }
);

test(
  "recommendation responses exclude full job descriptions",
  () => {
    const result = rankRecommendationPage(
      jobs,
      [
        "Python",
        "Machine Learning",
        "Git"
      ],
      1,
      10
    );

    assert.ok(
      result.internships.length > 0
    );

    for (const internship of result.internships) {
      assert.equal(
        Object.hasOwn(
          internship,
          "description"
        ),
        false
      );
    }
  }
);

test(
  "ranking does not mutate input jobs and handles no matches",
  () => {
    const snapshot =
      structuredClone(jobs);

    const result = rankRecommendationPage(
      jobs,
      ["Nonexistent"],
      1,
      10
    );

    assert.deepEqual(result, {
      total: 0,
      internships: []
    });

    assert.deepEqual(
      jobs,
      snapshot
    );
  }
);

test(
  "different resume profiles prioritize different internships",
  () => {
    const dataScience =
      rankRecommendationPage(
        jobs,
        [
          "Python",
          "Machine Learning",
          "Pandas",
          "Statistics"
        ],
        1,
        10
      );

    const javaBackend =
      rankRecommendationPage(
        jobs,
        [
          "Java",
          "Spring Boot",
          "SQL",
          "Git"
        ],
        1,
        10
      );

    assert.equal(
      dataScience.internships[0]?._id,
      "1"
    );

    assert.equal(
      javaBackend.internships[0]?._id,
      "2"
    );
  }
);
