
import {
  CalendarDays,
  Eye,
  MapPin,
  Trash2
} from "lucide-react";

const formatDate = (value) => {
  if (!value) {
    return "Date unavailable";
  }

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

export default function ApplicationCard({
  application,
  onView,
  onDelete,
  busy
}) {
  const initials = String(
    application.company || "?"
  )
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map(
      (part) =>
        part.charAt(0).toUpperCase()
    )
    .join("");

  return (
    <article className="application-card">
      <div className="application-card-header">
        <div className="application-company-info">
          <div
            className="company-logo"
            aria-hidden="true"
          >
            {initials}
          </div>

          <div>
            <h3>
              {application.company}
            </h3>

            <span>
              {application.source}
            </span>
          </div>
        </div>

        <span
          className={`application-status ${
            application.status.toLowerCase()
          }`}
        >
          {application.status}
        </span>
      </div>

      <h2>
        {application.title}
      </h2>

      <div className="application-card-meta">
        <span>
          <MapPin size={14} />

          {application.location ||
            "Not specified"}
        </span>

        <span>
          <CalendarDays size={14} />

          Recorded{" "}
          {formatDate(
            application.appliedAt
          )}
        </span>
      </div>

      <div className="application-card-footer">
        <span className="tracker-muted">
          Status updated manually
        </span>

        <div>
          <button
            type="button"
            className="application-view-button"
            onClick={() =>
              onView(application)
            }
          >
            <Eye size={15} />
            Details
          </button>

          <button
            type="button"
            className="application-delete-button"
            disabled={busy}
            onClick={() =>
              onDelete(application._id)
            }
            aria-label={`Delete tracking record for ${application.title}`}
          >
            <Trash2 size={15} />
          </button>
        </div>
      </div>
    </article>
  );
}
