
import {
  useEffect,
  useRef,
  useState
} from "react";

import {
  UploadCloud,
  FileText,
  FileCheck,
  Trash2,
  RefreshCw,
  Sparkles,
  ShieldCheck,
  AlertCircle,
  CheckCircle2,
  ArrowRight,
  X
} from "lucide-react";

import { Link } from "react-router-dom";

import api from "../services/api";

const MAX_FILE_SIZE =
  5 * 1024 * 1024;

const ALLOWED_TYPES = [
  "application/pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
];

const formatFileSize = (size) => {
  return `${(
    size /
    (1024 * 1024)
  ).toFixed(2)} MB`;
};

export default function ResumeUpload() {
  const fileInputRef = useRef(null);

  const [file, setFile] =
    useState(null);

  const [previewUrl, setPreviewUrl] =
    useState("");

  const [error, setError] =
    useState("");

  const [progress, setProgress] =
    useState(0);

  const [uploading, setUploading] =
    useState(false);

  const [uploadResult, setUploadResult] =
    useState(null);

  const [dragging, setDragging] =
    useState(false);

  const [existingResume, setExistingResume] =
    useState(null);

  const [loadingResume, setLoadingResume] =
    useState(true);

  // ====================================================
  // LOAD EXISTING RESUME
  // ====================================================

  useEffect(() => {
    let active = true;

    const fetchResume = async () => {
      try {
        const response =
          await api.get("/resume/me");

        if (active) {
          setExistingResume(
            response.data.resume || null
          );
        }
      } catch (err) {
        if (active) {
          setError(
            err.response?.data?.message ||
              "Unable to load your saved resume."
          );
        }
      } finally {
        if (active) {
          setLoadingResume(false);
        }
      }
    };

    fetchResume();

    return () => {
      active = false;
    };
  }, []);

  // ====================================================
  // CLEAN UP PDF PREVIEW
  // ====================================================

  useEffect(() => {
    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(
          previewUrl
        );
      }
    };
  }, [previewUrl]);

  // ====================================================
  // FILE VALIDATION
  // ====================================================

  const validateFile = (selectedFile) => {
    if (!selectedFile) {
      return false;
    }

    const extension = selectedFile.name
      .split(".")
      .pop()
      .toLowerCase();

    const validExtension = [
      "pdf",
      "docx"
    ].includes(extension);

    const validType =
      ALLOWED_TYPES.includes(
        selectedFile.type
      );

    if (
      !validExtension ||
      !validType
    ) {
      setError(
        "Please select a valid PDF or DOCX document."
      );

      return false;
    }

    if (selectedFile.size === 0) {
      setError(
        "The selected file is empty."
      );

      return false;
    }

    if (
      selectedFile.size >
      MAX_FILE_SIZE
    ) {
      setError(
        "File size must be 5 MB or less."
      );

      return false;
    }

    setError("");

    return true;
  };

  // ====================================================
  // SELECT RESUME
  // ====================================================

  const handleFile = (selectedFile) => {
    if (
      !selectedFile ||
      uploading ||
      !validateFile(selectedFile)
    ) {
      return;
    }

    const newPreviewUrl =
      selectedFile.type === "application/pdf"
        ? URL.createObjectURL(selectedFile)
        : "";

    setFile(selectedFile);
    setPreviewUrl(newPreviewUrl);
    setProgress(0);
    setUploadResult(null);
    setDragging(false);
    setError("");
  };

  const handleFileInput = (event) => {
    const selectedFile =
      event.target.files?.[0];

    handleFile(selectedFile);

    event.target.value = "";
  };

  const handleDrop = (event) => {
    event.preventDefault();

    setDragging(false);

    if (!uploading) {
      handleFile(
        event.dataTransfer.files?.[0]
      );
    }
  };

  // ====================================================
  // UPLOAD RESUME
  // ====================================================

  const startUpload = async () => {
    if (
      !file ||
      uploading
    ) {
      return;
    }

    setUploading(true);
    setUploadResult(null);
    setProgress(0);
    setError("");

    try {
      const formData =
        new FormData();

      formData.append(
        "resume",
        file
      );

      const response = await api.post(
        "/resume/upload",
        formData,
        {
          onUploadProgress: (event) => {
            if (event.total) {
              const percentage =
                Math.round(
                  (event.loaded * 100) /
                    event.total
                );

              setProgress(
                Math.min(
                  100,
                  percentage
                )
              );
            }
          }
        }
      );

      const savedResume =
        response.data?.resume;

      if (
        !response.data?.success ||
        !savedResume?.id
      ) {
        throw new Error(
          "The server did not confirm the resume upload."
        );
      }

      setExistingResume(
        savedResume
      );

      setUploadResult(
        savedResume
      );

      setProgress(100);
    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.message ||
          "Resume upload failed. Please try again."
      );
    } finally {
      setUploading(false);
    }
  };

  // ====================================================
  // REMOVE SELECTED FILE
  // ====================================================

  const removeFile = () => {
    if (uploading) return;

    setFile(null);
    setPreviewUrl("");
    setProgress(0);
    setUploadResult(null);
    setDragging(false);
    setError("");
  };

  // ====================================================
  // REAL PROGRESS INDICATOR
  // ====================================================

  const parsingCompleted =
    uploadResult?.parsingStatus ===
    "completed";

  const parsingFailed =
    uploadResult?.parsingStatus ===
    "failed";

  const existingParsingCompleted =
    existingResume?.parsingStatus ===
    "completed";

  const canContinue =
    parsingCompleted ||
    (!file && existingParsingCompleted);

  const processing =
    (uploading && progress >= 100) ||
    uploadResult?.parsingStatus === "pending" ||
    (
      !file &&
      existingResume?.parsingStatus === "pending"
    );

  const stepFailed =
    parsingFailed ||
    (
      !file &&
      existingResume?.parsingStatus === "failed"
    );

  const currentStep = canContinue
    ? 3
    : processing
      ? 2
      : 1;

  const stepLabel = stepFailed
    ? "Processing Failed"
    : currentStep === 3
      ? "Resume Ready"
      : currentStep === 2
        ? "Processing Resume"
        : "Resume Upload";

  const openFilePicker = () => {
    if (!uploading) {
      fileInputRef.current?.click();
    }
  };

  // ====================================================
  // PAGE UI
  // ====================================================

  return (
    <div className="resume-upload-page">
      <div className="resume-page-header">
        <div>
          <span className="eyebrow">
            <Sparkles size={15} />
            AI RESUME INTELLIGENCE
          </span>

          <h1>
            Upload your resume
          </h1>

          <p>
            Upload your resume to discover internships
            relevant to your skills and experience.
          </p>
        </div>

        {/* DYNAMIC PROGRESS CARD */}

        <div
          className="resume-step"
          role="status"
          aria-live="polite"
          aria-label={`Resume progress: ${stepLabel}`}
        >
          <span>
            STEP {String(currentStep).padStart(2, "0")}
          </span>

          <strong>
            {stepLabel}
          </strong>

          <div
            className="im-resume-step-bars"
            aria-hidden="true"
          >
            {[1, 2, 3].map((step) => (
              <span
                key={step}
                className={
                  stepFailed
                    ? "im-step-error"
                    : step <= currentStep
                      ? "im-step-complete"
                      : "im-step-pending"
                }
              />
            ))}
          </div>
        </div>
      </div>

      <div className="resume-upload-grid">
        <section className="resume-main-card">
          <div className="upload-card-heading">
            <div>
              <h2>Your resume</h2>

              <p>
                Upload your latest PDF or DOCX resume.
              </p>
            </div>

            <div className="upload-heading-icon">
              <FileText size={22} />
            </div>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
            onChange={handleFileInput}
            aria-label="Select a resume file"
            hidden
          />

          {/* CHECK SAVED RESUME */}

          {loadingResume && (
            <div
              className="file-ready"
              role="status"
            >
              <RefreshCw size={17} />
              Checking for your saved resume...
            </div>
          )}

          {/* EXISTING RESUME */}

          {existingResume && !file && (
            <div className="uploaded-file-card">
              <div className="uploaded-file-header">
                <div className="file-info">
                  <div className="file-icon">
                    <FileCheck size={25} />
                  </div>

                  <div>
                    <h3>
                      {existingResume.originalName}
                    </h3>

                    <p>
                      {formatFileSize(
                        existingResume.size
                      )}{" "}
                      · Stored on server
                    </p>
                  </div>
                </div>
              </div>

              {existingParsingCompleted ? (
                <div
                  className="upload-success"
                  role="status"
                >
                  <CheckCircle2 size={18} />

                  <span>
                    Your resume is saved and its text
                    has been extracted.
                  </span>
                </div>
              ) : (
                <div
                  className="file-ready"
                  role="status"
                >
                  <AlertCircle size={17} />

                  {existingResume.parsingStatus ===
                  "failed"
                    ? "Your resume was saved, but text extraction failed. Upload a readable version."
                    : "Your saved resume has not completed text extraction."}
                </div>
              )}
            </div>
          )}

          {/* FILE SELECTOR */}

          {!file ? (
            <div
              className={`upload-dropzone ${
                dragging ? "drag-active" : ""
              }`}
              onDragOver={(event) => {
                event.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => {
                setDragging(false);
              }}
              onDrop={handleDrop}
            >
              <div className="upload-cloud-icon">
                <UploadCloud size={35} />
              </div>

              <h3>
                Drag and drop your resume here
              </h3>

              <p>
                Or select a file from your computer
              </p>

              <button
                type="button"
                className="browse-button"
                onClick={openFilePicker}
              >
                Browse Files
              </button>

              <div className="upload-requirements">
                <span>PDF</span>
                <span>DOCX</span>
                <span>Maximum 5 MB</span>
              </div>
            </div>
          ) : (
            <div className="uploaded-file-card">
              <div className="uploaded-file-header">
                <div className="file-info">
                  <div className="file-icon">
                    <FileCheck size={25} />
                  </div>

                  <div>
                    <h3>{file.name}</h3>

                    <p>
                      {formatFileSize(
                        file.size
                      )}
                      {" · "}
                      {file.name
                        .split(".")
                        .pop()
                        .toUpperCase()}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  className="remove-file-button"
                  onClick={removeFile}
                  disabled={uploading}
                  aria-label="Remove selected resume"
                >
                  <Trash2 size={18} />
                </button>
              </div>

              {/* UPLOAD PROGRESS */}

              {uploading && (
                <div
                  className="upload-progress-section"
                  role="status"
                >
                  <div>
                    <span>
                      {progress < 100
                        ? "Uploading resume..."
                        : "Processing resume..."}
                    </span>

                    <strong>
                      {progress}%
                    </strong>
                  </div>

                  <div
                    className="progress-track"
                    role="progressbar"
                    aria-label="Resume upload progress"
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={progress}
                  >
                    <div
                      style={{
                        width: `${progress}%`
                      }}
                    />
                  </div>
                </div>
              )}

              {/* PROCESSING SUCCESS */}

              {parsingCompleted && (
                <div
                  className="upload-success"
                  role="status"
                >
                  <CheckCircle2 size={18} />

                  <span>
                    Resume uploaded and text extracted
                    successfully.
                  </span>
                </div>
              )}

              {/* PARSING FAILURE */}

              {parsingFailed && (
                <div
                  className="resume-upload-error"
                  role="alert"
                >
                  <AlertCircle size={18} />

                  <span>
                    Resume uploaded, but text extraction
                    failed. Try a text-based PDF or DOCX.
                  </span>
                </div>
              )}

              {uploadResult &&
                !parsingCompleted &&
                !parsingFailed && (
                  <div
                    className="file-ready"
                    role="status"
                  >
                    <AlertCircle size={17} />

                    Resume saved. Text processing has
                    not completed.
                  </div>
                )}

              {!uploading &&
                !uploadResult && (
                  <div className="file-ready">
                    <CheckCircle2 size={17} />

                    File passed basic size and format checks.
                    Ready for upload.
                  </div>
                )}

              {/* PDF PREVIEW */}

              {file.type === "application/pdf" &&
                previewUrl && (
                  <div className="resume-preview">
                    <div className="resume-preview-header">
                      <span>
                        RESUME PREVIEW
                      </span>

                      <span>
                        PDF DOCUMENT
                      </span>
                    </div>

                    <iframe
                      src={previewUrl}
                      title="Selected resume PDF preview"
                      className="resume-pdf-frame"
                    />
                  </div>
                )}

              {/* DOCX INFORMATION */}

              {file.type !== "application/pdf" && (
                <div className="docx-preview-message">
                  <FileText size={25} />

                  <div>
                    <strong>
                      DOCX document selected
                    </strong>

                    <p>
                      DOCX files are processed by
                      the backend. An inline document
                      preview is not available here.
                    </p>
                  </div>
                </div>
              )}

              {/* UPLOAD ACTIONS */}

              {!uploading && (
                <div className="uploaded-file-actions">
                  <button
                    type="button"
                    className="replace-file-button"
                    onClick={openFilePicker}
                  >
                    <RefreshCw size={16} />
                    Replace Resume
                  </button>

                  {!uploadResult && (
                    <button
                      type="button"
                      className="browse-button"
                      onClick={startUpload}
                    >
                      Upload Resume
                      <ArrowRight size={16} />
                    </button>
                  )}
                </div>
              )}
            </div>
          )}

          {/* GENERAL ERROR */}

          {error && (
            <div
              className="resume-upload-error"
              role="alert"
            >
              <AlertCircle size={18} />

              <span>
                {error}
              </span>

              <button
                type="button"
                onClick={() => setError("")}
                aria-label="Dismiss error"
              >
                <X size={16} />
              </button>
            </div>
          )}

          {/* PRIVACY NOTE */}

          <div className="upload-security-note">
            <ShieldCheck size={18} />

            <div>
              <strong>
                Your resume deserves privacy.
              </strong>

              <p>
                Uploaded resumes are stored on the
                backend. Resume retrieval requires
                authentication and an ownership check.
              </p>
            </div>
          </div>
        </section>

        {/* GUIDELINES */}

        <aside className="resume-guidelines">
          <div className="guideline-card">
            <div className="guideline-icon">
              <Sparkles size={22} />
            </div>

            <h3>
              How InternMatch AI works
            </h3>

            <div className="guideline-step">
              <span>01</span>

              <div>
                <strong>
                  Upload your resume
                </strong>

                <p>
                  Submit a PDF or DOCX document.
                </p>
              </div>
            </div>

            <div className="guideline-step">
              <span>02</span>

              <div>
                <strong>
                  Extract your skills
                </strong>

                <p>
                  Detect supported technical skills
                  from readable resume text.
                </p>
              </div>
            </div>

            <div className="guideline-step">
              <span>03</span>

              <div>
                <strong>
                  Discover opportunities
                </strong>

                <p>
                  Explore internships ranked by
                  detected skill relevance.
                </p>
              </div>
            </div>
          </div>

          <div className="guideline-tips">
            <h3>
              Resume upload tips
            </h3>

            <ul>
              <li>
                Use your most recent resume.
              </li>

              <li>
                Include relevant technical skills.
              </li>

              <li>
                Add academic and personal projects.
              </li>

              <li>
                Use readable document text.
              </li>

              <li>
                Include accurate education details.
              </li>
            </ul>
          </div>
        </aside>
      </div>

      {/* FIND INTERNSHIPS ACTION */}

      {canContinue && (
        <div className="resume-next-step">
          <div>
            <CheckCircle2 size={23} />

            <div>
              <strong>
                Your resume is ready for recommendations.
              </strong>

              <p>
                Explore internships ranked using the
                skills detected in your resume.
              </p>
            </div>
          </div>

          <Link
            to="/internships"
            className="primary-button"
          >
            Find Internships
            <ArrowRight size={17} />
          </Link>
        </div>
      )}
    </div>
  );
}
