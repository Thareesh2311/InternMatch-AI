
import { useEffect, useState } from "react";
import {
  ArrowRight,
  BriefcaseBusiness,
  CheckCircle2,
  CircleAlert,
  Clock3,
  ExternalLink,
  FileText,
  MapPin,
  RefreshCw,
  SearchCheck,
  ShieldCheck
} from "lucide-react";

import { Link } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";
import api from "../services/api";
import { getRecommendedInternships } from "../services/internshipService";

import "../styles/dashboard.css";

const DASHBOARD_LIMIT = 4;

const INITIAL_DATA = {
  loading: true,
  resumeLoaded: false,
  resume: null,
  resumeError: "",
  recommendationsLoaded: false,
  recommendations: [],
  recommendationTotal: null,
  resumeSkills: [],
  rankingLimited: false,
  recommendationError: "",
  recommendationStatus: null
};

const formatDate = (value) => {
  if (!value) return "Date unavailable";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "Date unavailable";
  }

  return date.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric"
  });
};

const formatStipend = (amount, currency) => {
  if (
    amount == null ||
    !Number.isFinite(Number(amount))
  ) {
    return "Stipend not disclosed";
  }

  const number = Number(amount).toLocaleString("en-IN");

  return currency
    ? `${currency} ${number} (period not specified)`
    : `${number} (currency and period not specified)`;
};

const officialLink = (value) => {
  try {
    const url = new URL(value);

    return url.protocol === "https:"
      ? url.href
      : null;
  } catch {
    return null;
  }
};

const getResumeStatus = (resumeLoaded, resume) => {
  if (!resumeLoaded) return "Unavailable";
  if (!resume) return "Not uploaded";

  if (resume.parsingStatus === "completed") {
    return "Ready";
  }

  if (resume.parsingStatus === "failed") {
    return "Needs attention";
  }

  return "Processing";
};

function Metric({
  icon: Icon,
  label,
  value,
  description
}) {
  return (
    <div className="home-metric">
      <div className="home-metric-top">
        <span>{label}</span>
        <Icon size={20} aria-hidden="true" />
      </div>

      <strong className="home-metric-value">
        {value}
      </strong>

      <p>{description}</p>
    </div>
  );
}

function JobCard({ internship }) {
  const company = String(
    internship.company || ""
  ).trim();

  const initials =
    company
      .split(/\s+/)
      .slice(0, 2)
      .map((part) =>
        part.charAt(0).toUpperCase()
      )
      .join("") || "—";

  const url = officialLink(
    internship.applicationUrl
  );

  const hasScore = Number.isFinite(
    internship.relevanceScore
  );

  const skills = Array.isArray(
    internship.matchedSkills
  )
    ? internship.matchedSkills
    : [];

  return (
    <article className="home-job">
      <div className="home-job-heading">
        <div
          className="home-company-mark"
          aria-hidden="true"
        >
          {initials}
        </div>

        <div className="home-job-identity">
          <p>
            {company || "Company not specified"}
          </p>

          <h3>
            {internship.title ||
              "Job title unavailable"}
          </h3>
        </div>

        {hasScore && (
          <div className="home-job-score">
            <strong>
              {internship.relevanceScore}%
            </strong>

            <span>Skill relevance</span>
          </div>
        )}
      </div>

      <div className="home-job-meta">
        <span>
          <MapPin
            size={15}
            aria-hidden="true"
          />

          {internship.location ||
            "Location not specified"}
        </span>

        <span>
          <Clock3
            size={15}
            aria-hidden="true"
          />

          {internship.firstPublishedAt
            ? `Published ${formatDate(
                internship.firstPublishedAt
              )}`
            : "Publication date unavailable"}
        </span>
      </div>

      <p className="home-job-stipend">
        {formatStipend(
          internship.stipend,
          internship.stipendCurrency
        )}
      </p>

      {skills.length > 0 && (
        <div
          className="home-job-skills"
          aria-label="Matching skill keywords"
        >
          {skills.slice(0, 3).map((skill) => (
            <span key={skill}>
              {skill}
            </span>
          ))}

          {skills.length > 3 && (
            <span>
              +{skills.length - 3} more
            </span>
          )}
        </div>
      )}

      <div className="home-job-footer">
        <span>
          {internship.source
            ? `Source: ${
                internship.source
                  .charAt(0)
                  .toUpperCase()
              }${internship.source.slice(1)}`
            : "Company job listing"}
        </span>

        {url ? (
          <a
            href={url}
            target="_blank"
            rel="noopener noreferrer"
          >
            Official posting

            <ExternalLink
              size={15}
              aria-hidden="true"
            />
          </a>
        ) : (
          <span>
            Application link unavailable
          </span>
        )}
      </div>
    </article>
  );
}

