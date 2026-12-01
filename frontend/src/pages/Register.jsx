
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";

import {
  Eye,
  EyeOff,
  UserRound,
  Mail,
  Lock,
  ArrowRight
} from "lucide-react";

import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";
import AuthLayout from "../components/auth/AuthLayout";

const registerSchema = z.object({
  name: z.string()
    .trim()
    .min(3, "Name must contain at least 3 characters")
    .max(60, "Name is too long"),

  email: z.string()
    .trim()
    .email("Enter a valid email address"),

  password: z.string()
    .min(8, "Password must contain at least 8 characters")
    .regex(/[A-Z]/, "Include at least one uppercase letter")
    .regex(/[a-z]/, "Include at least one lowercase letter")
    .regex(/[0-9]/, "Include at least one number"),

  confirmPassword: z.string()
    .min(1, "Please confirm your password")
}).refine(
  (data) => data.password === data.confirmPassword,
  {
    message: "Passwords do not match",
    path: ["confirmPassword"]
  }
);

export default function Register() {
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [serverError, setServerError] = useState("");

  const navigate = useNavigate();
  const { register: registerUser } = useAuth();

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting }
  } = useForm({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      name: "",
      email: "",
      password: "",
      confirmPassword: ""
    }
  });

  const onSubmit = async (data) => {
    setServerError("");

    try {
      await registerUser({
        name: data.name.trim(),
        email: data.email.trim().toLowerCase(),
        password: data.password
      });

      navigate("/dashboard", { replace: true });

    } catch (error) {
      setServerError(
        error.response?.data?.message ||
        "Registration failed. Please try again."
      );
    }
  };

  return (
    <AuthLayout
      title="Create your account"
      subtitle="Start discovering internships that match your skills."
    >
      <form
        className="auth-form"
        onSubmit={handleSubmit(onSubmit)}
        noValidate
      >
        <div className="form-field">
          <label htmlFor="register-name">Full name</label>

          <div className="auth-input-wrapper">
            <UserRound size={18} />

            <input
              id="register-name"
              type="text"
              placeholder="Enter your full name"
              autoComplete="name"
              {...register("name")}
            />
          </div>

          {errors.name && (
            <span className="field-error">
              {errors.name.message}
            </span>
          )}
        </div>

        <div className="form-field">
          <label htmlFor="register-email">Email address</label>

          <div className="auth-input-wrapper">
            <Mail size={18} />

            <input
              id="register-email"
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
          <label htmlFor="register-password">Password</label>

          <div className="auth-input-wrapper">
            <Lock size={18} />

            <input
              id="register-password"
              type={showPassword ? "text" : "password"}
              placeholder="Minimum 8 characters"
              autoComplete="new-password"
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

        <div className="form-field">
          <label htmlFor="confirm-password">
            Confirm password
          </label>

          <div className="auth-input-wrapper">
            <Lock size={18} />

            <input
              id="confirm-password"
              type={showConfirmPassword ? "text" : "password"}
              placeholder="Re-enter your password"
              autoComplete="new-password"
              {...register("confirmPassword")}
            />

            <button
              type="button"
              className="password-toggle"
              onClick={() =>
                setShowConfirmPassword(!showConfirmPassword)
              }
              aria-label={
                showConfirmPassword
                  ? "Hide confirmation password"
                  : "Show confirmation password"
              }
            >
              {showConfirmPassword ? (
                <EyeOff size={18} />
              ) : (
                <Eye size={18} />
              )}
            </button>
          </div>

          {errors.confirmPassword && (
            <span className="field-error">
              {errors.confirmPassword.message}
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
          {isSubmitting ? "Creating account..." : "Create Account"}

          {!isSubmitting && <ArrowRight size={18} />}
        </button>

        <div className="auth-switch">
          Already have an account?
          <Link to="/login">Sign in</Link>
        </div>
      </form>
    </AuthLayout>
  );
}
