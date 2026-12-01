
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";

import {
  Eye,
  EyeOff,
  Mail,
  Lock,
  ArrowRight
} from "lucide-react";

import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";
import AuthLayout from "../components/auth/AuthLayout";

const loginSchema = z.object({
  email: z.string()
    .trim()
    .email("Enter a valid email address"),

  password: z.string()
    .min(1, "Password is required")
});

export default function Login() {
  const [showPassword, setShowPassword] = useState(false);
  const [serverError, setServerError] = useState("");

  const navigate = useNavigate();
  const { login } = useAuth();

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting }
  } = useForm({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: "",
      password: ""
    }
  });

  const onSubmit = async (data) => {
    setServerError("");

    try {
      await login({
        email: data.email.trim().toLowerCase(),
        password: data.password
      });

      navigate("/dashboard", { replace: true });

    } catch (error) {
      setServerError(
        error.response?.data?.message ||
        "Login failed. Please check your credentials and try again."
      );
    }
  };

  return (
    <AuthLayout
      title="Welcome back!"
      subtitle="Sign in to continue your career journey."
    >
      <form
        className="auth-form"
        onSubmit={handleSubmit(onSubmit)}
        noValidate
      >
        <div className="form-field">
          <label htmlFor="login-email">Email address</label>

          <div className="auth-input-wrapper">
            <Mail size={18} />

            <input
              id="login-email"
              type="email"
              placeholder="you@example.com"
              autoComplete="email"
              {...register("email")}
            />
          </div>

          {errors.email && (
            <span className="field-error">
              {errors.email.message}
            </span>
          )}
        </div>

        <div className="form-field">
          <div className="form-label-row">
            <label htmlFor="login-password">Password</label>

            <Link to="/forgot-password">
              Forgot password?
            </Link>
          </div>

          <div className="auth-input-wrapper">
            <Lock size={18} />

            <input
              id="login-password"
              type={showPassword ? "text" : "password"}
              placeholder="Enter your password"
              autoComplete="current-password"
              {...register("password")}
            />

            <button
              type="button"
              className="password-toggle"
              onClick={() => setShowPassword(!showPassword)}
              aria-label={
                showPassword ? "Hide password" : "Show password"
              }
            >
              {showPassword ? (
                <EyeOff size={18} />
              ) : (
                <Eye size={18} />
              )}
            </button>
          </div>

          {errors.password && (
            <span className="field-error">
              {errors.password.message}
            </span>
          )}
        </div>

        {serverError && (
          <div className="auth-error" role="alert">
            {serverError}
          </div>
        )}

        <button
          type="submit"
          className="auth-submit-button"
          disabled={isSubmitting}
        >
          {isSubmitting ? "Signing in..." : "Sign In"}

          {!isSubmitting && <ArrowRight size={18} />}
        </button>

        <div className="auth-switch">
          Don't have an account?
          <Link to="/register">Create account</Link>
        </div>
      </form>
    </AuthLayout>
  );
}
