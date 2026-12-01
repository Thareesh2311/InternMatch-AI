
import {
  LayoutDashboard,
  FileSearch,
  BriefcaseBusiness,
  Bookmark,
  ClipboardList,
  UserRound,
  Settings,
  LogOut,
  Sparkles,
  X
} from "lucide-react";

import {
  NavLink,
  useNavigate
} from "react-router-dom";

import { useAuth } from "../../hooks/useAuth";

const navigation = [
  {
    title: "OVERVIEW",
    items: [
      {
        name: "Dashboard",
        path: "/dashboard",
        icon: LayoutDashboard
      },
      {
        name: "Resume Analyzer",
        path: "/resume",
        icon: FileSearch
      },
      {
        name: "Find Internships",
        path: "/internships",
        icon: BriefcaseBusiness
      }
    ]
  },
  {
    title: "MY ACTIVITY",
    items: [
      {
        name: "Saved Internships",
        path: "/saved-internships",
        icon: Bookmark
      },
      {
        name: "Applications",
        path: "/applications",
        icon: ClipboardList
      }
    ]
  },
  {
    title: "ACCOUNT",
    items: [
      {
        name: "My Profile",
        path: "/profile",
        icon: UserRound
      },
      {
        name: "Settings",
        path: "/settings",
        icon: Settings
      }
    ]
  }
];

export default function Sidebar({
  open = false,
  onClose
}) {
  const { logout } = useAuth();
  const navigate = useNavigate();

  const handleClose = () => {
    onClose?.();
  };

  const handleLogout = () => {
    logout();
    handleClose();
    navigate("/login", {
      replace: true
    });
  };

  return (
    <>
      {open && (
        <div
          className="sidebar-overlay"
          onClick={handleClose}
          aria-hidden="true"
        />
      )}

      <aside
        className={`sidebar ${
          open ? "sidebar-open" : ""
        }`}
        aria-label="Application sidebar"
      >
        <div className="sidebar-brand">
          <div className="brand-icon">
            <Sparkles
              size={22}
              aria-hidden="true"
            />
          </div>

          <div className="brand-text">
            <h2>InternMatch</h2>
            <span>AI CAREER PLATFORM</span>
          </div>

          <button
            type="button"
            className="sidebar-close"
            onClick={handleClose}
            aria-label="Close navigation menu"
          >
            <X
              size={20}
              aria-hidden="true"
            />
          </button>
        </div>

        <nav
          className="sidebar-content"
          aria-label="Main navigation"
        >
          {navigation.map((group) => (
            <div
              className="nav-group"
              key={group.title}
            >
              <p className="nav-heading">
                {group.title}
              </p>

              {group.items.map((item) => {
                const Icon = item.icon;

                return (
                  <NavLink
                    key={item.path}
                    to={item.path}
                    end
                    onClick={handleClose}
                    className={({ isActive }) =>
                      `nav-link ${
                        isActive ? "active" : ""
                      }`
                    }
                  >
                    <Icon
                      size={19}
                      aria-hidden="true"
                    />

                    <span>
                      {item.name}
                    </span>
                  </NavLink>
                );
              })}
            </div>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <div className="sidebar-upgrade">
            <Sparkles
              size={20}
              aria-hidden="true"
            />

            <h4>
              Boost your career
            </h4>

            <p>
              Improve your resume and discover
              opportunities that match your skills.
            </p>

            <NavLink
              to="/resume"
              onClick={handleClose}
            >
              Analyze Resume
            </NavLink>
          </div>

          <button
            type="button"
            className="logout-button"
            onClick={handleLogout}
          >
            <LogOut
              size={18}
              aria-hidden="true"
            />

            <span>
              Sign out
            </span>
          </button>

          <div className="sidebar-version">
            InternMatch AI
          </div>
        </div>
      </aside>
    </>
  );
}
