
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState
} from "react";

import {
  AlertCircle,
  Bookmark,
  BookmarkCheck,
  BriefcaseBusiness,
  ExternalLink,
  MapPin,
  RefreshCw,
  Search,
  SlidersHorizontal,
  Sparkles,
  TrendingUp,
  X
} from "lucide-react";

import {
  Link,
  useSearchParams
} from "react-router-dom";

import InternshipCard from "../components/internships/InternshipCard";
import useSavedInternships from "../hooks/useSavedInternships";

import {
  getInternshipById,
  getRecommendedInternships
} from "../services/internshipService";

import {
  getSavedInternships
} from "../services/trackerService";

import "../styles/internships.css";

const PAGE_SIZE = 10;

const INITIAL_FILTERS = {
  location: "",
  workMode: "",
  days: ""
};

const EMPTY_PAGINATION = {
  page: 1,
  limit: PAGE_SIZE,
  total: 0,
  totalPages: 0
};

function safeLink(value) {
  try {
    const url = new URL(value);

    return url.protocol === "https:"
      ? url.href
      : null;
  } catch {
    return null;
  }
}

function formatStipend(amount, currency) {
  if (
    amount == null ||
    !Number.isFinite(Number(amount))
  ) {
    return "Not disclosed";
  }

  const value = Number(amount).toLocaleString("en-IN");

  return currency
    ? `${currency} ${value} (period unspecified)`
    : `${value} (currency/period unspecified)`;
}

// ======================================================
// INTERNSHIP DETAILS MODAL
// ======================================================

function InternshipDetailsModal({
  internship,
  loading,
  error,
  isSaved,
  saving,
  onSave,
  onClose
}) {
  const closeRef = useRef(null);

  useEffect(() => {
    const previousFocus = document.activeElement;

    closeRef.current?.focus();

    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        onClose();
        return;
      }

      if (event.key !== "Tab") return;

      const dialog = closeRef.current?.closest(
        '[role="dialog"]'
      );

      const focusable = Array.from(
        dialog?.querySelectorAll(
          'button:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])'
        ) || []
      );

      if (!focusable.length) return;

      const first = focusable[0];
      const last = focusable[focusable.length - 1];

      if (
        event.shiftKey &&
        document.activeElement === first
      ) {
        event.preventDefault();
        last.focus();
      } else if (
        !event.shiftKey &&
        document.activeElement === last
      ) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener(
      "keydown",
      handleKeyDown
    );

    return () => {
      document.removeEventListener(
        "keydown",
        handleKeyDown
      );

      previousFocus?.focus?.();
    };
  }, [onClose]);

  const url = safeLink(
    internship.applicationUrl
  );

  const matchedSkills = Array.isArray(
    internship.matchedSkills
  )
    ? internship.matchedSkills
    : [];

  const missingSkills = Array.isArray(
    internship.missingSkills
  )
    ? internship.missingSkills
    : [];

  const hasScore = Number.isFinite(
    internship.relevanceScore
  );

  return (
    <div
      className="live-detail-overlay"
      onMouseDown={(event) => {
        if (
          event.target === event.currentTarget
        ) {
          onClose();
        }
      }}
    >
      <section
        className="live-detail-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="live-detail-title"
        aria-describedby="live-detail-notice"
      >
        <div className="live-detail-heading">
          <div>
            <span className="analysis-eyebrow">
              INTERNMATCH AI / JOB DETAILS
            </span>

            <h2 id="live-detail-title">
              {internship.title}
            </h2>

            <p>{internship.company}</p>
          </div>

          <button
            ref={closeRef}
            type="button"
            className="live-icon-button"
            onClick={onClose}
            aria-label="Close internship details"
          >
            <X size={20} />
          </button>
        </div>

        <div className="live-detail-meta">
          <span>
            <MapPin size={16} />
            {internship.location ||
              "Location not specified"}
          </span>

          <span>
            {internship.workMode &&
            internship.workMode !== "unspecified"
              ? internship.workMode
              : "Work mode not specified"}
          </span>

          <span>
            Stipend:{" "}
            {formatStipend(
              internship.stipend,
              internship.stipendCurrency
            )}
          </span>
        </div>

        {internship.isActive === false && (
          <p className="live-ranking-notice">
            This listing is no longer marked active
            in the internship database.
          </p>
        )}

        {hasScore && (
          <div className="resume-match-summary">
            <div className="resume-match-summary-header">
              <Sparkles size={19} />

              <div>
                <strong>
                  {internship.relevanceScore}%
                  {" "}Skill Relevance
                </strong>

                <p>
                  Based on detected resume and job
                  skill keywords—not hiring probability.
                </p>
              </div>
            </div>

            <div className="resume-match-progress">
              <div
                style={{
                  width: `${Math.max(
                    0,
                    Math.min(
                      100,
                      internship.relevanceScore
                    )
                  )}%`
                }}
              />
            </div>
          </div>
        )}

        {matchedSkills.length > 0 && (
          <div className="resume-skills-section">
            <h3>Matching Skills</h3>

            <div className="internship-skills">
              {matchedSkills.map((skill) => (
                <span
                  key={skill}
                  className="skill-matched"
                >
                  {skill}
                </span>
              ))}
            </div>
          </div>
        )}

        {missingSkills.length > 0 && (
          <div className="resume-skills-section">
            <h3>
              Job Skills Not Detected in Your Resume
            </h3>

            <div className="internship-skills">
              {missingSkills.map((skill) => (
                <span
                  key={skill}
                  className="skill-missing"
                >
                  {skill}
                </span>
              ))}
            </div>

            <p className="live-detail-notice">
              Missing keywords do not necessarily mean
              you lack these skills.
            </p>
          </div>
        )}

        <div className="resume-skills-section">
          <h3>Internship Description</h3>

          {loading ? (
            <p role="status">
              Loading full job description...
            </p>
          ) : error ? (
            <p role="alert">{error}</p>
          ) : (
            <div className="live-detail-description">
              {internship.description ||
                "A full description is not available."}
            </div>
          )}
        </div>

        <div className="live-detail-actions">
          <button
            type="button"
            className="replace-file-button"
            disabled={saving}
            onClick={() =>
              onSave(String(internship._id))
            }
          >
            {isSaved ? (
              <BookmarkCheck size={17} />
            ) : (
              <Bookmark size={17} />
            )}

            {isSaved
              ? "Remove from Saved"
              : "Save Internship"}
          </button>

          {url && (
            <a
              href={url}
              target="_blank"
              rel="noopener noreferrer"
              className="primary-button"
            >
              Official Application
              <ExternalLink size={16} />
            </a>
          )}
        </div>

        <p
          id="live-detail-notice"
          className="live-detail-notice"
        >
          Opening an employer application page does
          not automatically submit an application.
        </p>
      </section>
    </div>
  );
}