export default function Dashboard() {
  const { user } = useAuth();

  const [data, setData] = useState(
    INITIAL_DATA
  );

  const [refreshKey, setRefreshKey] =
    useState(0);

  useEffect(() => {
    let active = true;

    const loadDashboard = async () => {
      const [
        resumeResult,
        recommendationsResult
      ] = await Promise.allSettled([
        api.get("/resume/me"),

        getRecommendedInternships({
          page: 1,
          limit: DASHBOARD_LIMIT,
          indiaOnly: true
        })
      ]);

      if (!active) return;

      const resumeResponse =
        resumeResult.status === "fulfilled"
          ? resumeResult.value.data
          : null;

      const resumeLoaded =
        resumeResponse?.success === true;

      const resume = resumeLoaded
        ? resumeResponse.resume ?? null
        : null;

      const resumeError = resumeLoaded
        ? ""
        : resumeResult.status === "rejected"
          ? resumeResult.reason?.response
              ?.data?.message ||
            "Unable to load your resume information."
          : "The resume API returned an unexpected response.";

      const recommendationResponse =
        recommendationsResult.status ===
        "fulfilled"
          ? recommendationsResult.value
          : null;

      const recommendationsLoaded =
        recommendationResponse?.success ===
          true &&
        Array.isArray(
          recommendationResponse.internships
        ) &&
        Array.isArray(
          recommendationResponse.resumeSkills
        );

      const recommendationStatus =
        recommendationsResult.status ===
        "rejected"
          ? recommendationsResult.reason
              ?.response?.status ?? null
          : null;

      const recommendationError =
        recommendationsLoaded ||
        [404, 409, 422].includes(
          recommendationStatus
        )
          ? ""
          : recommendationsResult.status ===
              "rejected"
            ? recommendationsResult.reason
                ?.response?.data?.message ||
              "Unable to load internship recommendations."
            : "The recommendations API returned an unexpected response.";

      setData({
        loading: false,

        resumeLoaded,
        resume,
        resumeError,

        recommendationsLoaded,

        recommendations: recommendationsLoaded
          ? recommendationResponse.internships.slice(
              0,
              DASHBOARD_LIMIT
            )
          : [],

        recommendationTotal:
          recommendationsLoaded &&
          Number.isFinite(
            recommendationResponse.pagination
              ?.total
          )
            ? recommendationResponse.pagination
                .total
            : null,

        resumeSkills: recommendationsLoaded
          ? recommendationResponse.resumeSkills
          : [],

        rankingLimited:
          recommendationsLoaded &&
          Boolean(
            recommendationResponse.rankingLimited
          ),

        recommendationError,
        recommendationStatus
      });
    };

    loadDashboard();

    return () => {
      active = false;
    };
  }, [refreshKey]);

  const retryLoading = () => {
    setData((previous) => ({
      ...previous,
      loading: true
    }));

    setRefreshKey((n) => n + 1);
  };

  const name = String(user?.name || "")
    .trim()
    .split(/\s+/)[0];

  const resumeStatus = getResumeStatus(
    data.resumeLoaded,
    data.resume
  );

  const resumeReady =
    data.resume?.parsingStatus ===
    "completed";

  const isMissingResume =
    data.resumeLoaded && !data.resume;

  const needsReadableResume =
    data.resumeLoaded &&
    data.resume &&
    !resumeReady;

  const recommendationUnavailable =
    !data.recommendationsLoaded &&
    !data.recommendationError;

  return (
    <div className="home-dashboard">
      <header className="home-header">
        <div>
          <span className="home-eyebrow">
            YOUR OVERVIEW
          </span>

          <h1>
            {name
              ? `Welcome back, ${name}`
              : "Your dashboard"}
          </h1>

          <p>
            Review your resume and explore internships
            based on detected technical skills—not
            predicted hiring outcomes.
          </p>
        </div>

        <div className="home-header-actions">
          <Link
            to="/resume"
            className="home-button home-button-secondary"
          >
            <FileText
              size={17}
              aria-hidden="true"
            />

            {data.resume
              ? "Update resume"
              : "Upload resume"}
          </Link>

          <Link
            to="/internships"
            className="home-button home-button-primary"
          >
            Find internships

            <ArrowRight
              size={17}
              aria-hidden="true"
            />
          </Link>
        </div>
      </header>

      <section
        className="home-metrics"
        aria-label="Your current overview"
      >
        <Metric
          icon={BriefcaseBusiness}
          label="Ranked opportunities"
          value={
            data.loading
              ? "—"
              : data.recommendationTotal ?? "—"
          }
          description="Matches within the current imported candidate set"
        />

        <Metric
          icon={SearchCheck}
          label="Detected technical skills"
          value={
            data.loading
              ? "—"
              : data.recommendationsLoaded
                ? data.resumeSkills.length
                : "—"
          }
          description="Skill keywords found in your latest resume"
        />

        <Metric
          icon={FileText}
          label="Resume status"
          value={
            data.loading
              ? "Checking"
              : resumeStatus
          }
          description="Based on your latest uploaded resume"
        />
      </section>

      <div className="home-layout">
        <section
          className="home-panel home-recommendations"
          aria-labelledby="home-recommendations-title"
        >
          <div className="home-panel-heading">
            <div>
              <span className="home-kicker">
                LIVE DATABASE RESULTS
              </span>

              <h2 id="home-recommendations-title">
                Recommended internships
              </h2>

              <p>
                Ranked using detected resume-to-job
                skill keywords.
              </p>
            </div>

            <Link
              to="/internships"
              className="home-inline-link"
            >
              View all

              <ArrowRight
                size={16}
                aria-hidden="true"
              />
            </Link>
          </div>

          {data.loading ? (
            <div
              className="home-message"
              role="status"
            >
              <RefreshCw
                size={20}
                aria-hidden="true"
              />

              Loading your resume and
              recommendations…
            </div>
          ) : data.recommendationError ? (
            <div
              className="home-message home-message-error"
              role="alert"
            >
              <CircleAlert
                size={20}
                aria-hidden="true"
              />

              <div>
                <strong>
                  Recommendations unavailable
                </strong>

                <p>
                  {data.recommendationError}
                </p>

                <button
                  type="button"
                  onClick={retryLoading}
                >
                  Try again
                </button>
              </div>
            </div>
          ) : recommendationUnavailable ? (
            <div className="home-message">
              <FileText
                size={20}
                aria-hidden="true"
              />

              <div>
                <strong>
                  {isMissingResume
                    ? "Upload your resume to get started"
                    : needsReadableResume
                      ? "A readable resume is required"
                      : data.recommendationStatus ===
                          422
                        ? "No supported skills detected"
                        : "Recommendations are not available yet"}
                </strong>

                <p>
                  {isMissingResume
                    ? "Recommendations are generated after a resume is uploaded and parsed."
                    : needsReadableResume
                      ? "Your latest resume has not completed text extraction. Try a text-based PDF or DOCX."
                      : data.recommendationStatus ===
                          422
                        ? "Add accurate technical skills to your resume and upload an updated version."
                        : "Check your latest resume and try again."}
                </p>

                <Link
                  to="/resume"
                  className="home-inline-link"
                >
                  Go to resume upload

                  <ArrowRight
                    size={16}
                    aria-hidden="true"
                  />
                </Link>
              </div>
            </div>
          ) : data.recommendations.length ===
            0 ? (
            <div className="home-message">
              <BriefcaseBusiness
                size={20}
                aria-hidden="true"
              />

              <div>
                <strong>
                  No matching internships in the
                  current results
                </strong>

                <p>
                  No imported listings matched the
                  skills detected in your resume under
                  the current India-based search.
                </p>

                <Link
                  to="/internships"
                  className="home-inline-link"
                >
                  Open internship search

                  <ArrowRight
                    size={16}
                    aria-hidden="true"
                  />
                </Link>
              </div>
            </div>
          ) : (
            <div className="home-jobs">
              {data.recommendations.map(
                (internship) => (
                  <JobCard
                    key={internship._id}
                    internship={internship}
                  />
                )
              )}
            </div>
          )}

          {data.recommendationsLoaded &&
            data.recommendations.length >
              0 && (
              <p className="home-panel-note">
                Showing{" "}
                {data.recommendations.length} of{" "}
                {data.recommendationTotal ??
                  "an unknown number of"}{" "}
                ranked results. Scores describe
                keyword overlap, not selection
                probability.
                {data.rankingLimited &&
                  " Ranking was limited to a subset of imported jobs."}
              </p>
            )}
        </section>

        <div className="home-side">
          <section
            className="home-panel home-resume"
            aria-labelledby="home-resume-title"
          >
            <div className="home-panel-heading">
              <div>
                <span className="home-kicker">
                  LATEST DOCUMENT
                </span>

                <h2 id="home-resume-title">
                  Your resume
                </h2>
              </div>

              {resumeReady && (
                <CheckCircle2
                  className="home-success-icon"
                  size={21}
                  aria-label="Text extracted"
                />
              )}
            </div>

            {data.loading ? (
              <p
                className="home-muted"
                role="status"
              >
                Checking your resume…
              </p>
            ) : data.resumeError ? (
              <div
                className="home-small-error"
                role="alert"
              >
                <CircleAlert
                  size={18}
                  aria-hidden="true"
                />

                <span>
                  {data.resumeError}
                </span>
              </div>
            ) : data.resume ? (
              <>
                <p className="home-file-name">
                  {data.resume.originalName}
                </p>

                <dl className="home-resume-meta">
                  <div>
                    <dt>Status</dt>
                    <dd>{resumeStatus}</dd>
                  </div>

                  <div>
                    <dt>Uploaded</dt>
                    <dd>
                      {formatDate(
                        data.resume.uploadedAt
                      )}
                    </dd>
                  </div>

                  {Number.isFinite(
                    data.resume.pageCount
                  ) && (
                    <div>
                      <dt>Pages</dt>
                      <dd>
                        {data.resume.pageCount}
                      </dd>
                    </div>
                  )}
                </dl>

                {!resumeReady && (
                  <p className="home-resume-warning">
                    A readable document is needed to
                    generate recommendations.
                  </p>
                )}
              </>
            ) : (
              <p className="home-muted">
                No resume has been uploaded to this
                account.
              </p>
            )}

            <Link
              to="/resume"
              className="home-inline-link"
            >
              {data.resume
                ? "Manage resume"
                : "Upload resume"}

              <ArrowRight
                size={16}
                aria-hidden="true"
              />
            </Link>
          </section>

          <section
            className="home-panel home-skills"
            aria-labelledby="home-skills-title"
          >
            <div className="home-panel-heading">
              <div>
                <span className="home-kicker">
                  RESUME KEYWORDS
                </span>

                <h2 id="home-skills-title">
                  Detected skills
                </h2>
              </div>
            </div>

            {data.loading ? (
              <p
                className="home-muted"
                role="status"
              >
                Checking detected skills…
              </p>
            ) : data.resumeSkills.length >
              0 ? (
              <div className="home-skill-list">
                {data.resumeSkills.map(
                  (skill) => (
                    <span key={skill}>
                      {skill}
                    </span>
                  )
                )}
              </div>
            ) : (
              <p className="home-muted">
                {data.recommendationStatus ===
                422
                  ? "No supported technical skill keywords were detected."
                  : "Skills will appear here when resume recommendations are available."}
              </p>
            )}

            <p className="home-panel-note">
              Keyword detection is not a verified
              assessment of skill proficiency.
            </p>
          </section>

          <section
            className="home-panel home-privacy"
            aria-labelledby="home-matching-title"
          >
            <ShieldCheck
              size={22}
              aria-hidden="true"
            />

            <h2 id="home-matching-title">
              How recommendations work
            </h2>

            <p>
              InternMatch identifies supported skill
              keywords in your resume and active
              imported listings, then ranks jobs by
              overlap. Results may be incomplete and
              do not guarantee eligibility or
              selection.
            </p>

            <Link
              to="/internships"
              className="home-inline-link"
            >
              Explore matches

              <ArrowRight
                size={16}
                aria-hidden="true"
              />
            </Link>
          </section>
        </div>
      </div>
    </div>
  );
}
