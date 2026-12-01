import {
  X,
  MapPin,
  Wallet,
  Clock,
  Users,
  Bookmark,
  BookmarkCheck
} from "lucide-react";

export default function InternshipDetails({
  internship,
  isSaved,
  onSave,
  onApply,
  hasApplied,
  onClose
}) {
  if (!internship) return null;

  return (
    <div className="internship-modal-overlay" onClick={onClose}>
      <div
        className="internship-details-modal"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="internship-modal-header">
          <div>
            <span className="analysis-eyebrow">
              INTERNSHIP OPPORTUNITY
            </span>
            <h2>Internship Details</h2>
          </div>

          <button
            className="modal-close-button"
            onClick={onClose}
            aria-label="Close details"
          >
            <X size={20} />
          </button>
        </div>

        <div className="details-company">
          <div className="company-logo details-logo">
            {internship.initials}
          </div>

          <div>
            <h3>{internship.company}</h3>
            <p>{internship.category}</p>
          </div>
        </div>

        <h2 className="details-role">{internship.role}</h2>

        <span className="match-badge excellent">
          {internship.match}% Sample Match
        </span>

        <div className="details-meta-grid">
          <div>
            <MapPin size={17} />
            <span>{internship.location}</span>
          </div>

          <div>
            <Wallet size={17} />
            <span>
              ₹{internship.stipend.toLocaleString("en-IN")}/month
            </span>
          </div>

          <div>
            <Clock size={17} />
            <span>{internship.duration}</span>
          </div>

          <div>
            <Users size={17} />
            <span>{internship.openings} openings</span>
          </div>
        </div>

        <div className="details-section">
          <h3>About the Internship</h3>
          <p>{internship.description}</p>
        </div>

        <div className="details-section">
          <h3>Responsibilities</h3>
          <ul>
            {internship.responsibilities.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>

        <div className="details-section">
          <h3>Requirements</h3>
          <ul>
            {internship.requirements.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>

        <div className="details-section">
          <h3>Required Skills</h3>
          <div className="internship-skills details-skills">
            {internship.skills.map((skill) => (
              <span key={skill}>{skill}</span>
            ))}
          </div>
        </div>

        <div className="details-section">
          <h3>Eligibility</h3>
          <p>{internship.eligibility}</p>
        </div>

        <div className="details-actions">
        <button
            className="details-save-button"
            onClick={() => onSave(internship.id)}
        >
            {isSaved
            ? <BookmarkCheck size={17} />
            : <Bookmark size={17} />}
            {isSaved ? "Saved" : "Save Internship"}
        </button>

        <button
            className="details-apply-button"
            onClick={() => onApply(internship)}
            disabled={hasApplied}
        >
            {hasApplied ? "Already Added" : "Mark as Applied"}
        </button>
        </div>
      </div>
    </div>
  );
}