// ======================================================
// GLOBAL SEARCH INTEGRATION
// ======================================================

// The URL query is used as the source for
// searches initiated from the topbar.
//
// Using a keyed component ensures searches
// also update on browser back/forward and
// page refresh without overwriting local typing.

export default function Internships() {
  const [
    searchParams,
    setSearchParams
  ] = useSearchParams();

  const initialSearch = (
    searchParams.get("search") || ""
  )
    .trim()
    .slice(0, 100);

  return (
    <InternshipBrowser
      key={initialSearch}
      initialSearch={initialSearch}
      clearUrlSearch={() =>
        setSearchParams(
          {},
          { replace: true }
        )
      }
    />
  );
}

// ======================================================
// MAIN INTERNSHIP PAGE
// ======================================================

function InternshipBrowser({
  initialSearch,
  clearUrlSearch
}) {
  const [search, setSearch] =
    useState(initialSearch);

  const [debouncedSearch, setDebouncedSearch] =
    useState(initialSearch);

  const [filters, setFilters] =
    useState(INITIAL_FILTERS);

  const [page, setPage] =
    useState(1);

  const [sortBy, setSortBy] =
    useState("relevance");

  const [internships, setInternships] =
    useState([]);

  const [resumeSkills, setResumeSkills] =
    useState([]);

  const [rankingLimited, setRankingLimited] =
    useState(false);

  const [pagination, setPagination] =
    useState(EMPTY_PAGINATION);

  const [loading, setLoading] =
    useState(true);

  const [error, setError] =
    useState("");

  const [errorCode, setErrorCode] =
    useState(null);

  const [refreshKey, setRefreshKey] =
    useState(0);

  const {
    savedIds,
    savedSet,
    loadingSaved,
    savedError,
    clearSavedError,
    pendingIds,
    toggleSave: persistBookmark
  } = useSavedInternships();

  const [showSavedOnly, setShowSavedOnly] =
    useState(false);

  const [savedInternships, setSavedInternships] =
    useState([]);

  const [savedLoading, setSavedLoading] =
    useState(false);

  const [savedListError, setSavedListError] =
    useState("");

  const [savedPagination, setSavedPagination] =
    useState(EMPTY_PAGINATION);

  const [savedRefresh, setSavedRefresh] =
    useState(0);

  const [selectedInternship, setSelectedInternship] =
    useState(null);

  const [detailLoading, setDetailLoading] =
    useState(false);

  const [detailError, setDetailError] =
    useState("");

  const [showFilters, setShowFilters] =
    useState(false);

  const detailRequestRef = useRef(0);

  // ----------------------------------------------------
  // SEARCH DEBOUNCE
  // ----------------------------------------------------

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(
        search.trim()
      );
    }, 350);

    return () => clearTimeout(timer);
  }, [search]);

  // ----------------------------------------------------
  // LOAD RECOMMENDATIONS
  // ----------------------------------------------------

  useEffect(() => {
    let active = true;

    async function loadRecommendations() {
      setLoading(true);
      setError("");
      setErrorCode(null);

      try {
        const result =
          await getRecommendedInternships({
            page,
            limit: PAGE_SIZE,
            indiaOnly: true,

            ...(debouncedSearch && {
              search: debouncedSearch
            }),

            ...(filters.location && {
              location: filters.location
            }),

            ...(filters.workMode && {
              workMode: filters.workMode
            }),

            ...(filters.days && {
              days: Number(filters.days)
            })
          });

        if (!active) return;

        setInternships(
          Array.isArray(result.internships)
            ? result.internships
            : []
        );

        setResumeSkills(
          Array.isArray(result.resumeSkills)
            ? result.resumeSkills
            : []
        );

        setRankingLimited(
          Boolean(result.rankingLimited)
        );

        setPagination(
          result.pagination ||
            EMPTY_PAGINATION
        );
      } catch (err) {
        if (!active) return;

        setInternships([]);
        setResumeSkills([]);
        setRankingLimited(false);
        setPagination(EMPTY_PAGINATION);

        const status =
          err.response?.status;

        setErrorCode(status || null);

        setError(
          status === 401
            ? "Your session has expired. Please sign in again."
            : [404, 409, 422].includes(status)
              ? err.response?.data?.message ||
                "Upload a readable resume to get recommendations."
              : err.response?.data?.message ||
                "Unable to load recommendations."
        );
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    loadRecommendations();

    return () => {
      active = false;
    };
  }, [
    page,
    debouncedSearch,
    filters.location,
    filters.workMode,
    filters.days,
    refreshKey
  ]);

  // ----------------------------------------------------
  // LOAD SAVED INTERNSHIPS
  // ----------------------------------------------------

  useEffect(() => {
    if (!showSavedOnly) return;

    let active = true;

    async function loadSaved() {
      setSavedLoading(true);
      setSavedListError("");

      try {
        const result =
          await getSavedInternships({
            page,
            limit: PAGE_SIZE,
            search: debouncedSearch,
            location: filters.location,
            workMode: filters.workMode,
            days: filters.days,

            sort:
              sortBy === "company"
                ? "company"
                : "recent"
          });

        if (!active) return;

        setSavedInternships(
          Array.isArray(result.internships)
            ? result.internships
            : []
        );

        const next =
          result.pagination ||
          EMPTY_PAGINATION;

        setSavedPagination(next);

        if (
          page > 1 &&
          next.totalPages < page
        ) {
          setPage(
            Math.max(
              1,
              next.totalPages
            )
          );
        }
      } catch (err) {
        if (!active) return;

        setSavedInternships([]);

        setSavedListError(
          err.response?.data?.message ||
            "Unable to load saved internships."
        );
      } finally {
        if (active) {
          setSavedLoading(false);
        }
      }
    }

    loadSaved();

    return () => {
      active = false;
    };
  }, [
    showSavedOnly,
    page,
    debouncedSearch,
    filters.location,
    filters.workMode,
    filters.days,
    sortBy,
    savedRefresh
  ]);

  // ----------------------------------------------------
  // DISPLAYED RESULTS
  // ----------------------------------------------------

  const displayedInternships = useMemo(() => {
    if (showSavedOnly) {
      return savedInternships.filter(
        (item) =>
          savedSet.has(
            String(item._id)
          )
      );
    }

    const results = [...internships];

    if (sortBy === "company") {
      results.sort((a, b) =>
        String(a.company).localeCompare(
          String(b.company)
        )
      );
    }

    return results;
  }, [
    showSavedOnly,
    savedInternships,
    savedSet,
    internships,
    sortBy
  ]);

  const total = showSavedOnly
    ? savedPagination.total
    : pagination.total || 0;

  const totalPages = showSavedOnly
    ? savedPagination.totalPages
    : pagination.totalPages || 0;

  const isLoading = showSavedOnly
    ? savedLoading || loadingSaved
    : loading;

  const highRelevanceCount = showSavedOnly
    ? null
    : displayedInternships.filter(
        (item) =>
          Number.isFinite(
            item.relevanceScore
          ) &&
          item.relevanceScore >= 70
      ).length;

  // ----------------------------------------------------
  // FILTER HANDLERS
  // ----------------------------------------------------

  function setFilter(key, value) {
    setFilters((previous) => ({
      ...previous,
      [key]: value
    }));

    setPage(1);
  }

  function clearFilters() {
    setSearch("");
    setDebouncedSearch("");
    setFilters(INITIAL_FILTERS);
    setPage(1);

    if (initialSearch) {
      clearUrlSearch();
    }
  }

  // ----------------------------------------------------
  // SAVED INTERNSHIPS
  // ----------------------------------------------------

  async function toggleSave(id) {
    if (loadingSaved) return;

    const updated =
      await persistBookmark(
        String(id)
      );

    if (updated && showSavedOnly) {
      setSavedRefresh(
        (value) => value + 1
      );
    }
  }

  // ----------------------------------------------------
  // DETAILS MODAL
  // ----------------------------------------------------

  const closeDetails = useCallback(() => {
    detailRequestRef.current += 1;

    setSelectedInternship(null);
    setDetailLoading(false);
    setDetailError("");
  }, []);

  async function showDetails(internship) {
    const requestId =
      ++detailRequestRef.current;

    setSelectedInternship(internship);
    setDetailError("");

    if (internship.isActive === false) {
      setDetailLoading(false);
      return;
    }

    setDetailLoading(true);

    try {
      const full =
        await getInternshipById(
          internship._id
        );

      if (
        detailRequestRef.current !==
        requestId
      ) {
        return;
      }

      setSelectedInternship({
        ...full,
        relevanceScore:
          internship.relevanceScore,
        matchedSkills:
          internship.matchedSkills,
        missingSkills:
          internship.missingSkills,
        jobSkillsDetected:
          internship.jobSkillsDetected
      });
    } catch (err) {
      if (
        detailRequestRef.current !==
        requestId
      ) {
        return;
      }

      setDetailError(
        err.response?.data?.message ||
          "Unable to load the full internship description."
      );
    } finally {
      if (
        detailRequestRef.current ===
        requestId
      ) {
        setDetailLoading(false);
      }
    }
  }

  const hasActiveFilters =
    Boolean(search.trim()) ||
    Object.entries(filters).some(
      ([key, value]) =>
        value !== INITIAL_FILTERS[key]
    );

  // ====================================================
  // PAGE UI
  // ====================================================

  return (
    <div className="internships-page">
      <div className="internships-header">
        <div>
          <span className="analysis-eyebrow">
            INTERNMATCH AI / RECOMMENDATIONS
          </span>

          <h1>
            Internships Matched to Your Resume
          </h1>

          <p>
            Explore internships ranked by technical
            skills detected in your uploaded resume.
          </p>
        </div>

        <div className="internships-header-icon">
          <BriefcaseBusiness size={30} />
        </div>
      </div>

      {/* STATISTICS */}

      <div className="internship-stat-grid">
        <div className="internship-stat-card">
          <div className="stat-icon blue">
            <BriefcaseBusiness size={20} />
          </div>

          <div>
            <span>
              Relevant Opportunities
            </span>

            <strong>{total}</strong>
          </div>
        </div>

        <div className="internship-stat-card">
          <div className="stat-icon green">
            <TrendingUp size={20} />
          </div>

          <div>
            <span>
              High Relevance (Current Page)
            </span>

            <strong>
              {highRelevanceCount ?? "—"}
            </strong>
          </div>
        </div>

        <div className="internship-stat-card">
          <div className="stat-icon blue">
            <Bookmark size={20} />
          </div>

          <div>
            <span>Saved Internships</span>

            <strong>
              {loadingSaved
                ? "—"
                : savedIds.length}
            </strong>
          </div>
        </div>
      </div>

      {/* RESUME SKILLS */}

      {resumeSkills.length > 0 && (
        <div className="resume-skills-overview">
          <div className="resume-skills-overview-heading">
            <Sparkles size={18} />

            <strong>
              Skills Detected in Your Resume
            </strong>
          </div>

          <div className="internship-skills">
            {resumeSkills.map((skill) => (
              <span key={skill}>
                {skill}
              </span>
            ))}
          </div>
        </div>
      )}

      {rankingLimited &&
        !showSavedOnly && (
          <p className="live-ranking-notice">
            Results were ranked from a limited set
            of imported internship candidates.
          </p>
        )}

      {savedError && (
        <div
          className="live-ranking-notice"
          role="alert"
        >
          {savedError}

          <button
            type="button"
            onClick={clearSavedError}
          >
            Dismiss
          </button>
        </div>
      )}

      {/* SEARCH */}

      <div className="internship-search-section">
        <div className="internship-search-box">
          <Search size={19} />

          <input
            type="search"
            aria-label="Search internships"
            placeholder="Search role, company or skills..."
            value={search}
            maxLength={100}
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(1);
            }}
          />

          {search && (
            <button
              type="button"
              aria-label="Clear search"
              onClick={() => {
                setSearch("");
                setDebouncedSearch("");
                setPage(1);

                if (initialSearch) {
                  clearUrlSearch();
                }
              }}
            >
              <X size={15} />
            </button>
          )}
        </div>

        <button
          type="button"
          className="mobile-filter-toggle"
          aria-expanded={showFilters}
          aria-controls="internship-filters"
          onClick={() =>
            setShowFilters(
              (previous) => !previous
            )
          }
        >
          <SlidersHorizontal size={17} />
          Filters
        </button>
      </div>

      {/* FILTERS + RESULTS */}

      <div className="internship-content-layout">
        <div
          id="internship-filters"
          className={`internship-sidebar ${
            showFilters ? "show" : ""
          }`}
        >
          <div className="live-filter-panel">
            <h3>
              <SlidersHorizontal size={18} />
              Filter Opportunities
            </h3>

            <label htmlFor="filter-location">
              Location
            </label>

            <input
              id="filter-location"
              type="text"
              value={filters.location}
              placeholder="e.g. Hyderabad"
              onChange={(event) =>
                setFilter(
                  "location",
                  event.target.value
                )
              }
            />

            <label htmlFor="filter-mode">
              Work Mode
            </label>

            <select
              id="filter-mode"
              value={filters.workMode}
              onChange={(event) =>
                setFilter(
                  "workMode",
                  event.target.value
                )
              }
            >
              <option value="">
                All work modes
              </option>

              <option value="remote">
                Remote
              </option>

              <option value="hybrid">
                Hybrid
              </option>

              <option value="onsite">
                Onsite
              </option>
            </select>

            <label htmlFor="filter-date">
              Date Published
            </label>

            <select
              id="filter-date"
              value={filters.days}
              onChange={(event) =>
                setFilter(
                  "days",
                  event.target.value
                )
              }
            >
              <option value="">
                Any date
              </option>

              <option value="7">
                Last 7 days
              </option>

              <option value="14">
                Last 14 days
              </option>

              <option value="30">
                Last 30 days
              </option>
            </select>

            <button
              type="button"
              className="live-clear-button"
              onClick={clearFilters}
            >
              Clear Filters
            </button>

            <p>
              Scores represent detected skill overlap,
              not hiring probability.
            </p>
          </div>
        </div>

        {/* RESULTS */}

        <main className="internship-results">
          <div className="internship-results-header">
            <div>
              <h2>
                {showSavedOnly
                  ? "Saved Internships"
                  : "Recommended Internships"}
              </h2>

              <p aria-live="polite">
                {isLoading
                  ? "Loading opportunities..."
                  : `Showing ${displayedInternships.length} of ${total} opportunities`}
              </p>
            </div>

            <div className="internship-results-actions">
              <button
                type="button"
                className={`saved-toggle ${
                  showSavedOnly ? "active" : ""
                }`}
                aria-pressed={showSavedOnly}
                onClick={() => {
                  setShowSavedOnly(
                    (previous) => !previous
                  );

                  setPage(1);
                }}
              >
                <Bookmark size={15} />

                {showSavedOnly
                  ? "Show All"
                  : `Saved (${savedIds.length})`}
              </button>

              <select
                aria-label="Sort internships"
                value={sortBy}
                onChange={(event) =>
                  setSortBy(
                    event.target.value
                  )
                }
              >
                <option value="relevance">
                  {showSavedOnly
                    ? "Recently Saved"
                    : "Best Resume Match"}
                </option>

                <option value="company">
                  Company A-Z
                </option>
              </select>
            </div>
          </div>

          {hasActiveFilters && (
            <div className="active-filter-row">
              <span>
                Filters applied
              </span>

              <button
                type="button"
                onClick={clearFilters}
              >
                Clear all
              </button>
            </div>
          )}

          {/* SAVED LIST ERROR */}

          {showSavedOnly &&
            savedListError && (
              <p
                className="live-ranking-notice"
                role="alert"
              >
                {savedListError}
              </p>
            )}

          {/* RECOMMENDATION ERROR */}

          {!showSavedOnly && error && (
            <div
              className="internship-empty-state"
              role="alert"
            >
              <AlertCircle size={28} />

              <h3>
                Unable to Load Recommendations
              </h3>

              <p>{error}</p>

              {[404, 409, 422].includes(
                errorCode
              ) && (
                <Link
                  to="/resume"
                  className="primary-button"
                >
                  Upload Resume
                </Link>
              )}

              <button
                type="button"
                onClick={() =>
                  setRefreshKey(
                    (value) => value + 1
                  )
                }
              >
                <RefreshCw size={16} />
                Try Again
              </button>
            </div>
          )}

          {/* INTERNSHIP RESULTS */}

          {isLoading ? (
            <div
              className="internship-empty-state"
              role="status"
            >
              <RefreshCw size={28} />

              <h3>
                Loading Internships...
              </h3>

              <p>
                Retrieving your current results.
              </p>
            </div>
          ) : (!showSavedOnly && error) ||
            (showSavedOnly && savedListError) ? null
            : displayedInternships.length > 0 ? (
              <div className="internship-list-grid">
                {displayedInternships.map(
                  (internship) => (
                    <InternshipCard
                      key={internship._id}
                      internship={internship}
                      isSaved={savedSet.has(
                        String(internship._id)
                      )}
                      saving={
                        loadingSaved ||
                        pendingIds.includes(
                          String(internship._id)
                        )
                      }
                      onSave={toggleSave}
                      onView={showDetails}
                    />
                  )
                )}
              </div>
            ) : (
              <div className="internship-empty-state">
                <Search size={28} />

                <h3>
                  No Matching Internships Found
                </h3>

                <p>
                  {showSavedOnly
                    ? "No saved internships match your current filters."
                    : "No imported internships matched the detected skills in your resume."}
                </p>

                <button
                  type="button"
                  onClick={clearFilters}
                >
                  Clear Filters
                </button>
              </div>
            )}

          {/* PAGINATION */}

          {!isLoading &&
            !(error && !showSavedOnly) &&
            !(savedListError && showSavedOnly) &&
            totalPages > 1 && (
              <div className="live-pagination">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() =>
                    setPage(
                      (value) =>
                        Math.max(1, value - 1)
                    )
                  }
                >
                  Previous
                </button>

                <span>
                  Page {page} of {totalPages}
                </span>

                <button
                  type="button"
                  disabled={page >= totalPages}
                  onClick={() =>
                    setPage(
                      (value) => value + 1
                    )
                  }
                >
                  Next
                </button>
              </div>
            )}
        </main>
      </div>

      {/* DETAIL MODAL */}

      {selectedInternship && (
        <InternshipDetailsModal
          internship={selectedInternship}
          loading={detailLoading}
          error={detailError}
          isSaved={savedSet.has(
            String(selectedInternship._id)
          )}
          saving={
            loadingSaved ||
            pendingIds.includes(
              String(selectedInternship._id)
            )
          }
          onSave={toggleSave}
          onClose={closeDetails}
        />
      )}
    </div>
  );
}
