
import multer from "multer";
import path from "node:path";
import fs from "node:fs";

import { randomUUID } from "node:crypto";
import { fileURLToPath } from "node:url";


// Maximum allowed resume size: 5 MB
const MAX_FILE_SIZE = 5 * 1024 * 1024;

// Maximum allowed original filename length
const MAX_FILENAME_LENGTH = 200;


const currentDirectory = path.dirname(
  fileURLToPath(import.meta.url)
);

// Default directory for local development
const defaultUploadDirectory = path.resolve(
  currentDirectory,
  "../uploads/resumes"
);

// Custom directory for Render persistent disk
const configuredUploadDirectory =
  process.env.RESUME_UPLOAD_DIR?.trim();

const production =
  process.env.NODE_ENV === "production";

// Require explicitly configured storage in production.
// This prevents accidentally using Render's temporary
// filesystem when the environment variable is missing.
if (
  production &&
  !configuredUploadDirectory
) {
  throw new Error(
    "RESUME_UPLOAD_DIR is required in production. " +
    "Configure a persistent storage directory."
  );
}

// If a custom directory is provided,
// it must be an absolute filesystem path.
if (
  configuredUploadDirectory &&
  !path.isAbsolute(configuredUploadDirectory)
) {
  throw new Error(
    "RESUME_UPLOAD_DIR must be an absolute path."
  );
}

// Exported for use in resumeRoutes.js
export const resumeUploadDirectory =
  configuredUploadDirectory
    ? path.resolve(configuredUploadDirectory)
    : defaultUploadDirectory;


try {
  fs.mkdirSync(
    resumeUploadDirectory,
    {
      recursive: true,
      mode: 0o700
    }
  );

  // Check that the directory is writable.
  fs.accessSync(
    resumeUploadDirectory,
    fs.constants.W_OK
  );
} catch (error) {
  console.error(
    "Resume storage initialization failed:",
    error.message
  );

  throw new Error(
    "Unable to initialize resume storage."
  );
}



const TYPES = {
  ".pdf": "application/pdf",

  ".docx":
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
};



const invalidFile = () => {
  const error = new Error(
    "Only valid PDF and DOCX resumes up to 5 MB are supported."
  );

  error.statusCode = 400;

  return error;
};


const storage = multer.diskStorage({
  destination(_req, _file, callback) {
    callback(
      null,
      resumeUploadDirectory
    );
  },

  filename(_req, file, callback) {
    const extension = path
      .extname(file.originalname)
      .toLowerCase();

    // Generate a random filename to prevent
    // collisions and avoid exposing personal names.
    const filename =
      `${randomUUID()}${extension}`;

    callback(
      null,
      filename
    );
  }
});


const fileFilter = (_req, file, callback) => {
  const name = file.originalname;

  if (
    typeof name !== "string" ||
    !name ||
    name.length > MAX_FILENAME_LENGTH
  ) {
    return callback(
      invalidFile()
    );
  }

  // Reject unsafe filename characters.
  if (
    /[\\/:\u0000-\u001f\u007f]/.test(name)
  ) {
    return callback(
      invalidFile()
    );
  }

  const extension = path
    .extname(name)
    .toLowerCase();

  const expectedMimeType =
    TYPES[extension];

  // Check extension and declared MIME type.
  if (
    !expectedMimeType ||
    expectedMimeType !== file.mimetype
  ) {
    return callback(
      invalidFile()
    );
  }

  return callback(
    null,
    true
  );
};

const upload = multer({
  storage,

  fileFilter,

  limits: {
    // Maximum upload size
    fileSize: MAX_FILE_SIZE,

    // Only one resume per request
    files: 1,

    // No extra text fields
    fields: 0,

    // One multipart part total
    parts: 1
  }
});

// Expected multipart field name: "resume"
export default upload.single("resume");
