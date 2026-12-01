
import {
  readdir,
  readFile,
  stat
} from "node:fs/promises";

import {
  join,
  resolve
} from "node:path";

import { loadEnv } from "vite";

const env = loadEnv(
  "production",
  process.cwd(),
  "VITE_"
);

const apiUrl =
  env.VITE_API_URL?.trim() || "";

const errors = [];

if (!apiUrl) {
  errors.push(
    "VITE_API_URL is missing for production."
  );
} else if (apiUrl.startsWith("/")) {
  if (apiUrl !== "/api") {
    errors.push(
      "Relative API URL must be /api and requires a same-origin reverse proxy."
    );
  }
} else {
  try {
    const parsed = new URL(apiUrl);

    if (parsed.protocol !== "https:") {
      errors.push(
        "Production API URLs must use HTTPS."
      );
    }

    if (
      parsed.username ||
      parsed.password ||
      parsed.search ||
      parsed.hash
    ) {
      errors.push(
        "Production API URL must not contain credentials, query parameters, or fragments."
      );
    }

    if (
      parsed.pathname.replace(/\/$/, "") !==
      "/api"
    ) {
      errors.push(
        "Production API URL must end in /api."
      );
    }

    if (
      [
        "localhost",
        "127.0.0.1",
        "0.0.0.0"
      ].includes(parsed.hostname)
    ) {
      errors.push(
        "Production API URL must not point to localhost."
      );
    }
  } catch {
    errors.push(
      "VITE_API_URL must be /api or a valid HTTPS API URL."
    );
  }
}

const distDir = resolve("dist");

try {
  const html = await readFile(
    join(distDir, "index.html"),
    "utf8"
  );

  if (!html.includes('id="root"')) {
    errors.push(
      "Built index.html is missing the React root element."
    );
  }

  const entries = await readdir(
    join(distDir, "assets"),
    {
      withFileTypes: true
    }
  );

  const js = entries.filter(
    (entry) =>
      entry.isFile() &&
      entry.name.endsWith(".js")
  );

  if (js.length === 0) {
    errors.push(
      "No compiled JavaScript files found in dist/assets."
    );
  } else {
    const sizes = await Promise.all(
      js.map(async (entry) => ({
        name: entry.name,
        bytes: (
          await stat(
            join(
              distDir,
              "assets",
              entry.name
            )
          )
        ).size
      }))
    );

    sizes.sort(
      (a, b) => b.bytes - a.bytes
    );

    console.log(
      `Production output: ${sizes.length} JavaScript chunks`
    );

    for (const item of sizes.slice(0, 5)) {
      console.log(
        `  ${item.name}: ${(item.bytes / 1024).toFixed(1)} KiB`
      );
    }

    if (
      sizes.some(
        (item) =>
          item.bytes > 500 * 1024
      )
    ) {
      console.warn(
        "Warning: A JavaScript chunk exceeds 500 KiB. Investigate its dependencies."
      );
    }
  }
} catch (error) {
  errors.push(
    `Production output unavailable: ${
      error.code || error.message
    }. Run npm run build first.`
  );
}

if (errors.length > 0) {
  for (const error of errors) {
    console.error(
      `FAIL: ${error}`
    );
  }

  process.exitCode = 1;
} else {
  console.log(
    "PASS: Build artifacts and production API URL checks."
  );

  console.log(
    "Manual HTTPS, proxy, CORS, security and browser checks are still required."
  );
}
