import {
  MapPin,
  Clock,
  IndianRupee,
  Bookmark,
  ExternalLink
} from "lucide-react";

export default function InternshipCard({ internship }) {
  return (
    <article className="internship-card">
      <div className="internship-card-top">
        <div className="company-logo">
          {internship.company.charAt(0)}
        </div>

        <div className="match-score">
          <strong>{internship.match}%</strong>
          <span>Match</span>
        </div>
      </div>

      <div className="internship-details">
        <h3>{internship.title}</h3>
        <p>{internship.company}</p>
      </div>

      <div className="internship-meta">
        <span>
          <MapPin size={14} />
          {internship.location}
        </span>

        <span>
          <IndianRupee size={14} />
          {internship.stipend}
        </span>

        <span>
          <Clock size={14} />
          {internship.duration}
        </span>
      </div>

      <div className="skill-tags">
        {internship.skills.map((skill) => (
          <span key={skill}>{skill}</span>
        ))}
      </div>

      <div className="internship-actions">
        <button className="save-button" aria-label="Save internship">
          <Bookmark size={17} />
        </button>

        <button className="apply-button">
          View Internship
          <ExternalLink size={15} />
        </button>
      </div>
    </article>
  );
}