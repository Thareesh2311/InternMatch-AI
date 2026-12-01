
import {
  Sparkles,
  ArrowRight,
  Target,
  FileSearch,
  BriefcaseBusiness,
  CheckCircle2,
  BrainCircuit
} from "lucide-react";

import { Link } from "react-router-dom";

export default function Landing() {
  return (
    <div className="landing-page">
      <nav className="landing-nav">
        <Link
          to="/"
          className="landing-brand"
        >
          <div className="brand-icon">
            <Sparkles size={21} />
          </div>

          <span>
            InternMatch <strong>AI</strong>
          </span>
        </Link>

        <div className="landing-links">
          <a href="#features">
            Features
          </a>

          <a href="#how-it-works">
            How it works
          </a>
        </div>

        <div className="landing-actions">
          <Link
            to="/login"
            className="login-link"
          >
            Login
          </Link>

          <Link
            to="/register"
            className="primary-button"
          >
            Get Started
            <ArrowRight size={16} />
          </Link>
        </div>
      </nav>

      <section className="hero-section">
        <div className="hero-content">
          <div className="hero-badge">
            <Sparkles size={15} />
            RESUME-BASED INTERNSHIP DISCOVERY
          </div>

          <h1>
            Your Resume.
            <br />
            Your Skills.
            <br />
            <span>
              Your Next Opportunity.
            </span>
          </h1>

          <p>
            Upload your resume, explore imported
            internship opportunities ranked by
            detected technical skill keywords,
            and keep track of your applications.
          </p>

          <div className="hero-actions">
            <Link
              to="/register"
              className="primary-button"
            >
              Explore Internships
              <ArrowRight size={18} />
            </Link>

            <a
              href="#how-it-works"
              className="secondary-button"
            >
              Explore Platform
            </a>
          </div>

          <div className="hero-trust">
            <CheckCircle2 size={17} />

            <span>
              Resume parsing · Skill matching ·
              Application tracking
            </span>
          </div>
        </div>

        <div className="hero-visual">
          <div className="hero-glow" />

          <div className="preview-card">
            <div className="preview-header">
              <div>
                <span>
                  ILLUSTRATIVE PREVIEW
                </span>

                <h3>
                  Resume Skill Matching
                </h3>
              </div>

              <BrainCircuit size={25} />
            </div>

            <div className="preview-score">
              <div className="score-circle">
                <div>
                  <strong>—</strong>
                  <span>Preview</span>
                </div>
              </div>

              <div>
                <h3>
                  Discover relevant roles
                </h3>

                <p>
                  Results appear after your
                  resume has been analyzed.
                </p>
              </div>
            </div>

            <div className="preview-divider" />

            <span className="preview-label">
              EXAMPLE TECHNICAL KEYWORDS
            </span>

            <div className="preview-tags">
              {[
                "Python",
                "React",
                "SQL",
                "Machine Learning"
              ].map((skill) => (
                <span key={skill}>
                  {skill}
                </span>
              ))}
            </div>

            <div className="preview-job">
              <div className="preview-job-icon">
                J
              </div>

              <div>
                <strong>
                  Python Developer Intern
                </strong>

                <span>
                  Example role — not a live posting
                </span>
              </div>

              <strong className="preview-match">
                Example
              </strong>
            </div>
          </div>
        </div>
      </section>

      <section
        className="landing-features"
        id="features"
      >
        <div className="landing-section-heading">
          <span>
            WHY INTERNMATCH AI?
          </span>

          <h2>
            A clearer way to explore internships.
          </h2>

          <p>
            Find opportunities, understand
            detected skill overlaps, and
            organize your application activity.
          </p>
        </div>

        <div className="feature-grid">
          <div className="feature-card">
            <FileSearch size={28} />

            <h3>
              Resume Processing
            </h3>

            <p>
              Extract text from supported
              PDF and DOCX resumes and identify
              recognized technical skill keywords.
            </p>
          </div>

          <div className="feature-card">
            <Target size={28} />

            <h3>
              Skill-Based Recommendations
            </h3>

            <p>
              Rank imported listings by keyword
              overlap with your resume.
              Scores are not hiring probabilities.
            </p>
          </div>

          <div className="feature-card">
            <BriefcaseBusiness size={28} />

            <h3>
              Internship Discovery
            </h3>

            <p>
              Browse imported employer listings,
              save interesting roles, and open
              original application links.
            </p>
          </div>
        </div>
      </section>

      <section
        className="how-section"
        id="how-it-works"
      >
        <span>
          THREE SIMPLE STEPS
        </span>

        <h2>
          From resume to opportunity.
        </h2>

        <div className="how-grid">
          <div>
            <strong>01</strong>

            <h3>
              Upload your resume
            </h3>

            <p>
              Provide a readable PDF or DOCX
              to extract supported skills.
            </p>
          </div>

          <div>
            <strong>02</strong>

            <h3>
              Discover your matches
            </h3>

            <p>
              Explore imported internships
              ranked by detected skill overlap.
            </p>
          </div>

          <div>
            <strong>03</strong>

            <h3>
              Apply and track
            </h3>

            <p>
              Apply on the employer's website
              and manually record your
              application progress.
            </p>
          </div>
        </div>
      </section>

      <footer className="landing-footer">
        © 2026 InternMatch AI.
        All rights reserved.
      </footer>
    </div>
  );
}
