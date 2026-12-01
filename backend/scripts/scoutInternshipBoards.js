
import "dotenv/config";

import {
  summarizeBoard
} from "../services/boardScout.js";

const VALID_TOKEN = /^[a-zA-Z0-9_-]+$/;
const MAX_BOARDS = 60;

const args = process.argv.slice(2);

const getOption = (name) => {
  const prefix = `--${name}=`;

  return args
    .filter((arg) => arg.startsWith(prefix))
    .map((arg) =>
      arg.slice(prefix.length)
    )
    .join(",");
};

const splitTokens = (
  value,
  named = false
) =>
  String(value || "")
    .split(",")
    .map((entry) => entry.trim())
    .filter(Boolean)
    .map((entry) =>
      named && entry.includes("|")
        ? entry
            .slice(
              entry.lastIndexOf("|") + 1
            )
            .trim()
        : entry
    );

if (args.includes("--help")) {
  console.log(
    "Usage: node scripts/scoutInternshipBoards.js"
  );

  console.log(
    "Optional: --greenhouse=token1,token2 --lever=token --ashby=token"
  );

  console.log(
    "Configured .env boards are included automatically."
  );

  process.exit(0);
}

const targets = new Map();

const addBoards = (source, tokens) => {
  for (const board of tokens) {
    if (!VALID_TOKEN.test(board)) {
      throw new Error(
        `Invalid ${source} board token: ${board}`
      );
    }

    targets.set(
      `${source}:${board.toLowerCase()}`,
      {
        source,
        board
      }
    );
  }
};

addBoards(
  "greenhouse",
  splitTokens(
    process.env.GREENHOUSE_BOARD_TOKENS
  )
);

addBoards(
  "lever",
  splitTokens(
    process.env.LEVER_COMPANIES,
    true
  )
);

addBoards(
  "ashby",
  splitTokens(
    process.env.ASHBY_COMPANIES,
    true
  )
);

addBoards(
  "greenhouse",
  splitTokens(getOption("greenhouse"))
);

addBoards(
  "lever",
  splitTokens(getOption("lever"))
);

addBoards(
  "ashby",
  splitTokens(getOption("ashby"))
);

if (targets.size === 0) {
  throw new Error(
    "No boards configured or supplied."
  );
}

if (targets.size > MAX_BOARDS) {
  throw new Error(
    `Maximum ${MAX_BOARDS} boards per scan.`
  );
}

const getJson = async (url) => {
  const response = await fetch(url, {
    headers: {
      Accept: "application/json"
    },

    signal: AbortSignal.timeout(20000)
  });

  if (!response.ok) {
    throw new Error(
      `HTTP ${response.status}`
    );
  }

  return response.json();
};

const fetchJobs = async ({
  source,
  board
}) => {
  const encoded =
    encodeURIComponent(board);

  if (source === "greenhouse") {
    const data = await getJson(
      `https://boards-api.greenhouse.io/v1/boards/${encoded}/jobs?content=true`
    );

    if (!Array.isArray(data.jobs)) {
      throw new Error(
        "Malformed Greenhouse feed"
      );
    }

    if (
      typeof data.meta?.total ===
        "number" &&
      data.jobs.length < data.meta.total
    ) {
      throw new Error(
        "Partial Greenhouse feed"
      );
    }

    return data.jobs;
  }

  if (source === "ashby") {
    const data = await getJson(
      `https://api.ashbyhq.com/posting-api/job-board/${encoded}`
    );

    if (!Array.isArray(data.jobs)) {
      throw new Error(
        "Malformed Ashby feed"
      );
    }

    return data.jobs;
  }

  if (source === "lever") {
    const jobs = [];
    const pageSize = 100;

    for (let page = 0; page < 20; page++) {
      const params =
        new URLSearchParams({
          mode: "json",
          skip: String(
            page * pageSize
          ),
          limit: String(pageSize)
        });

      const batch = await getJson(
        `https://api.lever.co/v0/postings/${encoded}?${params}`
      );

      if (!Array.isArray(batch)) {
        throw new Error(
          "Malformed Lever feed"
        );
      }

      jobs.push(...batch);

      if (batch.length < pageSize) {
        return jobs;
      }
    }

    throw new Error(
      "Lever pagination exceeded 2,000 jobs; feed incomplete."
    );
  }

  throw new Error(
    "Unsupported source"
  );
};

const rows = [];
const previews = [];
const list = [...targets.values()];

let failures = 0;

console.log(
  `\nScanning ${list.length} public job boards (read-only)...`
);

for (
  let i = 0;
  i < list.length;
  i += 3
) {
  const chunk = list.slice(i, i + 3);

  const batchResults = await Promise.all(
    chunk.map(async (target) => {
      try {
        const jobs = await fetchJobs(
          target
        );

        return {
          target,
          stats: summarizeBoard(
            target.source,
            jobs
          )
        };
      } catch (error) {
        return {
          target,
          error: error.message
        };
      }
    })
  );

  for (const item of batchResults) {
    const {
      source,
      board
    } = item.target;

    if (item.error) {
      failures++;

      rows.push({
        source,
        board,
        allJobs: "—",
        internships: "—",
        tech: "—",
        techIndia: "—",
        remoteCheck: "—",
        status: `ERROR ${item.error}`
      });

      continue;
    }

    const s = item.stats;

    rows.push({
      source,
      board,
      allJobs: s.allJobs,

      internships:
        s.internshipCandidates,

      tech:
        s.technicalTitles,

      techIndia:
        s.technicalIndiaLocationHints,

      remoteCheck:
        s.technicalRemoteUnverified,

      status:
        s.allJobs === 0
          ? "EMPTY FEED"
          : s.internshipCandidates === 0
            ? "NO INTERNSHIP TITLES"
            : "OK"
    });

    previews.push(
      ...s.examples.map((job) => ({
        source,
        board,
        ...job
      }))
    );
  }
}

console.log(
  "\n=== INTERNMATCH AI BOARD DISCOVERY ==="
);

console.table(rows);

console.log(
  "\nSample technical internship postings:"
);

console.table(
  previews
    .slice(0, 25)
    .map((job) => ({
      source: job.source,
      board: job.board,
      title: job.title,
      location: job.location,
      indiaLocationHint:
        job.indiaLocationHint
    }))
);

console.log(
  "\nNo database changes were made."
);

console.log(
  "Review official posting availability, deadlines, and applicant eligibility before importing."
);

if (failures > 0) {
  console.log(
    `${failures} board(s) failed. Failed feeds must not be treated as closed boards.`
  );

  process.exitCode = 1;
}
