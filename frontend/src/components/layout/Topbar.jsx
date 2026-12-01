
import {
  useContext,
  useEffect,
  useRef,
  useState
} from "react";

import {
  Menu,
  Search,
  ChevronDown,
  UserRound,
  Settings,
  LogOut,
  X
} from "lucide-react";

import {
  Link,
  useLocation,
  useNavigate
} from "react-router-dom";

import {
  AuthContext
} from "../../context/authContextStore";

import NotificationBell from "./NotificationBell";

import "./topbarEnhancements.css";

export default function Topbar({ onMenuClick }) {
  const navigate = useNavigate();
  const location = useLocation();

  // Use your existing AuthProvider.
  const auth = useContext(AuthContext);

  const user = auth?.user;
  const logout = auth?.logout;

  const searchRef = useRef(null);
  const profileRef = useRef(null);

  const [search, setSearch] = useState("");
  const [profileOpen, setProfileOpen] =
    useState(false);

  // Actual authenticated account details.
  const account = user?.user || user || {};

  const displayName =
    account.name?.trim() ||
    account.fullName?.trim() ||
    account.username?.trim() ||
    account.email?.split("@")[0] ||
    "My Account";

  const firstName =
    displayName.split(/\s+/)[0];

  const initial =
    firstName.charAt(0).toUpperCase();

  const email = account.email || "";

  // Synchronize search with the URL.
  useEffect(() => {
    if (location.pathname === "/internships") {
      const params = new URLSearchParams(
        location.search
      );

      setSearch(
        params.get("search") || ""
      );
    } else {
      setSearch("");
    }
  }, [
    location.pathname,
    location.search
  ]);

  // Ctrl+K / Command+K search shortcut.
  useEffect(() => {
    const handleKeyDown = (event) => {
      if (
        (event.ctrlKey || event.metaKey) &&
        event.key.toLowerCase() === "k"
      ) {
        event.preventDefault();
        searchRef.current?.focus();
      }

      if (event.key === "Escape") {
        setProfileOpen(false);
      }
    };

    window.addEventListener(
      "keydown",
      handleKeyDown
    );

    return () => {
      window.removeEventListener(
        "keydown",
        handleKeyDown
      );
    };
  }, []);

  // Close profile dropdown outside the menu.
  useEffect(() => {
    if (!profileOpen) return;

    const handleOutsideClick = (event) => {
      if (
        profileRef.current &&
        !profileRef.current.contains(event.target)
      ) {
        setProfileOpen(false);
      }
    };

    document.addEventListener(
      "pointerdown",
      handleOutsideClick
    );

    return () => {
      document.removeEventListener(
        "pointerdown",
        handleOutsideClick
      );
    };
  }, [profileOpen]);

  // Close dropdown when navigating.
  useEffect(() => {
    setProfileOpen(false);
  }, [location.pathname]);

  const handleSearch = (event) => {
    event.preventDefault();

    const query = search.trim();

    navigate(
      query
        ? `/internships?search=${encodeURIComponent(query)}`
        : "/internships"
    );

    searchRef.current?.blur();
  };

  const clearSearch = () => {
    setSearch("");

    if (location.pathname === "/internships") {
      navigate("/internships");
    }

    searchRef.current?.focus();
  };

  const handleLogout = () => {
    setProfileOpen(false);

    // Your AuthProvider already handles
    // removing the token and clearing the user.
    if (typeof logout === "function") {
      logout();
      navigate("/login", {
        replace: true
      });
    }
  };

  return (
    <header className="topbar">
      <div className="topbar-left">

        {/* MOBILE NAVIGATION */}
        <button
          type="button"
          className="menu-button"
          onClick={onMenuClick}
          aria-label="Open navigation"
        >
          <Menu size={22} />
        </button>

        {/* GLOBAL INTERNSHIP SEARCH */}
        <form
          className="search-box im-global-search"
          onSubmit={handleSearch}
          role="search"
        >
          <Search size={18} />

          <input
            ref={searchRef}
            type="search"
            value={search}
            onChange={(event) =>
              setSearch(event.target.value)
            }
            placeholder="Search internships, skills..."
            aria-label="Search internships"
            maxLength={100}
          />

          {search ? (
            <button
              type="button"
              className="im-search-clear"
              onClick={clearSearch}
              aria-label="Clear search"
            >
              <X size={16} />
            </button>
          ) : (
            <kbd aria-hidden="true">
              Ctrl K
            </kbd>
          )}

          <button
            type="submit"
            className="im-search-submit"
            aria-label="Submit search"
          >
            <Search size={16} />
          </button>
        </form>
      </div>

      <div className="topbar-right">

        {/* EXISTING REAL NOTIFICATIONS */}
        <NotificationBell />

        {/* AUTHENTICATED USER PROFILE */}
        <div
          className="im-profile-container"
          ref={profileRef}
        >
          <button
            type="button"
            className="topbar-profile im-profile-trigger"
            onClick={() =>
              setProfileOpen((previous) => !previous)
            }
            aria-expanded={profileOpen}
            aria-haspopup="true"
            aria-label="Open account menu"
          >
            <div
              className="profile-avatar"
              aria-hidden="true"
            >
              {initial}
            </div>

            <div className="profile-info">
              <strong>
                {firstName}
              </strong>

              <span>
                My Account
              </span>
            </div>

            <ChevronDown
              size={16}
              className={
                profileOpen
                  ? "im-chevron-open"
                  : ""
              }
            />
          </button>

          {/* PROFILE DROPDOWN */}
          {profileOpen && (
            <nav
              className="im-profile-dropdown"
              aria-label="Account navigation"
            >
              <div className="im-profile-heading">
                <strong>
                  {displayName}
                </strong>

                {email && (
                  <span>{email}</span>
                )}
              </div>

              <Link
                to="/profile"
                className="im-profile-menu-item"
                onClick={() =>
                  setProfileOpen(false)
                }
              >
                <UserRound size={17} />
                My Profile
              </Link>

              <Link
                to="/settings"
                className="im-profile-menu-item"
                onClick={() =>
                  setProfileOpen(false)
                }
              >
                <Settings size={17} />
                Settings
              </Link>

              <div className="im-profile-divider" />

              <button
                type="button"
                className="im-profile-menu-item im-logout-item"
                onClick={handleLogout}
              >
                <LogOut size={17} />
                Sign Out
              </button>
            </nav>
          )}
        </div>
      </div>
    </header>
  );
}
