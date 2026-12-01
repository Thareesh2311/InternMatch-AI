
const INTERNSHIP_SIGNAL =
  /\b(?:intern(?:ship)?|trainee|apprentice|co[\s-]?op|student researcher)\b/i;

const TECHNICAL_ROLE =
  /\b(?:ai|ml|gen[\s-]?ai|generative[\s-]?ai|artificial intelligence|machine learning|deep learning|nlp|llm|computer vision|data(?:[\s-]+(?:science|scientist|analytics|analyst|engineering|engineer))?|analytics|analyst|software|sde|sdet|engineering|engineer|developer|development|python|backend|back[\s-]?end|front[\s-]?end|full[\s-]?stack|robotics|devops|cloud|platform|cybersecurity|cyber|security|qa|quality assurance|automation|quant(?:itative)?|business intelligence|bi|product analyst)\b/i;

const NON_TECHNICAL_ROLE =
  /\b(?:people[\s-]+operations|talent[\s-]+acquisition|human[\s-]+resources|hr|recruit(?:ment|er|ing)|marketing|brand(?:ing)?|communications?|social[\s-]+media|content[\s-]+(?:writing|writer)|sales|business[\s-]+development|customer[\s-]+(?:success|support)|inventory(?:[\s-]+management)?|warehouse|supply[\s-]+chain|operations[\s-]+management|trainer|training|tech[\s-]+support|help[\s-]?desk|it[\s-]+support|it[\s-]+admin(?:istrat(?:or|ion))?|legal|accounting|finance|data[\s-]+entry)\b/i;

/**
 * Classify an internship by its job title.
 *
 * Possible categories:
 * - technical
 * - nontechnical
 * - review
 *
 * This is a conservative title-based classifier.
 * It does not independently verify eligibility,
 * application status or whether the job is open.
 */
export function classifyTechnicalInternship(
  jobOrTitle
) {
  const title = String(
    typeof jobOrTitle === "string"
      ? jobOrTitle
      : jobOrTitle?.title ?? ""
  ).trim();

  const hasTechnicalSignal =
    TECHNICAL_ROLE.test(title);

  const hasNonTechnicalSignal =
    NON_TECHNICAL_ROLE.test(title);

  const hasInternshipSignal =
    INTERNSHIP_SIGNAL.test(title);

  if (!title) {
    return {
      category: "review",
      reason: "TITLE_MISSING"
    };
  }

  // Conflicting signals should be reviewed
  // instead of automatically classified.
  if (
    hasTechnicalSignal &&
    hasNonTechnicalSignal
  ) {
    return {
      category: "review",
      reason:
        "MIXED_TECHNICAL_AND_NONTECHNICAL_TITLE"
    };
  }

  if (hasNonTechnicalSignal) {
    return {
      category: "nontechnical",
      reason: "NONTECHNICAL_TITLE"
    };
  }

  // A technical job without internship
  // wording could be a full-time role.
  if (!hasInternshipSignal) {
    return {
      category: "review",
      reason:
        "INTERNSHIP_STATUS_UNVERIFIED"
    };
  }

  if (!hasTechnicalSignal) {
    return {
      category: "review",
      reason:
        "TECHNICAL_ROLE_UNVERIFIED"
    };
  }

  return {
    category: "technical",
    reason:
      "TECHNICAL_INTERNSHIP_TITLE"
  };
}

/**
 * Add technical-only title conditions
 * to an existing MongoDB/Mongoose query.
 *
 * Filtering happens inside MongoDB,
 * BEFORE pagination and scoring.
 *
 * This function never writes to MongoDB.
 */
export function withTechnicalInternshipFilter(
  filter = {}
) {
  if (
    !filter ||
    typeof filter !== "object" ||
    Array.isArray(filter)
  ) {
    throw new TypeError(
      "Expected a MongoDB query filter object."
    );
  }

  const {
    $and: existingAnd,
    ...rest
  } = filter;

  if (
    existingAnd !== undefined &&
    !Array.isArray(existingAnd)
  ) {
    throw new TypeError(
      "Existing $and must be an array."
    );
  }

  return {
    ...rest,

    $and: [
      ...(existingAnd || []),

      // Must look like an internship.
      {
        title: INTERNSHIP_SIGNAL
      },

      // Must have a technical role signal.
      {
        title: TECHNICAL_ROLE
      },

      // Exclude explicit nontechnical
      // and mixed-signal titles.
      {
        title: {
          $not: NON_TECHNICAL_ROLE
        }
      }
    ]
  };
}
