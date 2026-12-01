
import express from "express";
import fs from "node:fs/promises";
import path from "node:path";

import {
  recordNotificationSafely
} from "../services/notificationService.js";

import Resume from "../models/Resume.js";
import authMiddleware from "../middleware/authMiddleware.js";

import resumeUpload, {
  resumeUploadDirectory
} from "../middleware/uploadMiddleware.js";

import extractResumeText from "../utils/resumeTextExtractor.js";

import {
  validateUploadedResume
} from "../utils/validateResumeFile.js";

const router = express.Router();

router.use(authMiddleware);

const isId = (value) =>
  typeof value === "string" &&
  /^[0-9a-f]{24}$/i.test(value);

const metadata = (resume) => ({
  id: resume._id,
  originalName: resume.originalName,
  mimeType: resume.mimeType,
  size: resume.size,
  uploadedAt: resume.uploadedAt,
  parsingStatus: resume.parsingStatus,
  parsingError: resume.parsingError,
  parsedAt: resume.parsedAt,
  pageCount: resume.pageCount,
  textLength:
    resume.extractedText?.length || 0,
  textTruncated: resume.textTruncated
});

router.get("/me", async (req, res) => {
  try {
    const resume = await Resume.findOne({
      user: req.user._id
    }).sort({
      createdAt: -1
    });

    return res.json({
      success: true,
      resume: resume
        ? metadata(resume)
        : null
    });
  } catch (error) {
    console.error(
      "Resume lookup failed:",
      error.name
    );

    return res.status(500).json({
      success: false,
      message:
        "Unable to load resume information."
    });
  }
});

router.post(
  "/upload",
  resumeUpload,
  async (req, res) => {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message:
          "Please select a PDF or DOCX resume."
      });
    }

    const uploadedPath = req.file.path;

    let resume = null;

    try {
      await validateUploadedResume(
        req.file
      );
    } catch {
      await fs
        .unlink(uploadedPath)
        .catch(() => {});

      return res.status(400).json({
        success: false,
        message:
          "The selected file is not a valid supported PDF or DOCX."
      });
    }

    try {
      resume = await Resume.create({
        user: req.user._id,
        originalName: req.file.originalname,
        fileName: req.file.filename,
        mimeType: req.file.mimetype,
        size: req.file.size,
        parsingStatus: "pending"
      });

      let extraction;

      try {
        extraction =
          await extractResumeText(
            uploadedPath,
            req.file.mimetype
          );
      } catch (error) {
        console.error(
          "Resume text extraction failed:",
          error.name
        );
      }

      if (extraction) {
        resume.extractedText =
          extraction.extractedText;

        resume.pageCount =
          extraction.pageCount;

        resume.textTruncated =
          extraction.textTruncated;

        resume.parsingStatus =
          "completed";

        resume.parsingError = null;
        resume.parsedAt = new Date();
      } else {
        resume.extractedText = "";
        resume.parsingStatus = "failed";

        resume.parsingError =
          "Text extraction failed. Upload a readable PDF or DOCX.";

        resume.parsedAt = null;
      }

      await resume.save();

await recordNotificationSafely({
  userId: req.user._id,

  eventKey:
    `resume:${resume._id}`,

  type: extraction
    ? "resume_ready"
    : "resume_failed",

  title: extraction
    ? "Resume ready"
    : "Resume needs attention",

  message: extraction
    ? "Your uploaded resume was processed and is ready for internship matching."
    : "Your resume was stored, but text extraction failed. Upload a readable PDF or DOCX.",

  url: "/resume"
});


      return res.status(201).json({
        success: true,

        message: extraction
          ? "Resume uploaded and text extracted successfully."
          : "Resume stored, but text extraction failed.",

        resume: metadata(resume)
      });
    } catch (error) {
      if (!resume) {
        await fs
          .unlink(uploadedPath)
          .catch(() => {});
      }

      console.error(
        "Resume upload failed:",
        error.name
      );

      return res.status(500).json({
        success: false,
        message:
          "Unable to save resume. Please try again."
      });
    }
  }
);

router.get(
  "/:id/text",
  async (req, res) => {
    if (!isId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid resume ID."
      });
    }

    try {
      const resume = await Resume.findOne({
        _id: req.params.id,
        user: req.user._id
      });

      if (!resume) {
        return res.status(404).json({
          success: false,
          message: "Resume not found."
        });
      }

      if (
        resume.parsingStatus !==
        "completed"
      ) {
        return res.status(409).json({
          success: false,
          message:
            "Resume text is not available.",
          parsingStatus:
            resume.parsingStatus,
          parsingError:
            resume.parsingError
        });
      }

      return res.json({
        success: true,
        resumeId: resume._id,
        originalName:
          resume.originalName,
        extractedText:
          resume.extractedText,
        pageCount: resume.pageCount,
        textTruncated:
          resume.textTruncated
      });
    } catch (error) {
      console.error(
        "Resume text lookup failed:",
        error.name
      );

      return res.status(500).json({
        success: false,
        message:
          "Unable to load extracted resume text."
      });
    }
  }
);

router.get(
  "/:id/download",
  async (req, res, next) => {
    if (!isId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid resume ID."
      });
    }

    try {
      const resume =
        await Resume.findOne({
          _id: req.params.id,
          user: req.user._id
        });

      if (!resume) {
        return res.status(404).json({
          success: false,
          message: "Resume not found."
        });
      }

      if (
        !/^[0-9a-f-]{36}\.(pdf|docx)$/i.test(
          resume.fileName
        )
      ) {
        return res.status(500).json({
          success: false,
          message:
            "Resume storage metadata is invalid."
        });
      }

      const filePath = path.join(
        resumeUploadDirectory,
        resume.fileName
      );

      try {
        await fs.access(filePath);
      } catch {
        return res.status(404).json({
          success: false,
          message:
            "Resume file is missing from storage."
        });
      }

      const downloadName =
        resume.originalName
          .replace(
            /[\\/:\u0000-\u001f\u007f]/g,
            "_"
          )
          .slice(0, 200);

      return res.download(
        filePath,
        downloadName,
        (error) => {
          if (error) {
            next(error);
          }
        }
      );
    } catch (error) {
      console.error(
        "Resume download failed:",
        error.name
      );

      return next(error);
    }
  }
);

export default router;
