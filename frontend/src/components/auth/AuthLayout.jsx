import { Sparkles, ShieldCheck, BrainCircuit, Target } from "lucide-react";
import { Link } from "react-router-dom";

export default function AuthLayout({ children, title, subtitle }) {
  return (
    <div className="auth-layout">
      <section className="auth-visual">
        <Link to="/" className="auth-brand">
          <div className="brand-icon">
            <Sparkles size={22} />
          </div>
          <span>InternMatch <strong>AI</strong></span>
        </Link>

        <div className="auth-visual-content">
          <span className="eyebrow">
            <BrainCircuit size={15} />
            AI-POWERED CAREER INTELLIGENCE
          </span>

          <h1>
            Turn your skills into
            <span> opportunities.</span>
          </h1>

          <p>
            Discover internships that match your potential.
            Analyze your resume, identify skill gaps and
            prepare for your dream career.
          </p>

          <div className="auth-benefits">
            <div>
              <Target size={19} />
              <span>Intelligent internship matching</span>
            </div>

            <div>
              <BrainCircuit size={19} />
              <span>AI-powered resume insights</span>
            </div>

            <div>
              <ShieldCheck size={19} />
              <span>Secure personal career profile</span>
            </div>
          </div>
        </div>

        <div className="auth-visual-footer">
          Your career journey starts here.
        </div>
      </section>

      <section className="auth-form-section">
        <div className="auth-form-container">
          <Link to="/" className="auth-mobile-brand">
            <div className="brand-icon">
              <Sparkles size={20} />
            </div>
            <span>InternMatch <strong>AI</strong></span>
          </Link>

          <div className="auth-heading">
            <span className="eyebrow">WELCOME TO INTERNMATCH AI</span>
            <h2>{title}</h2>
            <p>{subtitle}</p>
          </div>

          {children}

          <p className="auth-legal">
            By continuing, you agree to our Terms of Service
            and Privacy Policy.
          </p>
        </div>
      </section>
    </div>
  );
}