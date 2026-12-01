
import fs from "fs/promises";
import mammoth from "mammoth";
import { PDFParse } from "pdf-parse";

const MAX_TEXT_LENGTH = 1_000_000;

const cleanText = (text) => {
  return text
    .replace(/\u0000/g, " ")
    .replace(/\r\n?/g, "\n")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/[ \t]{2,}/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
};

const extractPdfText = async (filePath) => {
  const buffer = await fs.readFile(filePath);
  const parser = new PDFParse({ data: buffer });

  try {
    const result = await parser.getText();

    return {
      text: result.text || "",
      pageCount: result.total || null
    };
  } finally {
    await parser.destroy();
  }
};

const extractDocxText = async (filePath) => {
  const result = await mammoth.extractRawText({
    path: filePath
  });

  return {
    text: result.value || "",
    pageCount: null
  };
};

const extractResumeText = async (filePath, mimeType) => {
  let result;

  if (mimeType === "application/pdf") {
    result = await extractPdfText(filePath);
  } else if (
    mimeType ===
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
  ) {
    result = await extractDocxText(filePath);
  } else {
    throw new Error("Unsupported resume format.");
  }

  const cleanedText = cleanText(result.text);

  if (!cleanedText) {
    throw new Error(
      "No readable text found. This may be a scanned PDF and require OCR."
    );
  }

  const textTruncated = cleanedText.length > MAX_TEXT_LENGTH;

  return {
    extractedText: textTruncated
      ? cleanedText.slice(0, MAX_TEXT_LENGTH)
      : cleanedText,
    pageCount: result.pageCount,
    textTruncated
  };
};

export default extractResumeText;
