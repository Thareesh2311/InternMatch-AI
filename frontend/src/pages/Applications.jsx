
import {
  useCallback,
  useEffect,
  useState
} from "react";

import {
  AlertCircle,
  BriefcaseBusiness,
  ClipboardList,
  Filter,
  RefreshCw,
  Search
} from "lucide-react";

import { Link } from "react-router-dom";

import ApplicationCard from "../components/applications/ApplicationCard";
import ApplicationDetails from "../components/applications/ApplicationDetails";
import ApplicationStats from "../components/applications/ApplicationStats";

import {
  deleteApplication,
  getApplications,
  updateApplication
} from "../services/trackerService";

import "../styles/applications.css";
import "../styles/tracker.css";

const STATUSES = [
  "All",
  "Applied",
  "Shortlisted",
  "Interview",
  "Offered",
  "Rejected"
];

const EMPTY_DATA = {
  applications: [],
  pagination: {
    total: 0,
    totalPages: 0
  },
  stats: null
};

export default function Applications() {
  const [data, setData] =
    useState(EMPTY_DATA);

  const [loading, setLoading] =
    useState(true);

  const [error, setError] =
    useState("");

  const [notice, setNotice] =
    useState("");

  const [search, setSearch] =
    useState("");

  const [debouncedSearch, setDebouncedSearch] =
    useState("");

  const [statusFilter, setStatusFilter] =
    useState("All");

  const [sortBy, setSortBy] =
    useState("newest");

  const [page, setPage] =
    useState(1);

  const [refresh, setRefresh] =
    useState(0);

  const [selected, setSelected] =
    useState(null);

  const [busy, setBusy] =
    useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search.trim());
    }, 300);

    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    let active = true;

    const loadApplications = async () => {
      setLoading(true);
      setError("");

      try {
        const result = await getApplications({
          page,
          limit: 12,
          search: debouncedSearch,
          status:
            statusFilter === "All"
              ? ""
              : statusFilter,
          sort: sortBy
        });

        if (!active) return;

        setData(result);

        if (
          page > 1 &&
          result.pagination?.totalPages < page
        ) {
          setPage(
            Math.max(
              1,
              result.pagination.totalPages
            )
          );
        }
      } catch (err) {
        if (active) {
          setError(
            err.response?.data?.message ||
              "Unable to load applications."
          );
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };

    loadApplications();

    return () => {
      active = false;
    };
  }, [
    page,
    debouncedSearch,
    statusFilter,
    sortBy,
    refresh
  ]);

  const closeDetails = useCallback(() => {
    setSelected(null);
  }, []);

  const saveDetails = async (
    id,
    updates
  ) => {
    if (busy) return;

    setBusy(true);
    setNotice("");

    try {
      const updated =
        await updateApplication(
          id,
          updates
        );

      setSelected(updated);

      setNotice(
        "Application status and notes saved to your account."
      );

      setRefresh(
        (value) => value + 1
      );
    } catch (err) {
      setNotice(
        err.response?.data?.message ||
          "Unable to update application."
      );
    } finally {
      setBusy(false);
    }
  };

  const removeApplication = async (
    id
  ) => {
    if (busy) return;

    const confirmed = window.confirm(
      "Delete this application tracking record? " +
      "This action cannot be undone."
    );

    if (!confirmed) return;

    setBusy(true);
    setNotice("");

    try {
      await deleteApplication(id);

      setSelected(null);

      setNotice(
        "Application tracking record deleted."
      );

      setRefresh(
        (value) => value + 1
      );
    } catch (err) {
      setNotice(
        err.response?.data?.message ||
          "Unable to delete application."
      );
    } finally {
      setBusy(false);
    }
  };

  const clearFilters = () => {
    setSearch("");
    setDebouncedSearch("");
    setStatusFilter("All");
    setSortBy("newest");
    setPage(1);
  };

  const applications = Array.isArray(
    data.applications
  )
    ? data.applications
    : [];

  const pagination = data.pagination || {
    total: 0,
    totalPages: 0
  };

  return (
    <div className="applications-page">
      <div className="applications-header">
        <div>
          <span className="analysis-eyebrow">
            INTERNMATCH AI / APPLICATION TRACKER
          </span>

          <h1>My Applications</h1>

          <p>
            Track applications submitted externally.
            Statuses are recorded by you and are not
            verified by employers.
          </p>
        </div>

        <div className="applications-header-icon">
          <BriefcaseBusiness size={29} />
        </div>
      </div>

      {data.stats && !error && (
        <ApplicationStats
          stats={data.stats}
        />
      )}

      {notice && (
        <p
          className="tracker-note"
          role="status"
        >
          {notice}
        </p>
      )}

      {error && (
        <div
          className="tracker-alert"
          role="alert"
        >
          <AlertCircle size={18} />

          <span>{error}</span>

          <button
            type="button"
            onClick={() =>
              setRefresh(
                (value) => value + 1
              )
            }
          >
            Retry
          </button>
        </div>
      )}

      <section className="applications-list-panel">
        <div className="applications-list-heading">
          <h2>
            Application History
          </h2>

          <p>
            {loading
              ? "Loading..."
              : `${pagination.total} matching tracking records`}
          </p>
        </div>

        <div className="applications-toolbar">
          <div className="applications-search">
            <Search size={17} />

            <input
              type="search"
              aria-label="Search applications"
              placeholder="Search company or job role..."
              value={search}
              onChange={(event) => {
                setSearch(
                  event.target.value
                );
                setPage(1);
              }}
            />
          </div>

          <div className="applications-filter">
            <Filter size={15} />

            <select
              aria-label="Filter applications by status"
              value={statusFilter}
              onChange={(event) => {
                setStatusFilter(
                  event.target.value
                );
                setPage(1);
              }}
            >
              {STATUSES.map((status) => (
                <option
                  key={status}
                  value={status}
                >
                  {status === "All"
                    ? "All statuses"
                    : status}
                </option>
              ))}
            </select>
          </div>

          <select
            className="application-sort"
            aria-label="Sort applications"
            value={sortBy}
            onChange={(event) => {
              setSortBy(
                event.target.value
              );

              setPage(1);
            }}
          >
            <option value="newest">
              Newest first
            </option>

            <option value="oldest">
              Oldest first
            </option>
          </select>
        </div>

        {loading ? (
          <p
            className="tracker-note"
            role="status"
          >
            <RefreshCw size={16} />
            Loading applications...
          </p>
        ) : error ? null : applications.length > 0 ? (
          <div className="applications-grid">
            {applications.map(
              (application) => (
                <ApplicationCard
                  key={application._id}
                  application={application}
                  busy={busy}
                  onView={setSelected}
                  onDelete={removeApplication}
                />
              )
            )}
          </div>
        ) : (
          <div className="applications-empty-state">
            <ClipboardList size={30} />

            <h3>
              {data.stats?.total
                ? "No records match your filters"
                : "No applications recorded"}
            </h3>

            <p>
              {data.stats?.total
                ? "Try another search or status filter."
                : "After applying on an employer's website, you can record the application from Saved Internships."}
            </p>

            {data.stats?.total ? (
              <button
                type="button"
                onClick={clearFilters}
              >
                Clear Filters
              </button>
            ) : (
              <Link
                to="/saved-internships"
                className="tracker-action-link"
              >
                Go to Saved Internships
              </Link>
            )}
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
                    (value) => value - 1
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
                    (value) => value + 1
                  )
                }
              >
                Next
              </button>
            </div>
          )}
      </section>

      {selected && (
        <ApplicationDetails
          key={selected._id}
          application={selected}
          onClose={closeDetails}
          onSave={saveDetails}
          busy={busy}
        />
      )}
    </div>
  );
}
