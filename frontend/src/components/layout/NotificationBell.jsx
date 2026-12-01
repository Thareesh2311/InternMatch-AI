
import {
  useCallback,
  useEffect,
  useRef,
  useState
} from "react";

import {
  Bell,
  Check,
  CheckCheck,
  FileCheck2,
  Bookmark,
  ClipboardCheck,
  AlertCircle
} from "lucide-react";

import { useNavigate } from "react-router-dom";

import api from "../../services/api";

import "./notificationBell.css";

const ICONS = {
  resume_ready: FileCheck2,
  resume_failed: AlertCircle,
  internship_saved: Bookmark,
  application_recorded: ClipboardCheck
};

function formatDate(value) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "";
  }

  return date.toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit"
  });
}

function unwrap(response) {
  return response?.data ?? response;
}

export default function NotificationBell() {
  const navigate = useNavigate();

  const containerRef = useRef(null);

  const [open, setOpen] = useState(false);
  const [notifications, setNotifications] =
    useState([]);

  const [unreadCount, setUnreadCount] =
    useState(0);

  const [loading, setLoading] =
    useState(true);

  const [error, setError] =
    useState("");

  const [busy, setBusy] =
    useState(false);

  const loadNotifications = useCallback(
    async () => {
      try {
        const response =
          await api.get(
            "/notifications"
          );

        const data = unwrap(response);

        setNotifications(
          Array.isArray(data.notifications)
            ? data.notifications
            : []
        );

        setUnreadCount(
          Number(data.unreadCount) || 0
        );

        setError("");
      } catch {
        setError(
          "Unable to load notifications."
        );
      } finally {
        setLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    let active = true;

    const refresh = async () => {
      if (!active) return;

      await loadNotifications();
    };

    refresh();

    const timer = window.setInterval(
      () => {
        if (!document.hidden) {
          refresh();
        }
      },
      30000
    );

    window.addEventListener(
      "focus",
      refresh
    );

    return () => {
      active = false;
      window.clearInterval(timer);

      window.removeEventListener(
        "focus",
        refresh
      );
    };
  }, [loadNotifications]);

  useEffect(() => {
    if (!open) return;

    const onOutsideClick = (event) => {
      if (
        !containerRef.current?.contains(
          event.target
        )
      ) {
        setOpen(false);
      }
    };

    const onEscape = (event) => {
      if (event.key === "Escape") {
        setOpen(false);
      }
    };

    document.addEventListener(
      "pointerdown",
      onOutsideClick
    );

    document.addEventListener(
      "keydown",
      onEscape
    );

    return () => {
      document.removeEventListener(
        "pointerdown",
        onOutsideClick
      );

      document.removeEventListener(
        "keydown",
        onEscape
      );
    };
  }, [open]);

  const toggle = async () => {
    const next = !open;
    setOpen(next);

    if (next) {
      await loadNotifications();
    }
  };

  const markAllRead = async () => {
    if (busy || unreadCount === 0) {
      return;
    }

    setBusy(true);

    try {
      await api.patch(
        "/notifications/read-all"
      );

      await loadNotifications();
    } catch {
      setError(
        "Unable to mark notifications as read."
      );
    } finally {
      setBusy(false);
    }
  };

  const openNotification = async (
    notification
  ) => {
    if (busy) return;

    setBusy(true);

    try {
      if (!notification.readAt) {
        await api.patch(
          `/notifications/${notification._id}/read`
        );
      }

      await loadNotifications();

      setOpen(false);

      if (
        typeof notification.url === "string" &&
        notification.url.startsWith("/") &&
        !notification.url.startsWith("//")
      ) {
        navigate(notification.url);
      }
    } catch {
      setError(
        "Unable to open this notification."
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="im-notification"
      ref={containerRef}
    >
      <button
        type="button"
        className="im-notification-trigger"
        onClick={toggle}
        aria-label={
          unreadCount > 0
            ? `Notifications, ${unreadCount} unread`
            : "Notifications"
        }
        aria-expanded={open}
        aria-haspopup="dialog"
      >
        <Bell size={20} />

        {unreadCount > 0 && (
          <span className="im-unread-badge">
            {unreadCount > 9
              ? "9+"
              : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <section
          className="im-notification-panel"
          role="dialog"
          aria-label="Notifications"
        >
          <div className="im-notification-header">
            <div>
              <h3>Notifications</h3>
              <p>
                {unreadCount === 0
                  ? "You're all caught up"
                  : `${unreadCount} unread`}
              </p>
            </div>

            <button
              type="button"
              className="im-mark-all"
              onClick={markAllRead}
              disabled={
                busy ||
                unreadCount === 0
              }
              title="Mark all as read"
            >
              <CheckCheck size={16} />
              Mark all read
            </button>
          </div>

          {error && (
            <div
              className="im-notification-error"
              role="alert"
            >
              {error}

              <button
                type="button"
                onClick={loadNotifications}
              >
                Retry
              </button>
            </div>
          )}

          <div className="im-notification-list">
            {loading ? (
              <p className="im-notification-empty">
                Loading notifications...
              </p>
            ) : notifications.length === 0 &&
              !error ? (
              <div className="im-notification-empty">
                <Bell size={27} />

                <strong>
                  No notifications yet
                </strong>

                <p>
                  Real account activity will
                  appear here.
                </p>
              </div>
            ) : (
              notifications.map(
                (notification) => {
                  const Icon =
                    ICONS[
                      notification.type
                    ] || Bell;

                  const unread =
                    !notification.readAt;

                  return (
                    <button
                      key={notification._id}
                      type="button"
                      disabled={busy}
                      className={
                        `im-notification-item ${
                          unread
                            ? "unread"
                            : ""
                        }`
                      }
                      onClick={() =>
                        openNotification(
                          notification
                        )
                      }
                    >
                      <span className="im-notification-icon">
                        <Icon size={17} />
                      </span>

                      <span className="im-notification-copy">
                        <strong>
                          {notification.title}
                        </strong>

                        <span>
                          {notification.message}
                        </span>

                        <small>
                          {formatDate(
                            notification.createdAt
                          )}
                        </small>
                      </span>

                      {unread ? (
                        <span
                          className="im-unread-dot"
                          aria-label="Unread"
                        />
                      ) : (
                        <Check
                          size={14}
                          className="im-read-check"
                        />
                      )}
                    </button>
                  );
                }
              )
            )}
          </div>

          <div className="im-notification-footer">
            Showing your 30 most recent
            notifications
          </div>
        </section>
      )}
    </div>
  );
}
