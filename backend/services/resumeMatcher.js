
const SKILL_PATTERNS = {
  Python: /\bpython\b/i,
  Java: /\bjava\b/i,
  JavaScript: /\bjavascript\b/i,
  TypeScript: /\btypescript\b/i,
  "C++": /\bc\+\+(?!\w)/i,
  "C#": /\bc#(?!\w)/i,
  React: /\breact(?:\.js)?\b/i,
  "Next.js": /\bnext(?:\.js)?\b/i,
  Angular: /\bangular\b/i,
  Vue: /\bvue(?:\.js)?\b/i,
  HTML: /\bhtml5?\b/i,
  CSS: /\bcss3?\b/i,
  "Node.js": /\bnode(?:\.js)?\b/i,
  Express: /\bexpress(?:\.js)?\b/i,
  MongoDB: /\bmongodb\b/i,
  SQL: /\b(?:sql|mysql|postgres(?:ql)?|sqlite|mariadb)\b/i,
  "Spring Boot": /\bspring[\s-]*boot\b/i,
  Hibernate: /\bhibernate\b/i,
  "REST APIs": /\b(?:rest(?:ful)?\s*apis?|restful\s+services?)\b/i,
  Microservices: /\bmicroservices?\b/i,
  "Artificial Intelligence": /\b(?:artificial intelligence|ai)\b/i,
  "Machine Learning": /\b(?:machine learning|supervised learning|ml)\b/i,
  "Deep Learning": /\b(?:deep learning|neural networks?)\b/i,
  NLP: /\b(?:nlp|natural language processing)\b/i,
  "Generative AI": /\b(?:generative ai|genai|large language models?|llms?)\b/i,
  "Computer Vision": /\bcomputer vision\b/i,
  Robotics: /\brobot(?:ic)?s?\b/i,
  Hardware: /\bhardware\b/i,
  "Data Science": /\bdata science\b/i,
  "Data Analysis": /\b(?:data analy(?:sis|tics)|analytics)\b/i,
  "Data Engineering": /\bdata engineer(?:ing)?\b/i,
  ETL: /\betl\b/i,
  Pandas: /\bpandas\b/i,
  NumPy: /\bnumpy\b/i,
  ScikitLearn: /\bscikit[\s-]?learn\b/i,
  TensorFlow: /\btensorflow\b/i,
  PyTorch: /\bpytorch\b/i,
  "Power BI": /\bpower\s?bi\b/i,
  Tableau: /\btableau\b/i,
  Excel: /\bexcel\b/i,
  "Quality Assurance": /\b(?:quality assurance|qae|sdet|qa)\b/i,
  "Software Testing": /\b(?:software testing|test automation|automated testing|manual testing)\b/i,
  Selenium: /\bselenium\b/i,
  Playwright: /\bplaywright\b/i,
  Cypress: /\bcypress\b/i,
  JUnit: /\bjunit\b/i,
  PyTest: /\bpytest\b/i,
  Docker: /\bdocker\b/i,
  Kubernetes: /\bkubernetes\b/i,
  AWS: /\baws\b|amazon web services/i,
  Azure: /\bazure\b/i,
  "Google Cloud": /\b(?:gcp|google cloud(?: platform)?)\b/i,
  DevOps: /\bdevops\b/i,
  "CI/CD": /\bci\s*\/\s*cd\b/i,
  Terraform: /\bterraform\b/i,
  Linux: /\blinux\b/i,
  Git: /\bgit\b/i,
  FastAPI: /\bfastapi\b/i,
  Flask: /\bflask\b/i,
  Django: /\bdjango\b/i,
  LangChain: /\blangchain\b/i,
  RAG: /\b(?:rag|retrieval[\s-]+augmented generation)\b/i,
  Statistics: /\bstatistics?\b/i
};

const GENERIC_SKILLS = new Set([
  "Git",
  "Excel"
]);

const SKILL_WEIGHTS = {
  Git: 0.25,
  Excel: 0.5,
  Python: 1.5,
  Java: 1.5,
  JavaScript: 1.5,
  SQL: 1.5,
  "Artificial Intelligence": 2.5,
  "Machine Learning": 2.5,
  "Deep Learning": 2.5,
  Robotics: 2.5,
  "Quality Assurance": 2.5,
  "Software Testing": 2.5,
  "Data Science": 2.5,
  "Data Analysis": 2.5,
  React: 2.5,
  "Spring Boot": 2.5
};

const weightOf = (skill, titleSkills) =>
  (SKILL_WEIGHTS[skill] ?? 2) *
  (titleSkills.has(skill) ? 1.5 : 1);

export const extractSkills = (text = "") => {
  const safeText = String(text || "");

  return Object.entries(SKILL_PATTERNS)
    .filter(([, pattern]) =>
      pattern.test(safeText)
    )
    .map(([skill]) => skill);
};

export const calculateResumeMatch = (
  resumeSkills = [],
  internship = {}
) => {
  const title = internship.title || "";

  const jobSkills = extractSkills(
    `${title} ${internship.description || ""}`
  );

  const resumeSet = new Set(resumeSkills);

  const matchedSkills = jobSkills.filter(
    (skill) => resumeSet.has(skill)
  );

  const missingSkills = jobSkills.filter(
    (skill) => !resumeSet.has(skill)
  );

  if (jobSkills.length === 0) {
    return {
      relevanceScore: null,
      matchedSkills: [],
      missingSkills: [],
      jobSkillsDetected: 0
    };
  }

  const titleSkills = new Set(
    extractSkills(title)
  );

  const jobWeight = jobSkills.reduce(
    (sum, skill) =>
      sum + weightOf(skill, titleSkills),
    0
  );

  const matchedWeight = matchedSkills.reduce(
    (sum, skill) =>
      sum + weightOf(skill, titleSkills),
    0
  );

  const substantiveMatches = matchedSkills.filter(
    (skill) => !GENERIC_SKILLS.has(skill)
  ).length;

  const weightedCoverage =
    matchedWeight / jobWeight;

  const evidenceStrength = Math.min(
    substantiveMatches / 3,
    1
  );

  let relevanceScore = Math.round(
    (
      weightedCoverage * 0.7 +
      evidenceStrength * 0.3
    ) * 100
  );

  if (substantiveMatches === 0) {
    relevanceScore = Math.min(
      relevanceScore,
      15
    );
  } else if (substantiveMatches === 1) {
    relevanceScore = Math.min(
      relevanceScore,
      55
    );
  } else if (substantiveMatches === 2) {
    relevanceScore = Math.min(
      relevanceScore,
      80
    );
  }

  return {
    relevanceScore,
    matchedSkills,
    missingSkills,
    jobSkillsDetected: jobSkills.length
  };
};
