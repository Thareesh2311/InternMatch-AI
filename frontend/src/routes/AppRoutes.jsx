
import {
  lazy,
  Suspense
} from "react";

import {
  Routes,
  Route,
  Navigate
} from "react-router-dom";

import DashboardLayout from "../layouts/DashboardLayout";
import ProtectedRoute from "../components/ProtectedRoute";

const Landing = lazy(() =>
  import("../pages/Landing")
);

const Login = lazy(() =>
  import("../pages/Login")
);

const Register = lazy(() =>
  import("../pages/Register")
);

const Dashboard = lazy(() =>
  import("../pages/Dashboard")
);

const ResumeUpload = lazy(() =>
  import("../pages/ResumeUpload")
);

const Internships = lazy(() =>
  import("../pages/Internships")
);

const SavedInternships = lazy(() =>
  import("../pages/SavedInternships")
);

const Applications = lazy(() =>
  import("../pages/Applications")
);

const Profile = lazy(() =>
  import("../pages/Profile")
);

const Settings = lazy(() =>
  import("../pages/Settings")
);

function PageLoading() {
  return (
    <div
      role="status"
      aria-live="polite"
      style={{
        padding: "36px 20px",
        color: "var(--text-secondary, #9ca3af)",
        fontSize: "14px"
      }}
    >
      Loading page…
    </div>
  );
}

function LazyRoute({
  component: Component
}) {
  return (
    <Suspense fallback={<PageLoading />}>
      <Component />
    </Suspense>
  );
}

function PlaceholderPage({ title }) {
  return (
    <div className="placeholder-page">
      <span className="eyebrow">
        INTERNMATCH AI
      </span>

      <h1>{title}</h1>

      <p>
        This module is not yet available.
      </p>
    </div>
  );
}

export default function AppRoutes() {
  return (
    <Routes>
      <Route
        path="/"
        element={
          <LazyRoute component={Landing} />
        }
      />

      <Route
        path="/login"
        element={
          <LazyRoute component={Login} />
        }
      />

      <Route
        path="/register"
        element={
          <LazyRoute component={Register} />
        }
      />

      <Route
        path="/forgot-password"
        element={
          <PlaceholderPage
            title="Forgot Password"
          />
        }
      />
      <Route
        path="/reset-password"
        element={<ResetPassword />}
      />

      <Route element={<ProtectedRoute />}>
        <Route
          element={<DashboardLayout />}
        >
          <Route
            path="/dashboard"
            element={
              <LazyRoute
                component={Dashboard}
              />
            }
          />

          <Route
            path="/resume"
            element={
              <LazyRoute
                component={ResumeUpload}
              />
            }
          />

          <Route
            path="/internships"
            element={
              <LazyRoute
                component={Internships}
              />
            }
          />

          <Route
            path="/saved-internships"
            element={
              <LazyRoute
                component={SavedInternships}
              />
            }
          />

          <Route
            path="/applications"
            element={
              <LazyRoute
                component={Applications}
              />
            }
          />

          <Route
            path="/profile"
            element={
              <LazyRoute
                component={Profile}
              />
            }
          />

          <Route
            path="/settings"
            element={
              <LazyRoute
                component={Settings}
              />
            }
          />

          <Route
            path="/resume-analysis"
            element={
              <PlaceholderPage
                title="Resume Analysis"
              />
            }
          />

          <Route
            path="/admin"
            element={
              <PlaceholderPage
                title="Admin Dashboard"
              />
            }
          />
        </Route>
      </Route>

      <Route
        path="*"
        element={
          <Navigate to="/" replace />
        }
      />
    </Routes>
  );
}
