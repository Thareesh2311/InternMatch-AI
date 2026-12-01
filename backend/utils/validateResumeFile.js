
import fs from "node:fs/promises";
import path from "node:path";

const MAX_SIZE = 5 * 1024 * 1024;

const MAX_DOCX_UNCOMPRESSED =
  25 * 1024 * 1024;

const MAX_DOCX_ENTRIES = 300;

const TYPES = {
  ".pdf": "application/pdf",

  ".docx":
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
};

const invalid = () => {
  const error = new Error(
    "The file content is not a valid supported PDF or DOCX."
  );

  error.statusCode = 400;
  return error;
};

function hasValidDocxStructure(buffer) {
  if (
    buffer.length < 22 ||
    buffer.readUInt32LE(0) !== 0x04034b50
  ) {
    return false;
  }

  const minimum = Math.max(
    0,
    buffer.length - 65557
  );

  let endRecord = -1;

  for (
    let offset = buffer.length - 22;
    offset >= minimum;
    offset--
  ) {
    if (
      buffer.readUInt32LE(offset) ===
        0x06054b50 &&
      offset +
        22 +
        buffer.readUInt16LE(offset + 20) ===
        buffer.length
    ) {
      endRecord = offset;
      break;
    }
  }

  if (endRecord < 0) {
    return false;
  }

  const count = buffer.readUInt16LE(
    endRecord + 10
  );

  const centralSize = buffer.readUInt32LE(
    endRecord + 12
  );

  const centralOffset = buffer.readUInt32LE(
    endRecord + 16
  );

  const centralEnd =
    centralOffset + centralSize;

  if (
    buffer.readUInt16LE(endRecord + 4) !== 0 ||
    buffer.readUInt16LE(endRecord + 6) !== 0 ||
    buffer.readUInt16LE(endRecord + 8) !== count ||
    count < 2 ||
    count > MAX_DOCX_ENTRIES ||
    centralEnd !== endRecord
  ) {
    return false;
  }

  let position = centralOffset;
  let totalSize = 0;

  const names = new Set();

  for (let i = 0; i < count; i++) {
    if (
      position + 46 > centralEnd ||
      buffer.readUInt32LE(position) !==
        0x02014b50
    ) {
      return false;
    }

    const flags = buffer.readUInt16LE(
      position + 8
    );

    const method = buffer.readUInt16LE(
      position + 10
    );

    const compressed = buffer.readUInt32LE(
      position + 20
    );

    const uncompressed = buffer.readUInt32LE(
      position + 24
    );

    const nameLength = buffer.readUInt16LE(
      position + 28
    );

    const extraLength = buffer.readUInt16LE(
      position + 30
    );

    const commentLength = buffer.readUInt16LE(
      position + 32
    );

    const localOffset = buffer.readUInt32LE(
      position + 42
    );

    const next =
      position +
      46 +
      nameLength +
      extraLength +
      commentLength;

    if (
      next > centralEnd ||
      (flags & 1) !== 0 ||
      ![0, 8].includes(method) ||
      compressed === 0xffffffff ||
      uncompressed === 0xffffffff ||
      localOffset + 4 > centralOffset ||
      buffer.readUInt32LE(localOffset) !==
        0x04034b50
    ) {
      return false;
    }

    const name = buffer.toString(
      "utf8",
      position + 46,
      position + 46 + nameLength
    );

    if (
      !name ||
      name.startsWith("/") ||
      name.includes("\\") ||
      name.split("/").includes("..") ||
      /vbaProject\.bin$/i.test(name)
    ) {
      return false;
    }

    totalSize += uncompressed;

    if (
      totalSize > MAX_DOCX_UNCOMPRESSED
    ) {
      return false;
    }

    names.add(name);
    position = next;
  }

  return (
    position === centralEnd &&
    names.has("[Content_Types].xml") &&
    names.has("word/document.xml")
  );
}

export function validateResumeBuffer(
  buffer,
  originalName,
  mimeType
) {
  if (
    !Buffer.isBuffer(buffer) ||
    buffer.length === 0 ||
    buffer.length > MAX_SIZE ||
    typeof originalName !== "string" ||
    originalName.length > 200 ||
    /[\\/:\u0000-\u001f\u007f]/.test(
      originalName
    )
  ) {
    throw invalid();
  }

  const extension = path
    .extname(originalName)
    .toLowerCase();

  if (
    !TYPES[extension] ||
    TYPES[extension] !== mimeType
  ) {
    throw invalid();
  }

  if (extension === ".pdf") {
    const header = buffer
      .subarray(0, 5)
      .toString("ascii");

    if (header !== "%PDF-") {
      throw invalid();
    }
  } else if (
    !hasValidDocxStructure(buffer)
  ) {
    throw invalid();
  }

  return true;
}

export async function validateUploadedResume(
  file
) {
  if (!file?.path) {
    throw invalid();
  }

  const buffer = await fs.readFile(
    file.path
  );

  return validateResumeBuffer(
    buffer,
    file.originalname,
    file.mimetype
  );
}
