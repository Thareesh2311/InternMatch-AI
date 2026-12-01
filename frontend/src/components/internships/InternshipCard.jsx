
import {
  MapPin,
  CalendarDays,
  Wallet,
  Bookmark,
  BookmarkCheck,
  ArrowUpRight,
  Sparkles
} from "lucide-react";

const getInitials = (company) => {
  return String(company || "?")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) =>
      word[0]?.toUpperCase() || ""
    )
    .join("");
};

const formatDate = (value) => {
  if (!value) {
    return "Publication date unavailable";
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "Publication date unavailable";
  }

  return `Published ${date.toLocaleDateString(
    "en-IN",
    {
      day: "numeric",
      month: "short",
      year: "numeric"
    }
  )}`;
};

const formatStipend = (amount, currency) => {
  if (
    amount == null ||
    !Number.isFinite(Number(amount))
  ) {
    return "Stipend not disclosed";
  }

  const formatted = Number(amount)
    .toLocaleString("en-IN");

  if (!currency) {
    return `${formatted} (period unspecified)`;
  }

  return `${currency} ${formatted} (period unspecified)`;
};

const getMatchColor = (score) => {
  if (score >= 85) return "excellent";
  if (score >= 65) return "good";
  return "average";
};

const formatMode = (mode) => {
  if (!mode || mode === "unspecified") {
    return "Work mode not specified";
  }

  return (
    mode.charAt(0).toUpperCase() +
    mode.slice(1)
  );
};

const sourceLabels = {
  greenhouse: "Greenhouse",
  lever: "Lever",
  ashby: "Ashby"
};

export default function InternshipCard({
  internship,
  isSaved,
  onSave,
  onView
}) {
  const id = String(internship._id);

  const hasMatch =
    typeof internship.relevanceScore === "number" &&
    Number.isFinite(internship.relevanceScore);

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

  const matchColor = hasMatch
    ? getMatchColor(internship.relevanceScore)
    : "";

  const source =
    sourceLabels[internship.source] ||
    "Company Job Board";

  return (
    <article className="internship-card">
      <div className="internship-card-top">
        <div className="company-identity">
          <div className="company-logo">
            {getInitials(internship.company)}
          </div>

          <div>
            <h3>
              {internship.company}
            </h3>

            <span>
              Internship Opportunity
            </span>
          </div>
        </div>

        <button
          type="button"
          className={`save-internship-button ${
            isSaved ? "saved" : ""
          }`}
          onClick={() => onSave(id)}
          aria-label={
            isSaved
              ? "Remove saved internship"
              : "Save internship"
          }
          title={
            isSaved
              ? "Remove saved internship"
              : "Save internship"
          }
        >
          {isSaved ? (
            <BookmarkCheck size={19} />
          ) : (
            <Bookmark size={19} />
          )}
        </button>
      </div>

      <h2 className="internship-role">
        {internship.title}
      </h2>

      <div className="internship-match-row">
        {hasMatch && (
          <span
            className={`match-badge ${matchColor}`}
            title="Keyword-based skill relevance, not hiring probability"
          >
            <Sparkles size={14} />
            {internship.relevanceScore}% Skill Relevance
          </span>
        )}

        <span className="internship-posted">
          <CalendarDays size={14} />
          {formatDate(
            internship.firstPublishedAt
          )}
        </span>
      </div>

      <div className="internship-meta">
        <span>
          <MapPin size={15} />

          {internship.location ||
            "Location not specified"}
        </span>

        <span>
          <Wallet size={15} />

          {formatStipend(
            internship.stipend,
            internship.stipendCurrency
          )}
        </span>
      </div>

      <div className="internship-tags">
        <span>
          {formatMode(internship.workMode)}
        </span>

        <span>{source}</span>
      </div>

      {matchedSkills.length > 0 && (
        <div className="internship-skill-section">
          <strong className="internship-skill-label">
            Matching Skills
          </strong>

          <div className="internship-skills">
            {matchedSkills
              .slice(0, 5)
              .map((skill) => (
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
        <div className="internship-skill-section">
          <strong className="internship-skill-label">
            Job Keywords Not Detected
          </strong>

          <div className="internship-skills">
            {missingSkills
              .slice(0, 3)
              .map((skill) => (
                <span
                  key={skill}
                  className="skill-missing"
                >
                  {skill}
                </span>
              ))}
          </div>
        </div>
      )}

      <div className="internship-card-footer">
        <span>
          {hasMatch
            ? `${matchedSkills.length} detected matching skills`
            : "Company job listing"}
        </span>

        <button
          type="button"
          onClick={() => onView(internship)}
        >
          View Details
          <ArrowUpRight size={15} />
        </button>
      </div>
    </article>
  );
}
