
import {
  useCallback,
  useEffect,
  useRef,
  useState
} from "react";

import {
  AlertCircle,
  Bookmark,
  ExternalLink,
  RefreshCw,
  Search,
  X
} from "lucide-react";

import { Link } from "react-router-dom";

import InternshipCard from "../components/internships/InternshipCard";

import {
  getInternshipById
} from "../services/internshipService";

import {
  getSavedInternships,
  recordApplication
} from "../services/trackerService";

import useSavedInternships from "../hooks/useSavedInternships";

import "../styles/savedInternships.css";
import "../styles/applications.css";
import "../styles/tracker.css";

const LIMIT = 12;

const officialUrl = (value) => {
  try {
    const url = new URL(value);

    return url.protocol === "https:"
      ? url.href
      : null;
  } catch {
    return null;
  }
};

export default function SavedInternships() {
  const {
    savedError,
    clearSavedError,
    setBookmark,
    pendingIds,
    loadingSaved
  } = useSavedInternships();

  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] =
    useState("");

  const [page, setPage] = useState(1);

  const [data, setData] = useState({
    internships: [],
    pagination: {
      total: 0,
      totalPages: 0
    }
  });

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [refresh, setRefresh] = useState(0);

  const [selected, setSelected] =
    useState(null);

  const [detailsLoading, setDetailsLoading] =
    useState(false);

  const [detailsError, setDetailsError] =
    useState("");

  const [recording, setRecording] =
    useState(false);

  const detailRequest = useRef(0);
  const closeButtonRef = useRef(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search.trim());
    }, 300);

    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    let active = true;

    const loadSaved = async () => {
      setLoading(true);
      setError("");

      try {
        const response =
          await getSavedInternships({
            page,
            limit: LIMIT,
            search: debouncedSearch
          });

        if (!active) return;

        setData(response);

        if (
          page > 1 &&
          response.pagination?.totalPages < page
        ) {
          setPage(
            Math.max(
              1,
              response.pagination.totalPages
            )
          );
        }
      } catch (err) {
        if (active) {
          setError(
            err.response?.data?.message ||
              "Unable to load saved internships."
          );
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };

    loadSaved();

    return () => {
      active = false;
    };
  }, [
    page,
    debouncedSearch,
    refresh
  ]);

  const closeDetails = useCallback(() => {
    detailRequest.current += 1;

    setSelected(null);
    setDetailsError("");
    setDetailsLoading(false);
  }, []);

  useEffect(() => {
    if (!selected) return;

    const previousFocus =
      document.activeElement;

    closeButtonRef.current?.focus();

    const handleKey = (event) => {
      if (
        event.key === "Escape" &&
        !recording
      ) {
        closeDetails();
      }
    };

    document.addEventListener(
      "keydown",
      handleKey
    );

    return () => {
      document.removeEventListener(
        "keydown",
        handleKey
      );

      previousFocus?.focus?.();
    };
  }, [
    selected,
    recording,
    closeDetails
  ]);

  const showDetails = async (internship) => {
    const requestId =
      ++detailRequest.current;

    setSelected(internship);
    setDetailsError("");

    if (!internship.isActive) {
      setDetailsLoading(false);
      return;
    }

    setDetailsLoading(true);

    try {
      const full =
        await getInternshipById(
          internship._id
        );

      if (
        detailRequest.current ===
        requestId
      ) {
        setSelected(full);
      }
    } catch (err) {
      if (
        detailRequest.current ===
        requestId
      ) {
        setDetailsError(
          err.response?.data?.message ||
            "Full job description could not be loaded."
        );
      }
    } finally {
      if (
        detailRequest.current ===
        requestId
      ) {
        setDetailsLoading(false);
      }
    }
  };

  const removeSaved = async (id) => {
    clearSavedError();

    const updated =
      await setBookmark(
        String(id),
        false
      );

    if (!updated) return;

    closeDetails();

    setRefresh(
      (value) => value + 1
    );

    setNotice(
      "Internship removed from your saved list."
    );
  };

  const markApplied = async () => {
    if (!selected || recording) return;

    const confirmed = window.confirm(
      "Have you already submitted an application " +
      "on the employer's website? " +
      "InternMatch only records your confirmation " +
      "and does not apply on your behalf."
    );

    if (!confirmed) return;

    setRecording(true);
    setNotice("");

    try {
      await recordApplication(
        String(selected._id)
      );

      closeDetails();

      setNotice(
        "Your application was recorded. " +
        "Manage its status in My Applications."
      );
    } catch (err) {
      setNotice(
        err.response?.data?.message ||
          "Unable to record the application."
      );
    } finally {
      setRecording(false);
    }
  };

  const internships = Array.isArray(
    data.internships
  )
    ? data.internships
    : [];

  const pagination =
    data.pagination || {
      total: 0,
      totalPages: 0
    };

  const postingUrl = selected
    ? officialUrl(selected.applicationUrl)
    : null;

  return (
    <div className="saved-internships-page">
      <div className="saved-page-header">
        <div>
          <span className="analysis-eyebrow">
            INTERNMATCH AI / SAVED OPPORTUNITIES
          </span>

          <h1>Saved Internships</h1>

          <p>
            Internships saved to your account.
            Manage your opportunities and track
            applications you submit externally.
          </p>
        </div>

        <div className="saved-header-icon">
          <Bookmark size={26} />
        </div>
      </div>

      <div className="saved-summary-card">
        <div>
          <span>Matching saved opportunities</span>

          <strong>
            {loading
              ? "—"
              : pagination.total}
          </strong>
        </div>

        <div>
          <span>On this page</span>

          <strong>
            {loading
              ? "—"
              : internships.length}
          </strong>
        </div>
      </div>

      <div className="saved-search-box">
        <Search size={18} />

        <input
          type="search"
          aria-label="Search saved internships"
          placeholder="Search company or role..."
          value={search}
          onChange={(event) => {
            setSearch(event.target.value);
            setPage(1);
          }}
        />
      </div>

      {(error || savedError) && (
        <div
          className="tracker-alert"
          role="alert"
        >
          <AlertCircle size={18} />

          <span>
            {error || savedError}
          </span>

          <button
            type="button"
            onClick={() => {
              clearSavedError();

              setRefresh(
                (value) => value + 1
              );
            }}
          >
            Retry
          </button>
        </div>
      )}

      {notice && (
        <p
          className="tracker-note"
          role="status"
        >
          {notice}
        </p>
      )}

      {loading ? (
        <p
          className="tracker-note"
          role="status"
        >
          <RefreshCw size={16} />
          Loading your saved internships...
        </p>
      ) : error ? null : internships.length > 0 ? (
        <div className="saved-internship-grid">
          {internships.map((internship) => (
            <div
              key={internship._id}
              className="tracker-saved-item"
            >
              {!internship.isActive && (
                <p className="tracker-inactive">
                  This listing is no longer marked
                  active in the imported data.
                </p>
              )}

              <InternshipCard
                internship={internship}
                isSaved={true}
                onSave={removeSaved}
                onView={showDetails}
                saving={
                  loadingSaved ||
                  pendingIds.includes(
                    String(internship._id)
                  )
                }
              />
            </div>
          ))}
        </div>
      ) : (
        <div className="saved-empty-state">
          <Bookmark size={30} />

          <h2>
            {search
              ? "No matching saved internships"
              : "No internships saved yet"}
          </h2>

          <p>
            {search
              ? "Try searching for another company or role."
              : "Save genuine internship listings from Find Internships to see them here."}
          </p>

          <Link
            to="/internships"
            className="tracker-action-link"
          >
            Find Internships
          </Link>
        </div>
      )}

      {!loading &&
        !error &&
        pagination.totalPages > 1 && (
          <div className="tracker-pagination">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() =>
                setPage(
                  (current) =>
                    Math.max(1, current - 1)
                )
              }
            >
              Previous
            </button>

            <span>
              Page {page} of{" "}
              {pagination.totalPages}
            </span>

            <button
              type="button"
              disabled={
                page >= pagination.totalPages
              }
              onClick={() =>
                setPage(
                  (current) => current + 1
                )
              }
            >
              Next
            </button>
          </div>
        )}

      {selected && (
        <div
          className="application-modal-overlay"
          onMouseDown={(event) => {
            if (
              event.target === event.currentTarget &&
              !recording
            ) {
              closeDetails();
            }
          }}
        >
          <section
            className="application-details-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="saved-dialog-title"
          >
            <div className="application-modal-header">
              <div>
                <span className="analysis-eyebrow">
                  SAVED OPPORTUNITY
                </span>

                <h2 id="saved-dialog-title">
                  {selected.title}
                </h2>

                <p className="tracker-muted">
                  {selected.company}
                </p>
              </div>

              <button
                ref={closeButtonRef}
                type="button"
                onClick={closeDetails}
                disabled={recording}
                aria-label="Close details"
              >
                <X size={20} />
              </button>
            </div>

            <p className="tracker-note">
              {selected.location ||
                "Location not specified"}
            </p>

            {!selected.isActive && (
              <p className="tracker-inactive">
                This internship is not currently
                active in our database.
              </p>
            )}

            {detailsLoading ? (
              <p role="status">
                Loading description...
              </p>
            ) : detailsError ? (
              <p role="alert">
                {detailsError}
              </p>
            ) : (
              <p className="tracker-description">
                {selected.description ||
                  "Full description is unavailable for this listing."}
              </p>
            )}

            <div className="tracker-dialog-actions">
              {postingUrl && (
                <a
                  href={postingUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Official posting
                  <ExternalLink size={15} />
                </a>
              )}

              <button
                type="button"
                onClick={markApplied}
                disabled={recording}
              >
                {recording
                  ? "Recording..."
                  : "I've applied externally — Track it"}
              </button>
            </div>

            <p className="tracker-note">
              Only record an application after
              submitting it on the employer's
              website.
            </p>
          </section>
        </div>
      )}
    </div>
  );
}
