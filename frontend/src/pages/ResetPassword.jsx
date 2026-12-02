
import { useState } from "react";

import {
  ArrowRight,
  KeyRound,
  LockKeyhole
} from "lucide-react";

import {
  Link,
  useNavigate
} from "react-router-dom";

import api from "../services/api";

import "../styles/passwordRecovery.css";

export default function ResetPassword() {
  const navigate = useNavigate();

  // Token arrives in the URL fragment,
  // which is not sent in HTTP requests.
  const params = new URLSearchParams(
    window.location.hash.replace(/^#/, "")
  );

  const token = params.get("token") || "";

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] =
    useState("");

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (loading) return;

    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    if (
      password.length < 8 ||
      new TextEncoder().encode(password).length > 72
    ) {
      setError(
        "Use at least 8 characters and no more than 72 UTF-8 bytes."
      );
      return;
    }

    setLoading(true);
    setError("");

    try {
      await api.post("/auth/reset-password", {
        token,
        password
      });

      navigate("/login", {
        replace: true
      });
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Unable to reset password. Request a new link."
      );
    } finally {
      setLoading(false);
    }
  };

  const validToken = /^[a-f0-9]{64}$/i.test(
    token
  );

  return (
    <main className="im-recovery-page">
      <section className="im-recovery-card">
        <div className="im-recovery-icon">
          <KeyRound size={28} />
        </div>

        <span className="im-recovery-eyebrow">
          INTERNMATCH AI / ACCOUNT SECURITY
        </span>

        {validToken ? (
          <>
            <h1>Create a new password</h1>

            <p>
              Enter and confirm your new password
              to regain access to InternMatch AI.
            </p>

            <form onSubmit={handleSubmit}>
              <label htmlFor="new-password">
                New password
              </label>

              <input
                id="new-password"
                type="password"
                autoComplete="new-password"
                minLength={8}
                required
                value={password}
                onChange={(event) =>
                  setPassword(event.target.value)
                }
                placeholder="Enter new password"
              />

              <label htmlFor="confirm-password">
                Confirm password
              </label>

              <input
                id="confirm-password"
                type="password"
                autoComplete="new-password"
                required
                value={confirmPassword}
                onChange={(event) =>
                  setConfirmPassword(
                    event.target.value
                  )
                }
                placeholder="Confirm new password"
              />

              {error && (
                <p
                  className="im-recovery-error"
                  role="alert"
                >
                  {error}
                </p>
              )}

              <button
                className="im-recovery-primary"
                type="submit"
                disabled={loading}
              >
                <LockKeyhole size={17} />

                {loading
                  ? "Updating password..."
                  : "Reset Password"}

                <ArrowRight size={17} />
              </button>
            </form>
          </>
        ) : (
          <>
            <h1>Invalid reset link</h1>

            <p>
              This password-reset link is missing
              or invalid. Request a new one.
            </p>

            <Link
              to="/forgot-password"
              className="im-recovery-primary"
            >
              Request New Link
              <ArrowRight size={17} />
            </Link>
          </>
        )}

        <Link
          to="/login"
          className="im-recovery-bottom"
        >
          Back to Sign In
        </Link>
      </section>
    </main>
  );
}
