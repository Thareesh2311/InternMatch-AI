
import { useState } from "react";

import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Mail,
  ShieldCheck
} from "lucide-react";

import { Link } from "react-router-dom";
import api from "../services/api";

import "../styles/passwordRecovery.css";

export default function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (loading) return;

    setLoading(true);
    setError("");

    try {
      await api.post("/auth/forgot-password", {
        email: email.trim().toLowerCase()
      });

      setSubmitted(true);
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Unable to submit your request. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="im-recovery-page">
      <section className="im-recovery-card">
        <Link
          to="/login"
          className="im-recovery-back"
        >
          <ArrowLeft size={17} />
          Back to Sign In
        </Link>

        {submitted ? (
          <div aria-live="polite">
            <div className="im-recovery-icon">
              <CheckCircle2 size={28} />
            </div>

            <span className="im-recovery-eyebrow">
              INTERNMATCH AI
            </span>

            <h1>Check your inbox</h1>

            <p>
              If an account exists for this email,
              you'll receive a password-reset link.
            </p>

            <p>
              Check your inbox and spam folder.
              The link expires after 15 minutes.
            </p>

            <Link
              to="/login"
              className="im-recovery-primary"
            >
              Return to Sign In
              <ArrowRight size={17} />
            </Link>
          </div>
        ) : (
          <>
            <div className="im-recovery-icon">
              <Mail size={28} />
            </div>

            <span className="im-recovery-eyebrow">
              INTERNMATCH AI / ACCOUNT RECOVERY
            </span>

            <h1>Forgot your password?</h1>

            <p>
              Enter your registered email address.
              If an account exists, we'll send a
              secure password-reset link.
            </p>

            <form onSubmit={handleSubmit}>
              <label htmlFor="recovery-email">
                Email address
              </label>

              <input
                id="recovery-email"
                type="email"
                required
                maxLength={254}
                autoComplete="email"
                placeholder="you@example.com"
                value={email}
                onChange={(event) =>
                  setEmail(event.target.value)
                }
              />

              {error && (
                <p
                  role="alert"
                  className="im-recovery-error"
                >
                  {error}
                </p>
              )}

              <button
                type="submit"
                className="im-recovery-primary"
                disabled={loading}
              >
                {loading
                  ? "Sending request..."
                  : "Send Reset Link"}

                <ArrowRight size={17} />
              </button>
            </form>

            <div className="im-recovery-note">
              <ShieldCheck size={18} />
              Your account information stays private.
            </div>
          </>
        )}
      </section>
    </main>
  );
}
