
import {
  useEffect,
  useRef,
  useState
} from "react";

import {
  ExternalLink,
  X
} from "lucide-react";

const STATUSES = [
  "Applied",
  "Shortlisted",
  "Interview",
  "Offered",
  "Rejected"
];

export default function ApplicationDetails({
  application,
  onClose,
  onSave,
  busy
}) {
  const [status, setStatus] = useState(
    application.status
  );

  const [notes, setNotes] = useState(
    application.notes || ""
  );

  const closeRef = useRef(null);

  useEffect(() => {
    const previousFocus =
      document.activeElement;

    closeRef.current?.focus();

    const handleKeyDown = (event) => {
      if (
        event.key === "Escape" &&
        !busy
      ) {
        onClose();
      }

      if (event.key !== "Tab") return;

      const dialog = closeRef.current?.closest(
        '[role="dialog"]'
      );

      const focusable = Array.from(
        dialog?.querySelectorAll(
          'button:not([disabled]), a[href], select:not([disabled]), textarea:not([disabled])'
        ) || []
      );

      if (!focusable.length) return;

      const first = focusable[0];
      const last = focusable[
        focusable.length - 1
      ];

      if (
        event.shiftKey &&
        document.activeElement === first
      ) {
        event.preventDefault();
        last.focus();
      } else if (
        !event.shiftKey &&
        document.activeElement === last
      ) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener(
      "keydown",
      handleKeyDown
    );

    return () => {
      document.removeEventListener(
        "keydown",
        handleKeyDown
      );

      previousFocus?.focus?.();
    };
  }, [
    onClose,
    busy
  ]);

  const changed =
    status !== application.status ||
    notes !== (application.notes || "");

  const officialUrl = (() => {
    try {
      const url = new URL(
        application.applicationUrl
      );

      return url.protocol === "https:"
        ? url.href
        : null;
    } catch {
      return null;
    }
  })();

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (!changed || busy) return;

    await onSave(
      application._id,
      {
        status,
        notes
      }
    );
  };

  return (
    <div
      className="application-modal-overlay"
      onMouseDown={(event) => {
        if (
          event.target === event.currentTarget &&
          !busy
        ) {
          onClose();
        }
      }}
    >
      <section
        className="application-details-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="tracker-dialog-title"
      >
        <div className="application-modal-header">
          <div>
            <span className="analysis-eyebrow">
              APPLICATION TRACKER
            </span>

            <h2 id="tracker-dialog-title">
              {application.title}
            </h2>

            <p className="tracker-muted">
              {application.company}
            </p>
          </div>

          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            disabled={busy}
            aria-label="Close application details"
          >
            <X size={20} />
          </button>
        </div>

        <p className="tracker-note">
          This record is managed by you.
          InternMatch does not receive hiring
          decisions from employers.
        </p>

        <form onSubmit={handleSubmit}>
          <div className="application-detail-section">
            <label htmlFor="tracker-status">
              Current status
            </label>

            <select
              id="tracker-status"
              value={status}
              disabled={busy}
              onChange={(event) =>
                setStatus(
                  event.target.value
                )
              }
            >
              {STATUSES.map((item) => (
                <option
                  key={item}
                  value={item}
                >
                  {item}
                </option>
              ))}
            </select>
          </div>

          <div className="application-detail-section">
            <label htmlFor="tracker-notes">
              Private notes
            </label>

            <textarea
              id="tracker-notes"
              value={notes}
              maxLength={2000}
              rows={5}
              disabled={busy}
              placeholder="Interview dates, follow-up actions or other notes"
              onChange={(event) =>
                setNotes(
                  event.target.value
                )
              }
            />

            <p className="tracker-muted">
              {notes.length}/2000 characters
            </p>
          </div>

          <div className="tracker-dialog-actions">
            {officialUrl && (
              <a
                href={officialUrl}
                target="_blank"
                rel="noopener noreferrer"
              >
                Official posting
                <ExternalLink size={15} />
              </a>
            )}

            <button
              type="submit"
              disabled={
                !changed || busy
              }
            >
              {busy
                ? "Saving..."
                : "Save Changes"}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
