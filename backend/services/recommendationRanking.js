
import {
  calculateResumeMatch
} from "./resumeMatcher.js";

export const rankRecommendationPage = (
  candidates,
  resumeSkills,
  page,
  limit
) => {
  const matches = [];

  for (const internship of candidates) {
    const match = calculateResumeMatch(
      resumeSkills,
      internship
    );

    if (match.matchedSkills.length === 0) {
      continue;
    }

    matches.push({
      internship,
      match
    });
  }

  matches.sort((a, b) => {
    const difference =
      b.match.relevanceScore -
      a.match.relevanceScore;

    if (difference) {
      return difference;
    }

    return (
      b.match.matchedSkills.length -
      a.match.matchedSkills.length
    );
  });

  const total = matches.length;
  const start = (page - 1) * limit;

  const internships = matches
    .slice(start, start + limit)
    .map(({ internship, match }) => {
      const {
        description,
        ...fields
      } = internship;

      return {
        ...fields,
        ...match
      };
    });

  return {
    internships,
    total
  };
};
